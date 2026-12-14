from datetime import timedelta
from io import StringIO
from unittest.mock import patch

from django.apps import apps as real_apps
from django.core.management import call_command
from django.db import IntegrityError, transaction
from django.utils import timezone
from rest_framework.test import APIClient

from calendars.models import Calendar, CalendarMember
from core.models import Invitation, Membership, Role, Space, User
from core.services import ensure_personal_space
from notes.models import Note, NoteMember
from tasks.models import ListMember, TaskList
from vault.models import FileGroup, VaultFile, Zone, ZoneMember
from wishlists.models import WishMember, Wishlist

from .base import ApiTestCase

NEW = {"display_name": "Лёва", "password": "very-secret-pass-9"}


class PeopleTests(ApiTestCase):
    def setUp(self):
        super().setUp()
        self.anna = self.make_user("anna@example.com", "Аня")
        self.max = self.make_user("max@example.com", "Макс", prefs={"kiki": {"color": "mint"}})
        self.make_user("old@example.com", "Бывший", is_active=False)

    def test_everyone_sees_everyone_active_except_themselves(self):
        res = self.client_for(self.anna).get("/api/people/")
        self.assertEqual([p["display_name"] for p in res.data], ["Макс"])
        self.assertEqual(res.data[0]["color"], "mint")
        self.assertEqual(res.data[0]["user_id"], self.max.pk)

    def test_email_is_masked(self):
        res = self.client_for(self.anna).get("/api/people/")
        self.assertEqual(res.data[0]["email_hint"], "m**@example.com")
        self.assertNotIn("max@example.com", str(res.data))

    def test_anonymous_gets_nothing(self):
        self.assertEqual(APIClient().get("/api/people/").status_code, 403)

    def test_spaces_api_is_gone(self):
        client = self.client_for(self.anna)
        self.assertEqual(client.get("/api/spaces/").status_code, 404)
        self.assertEqual(client.post("/api/spaces/", {"name": "Семья"}, format="json").status_code, 404)


class PersonalSpaceTests(ApiTestCase):
    def test_ensure_is_idempotent(self):
        anna = self.make_user("anna@example.com", "Аня")
        first = ensure_personal_space(anna)
        self.assertEqual(ensure_personal_space(anna).pk, first.pk)
        self.assertEqual(Membership.objects.get(space=first, user=anna).role, Role.OWNER)

    def test_database_forbids_second_personal_space(self):
        anna = self.make_user("anna@example.com", "Аня")
        ensure_personal_space(anna)
        with self.assertRaises(IntegrityError), transaction.atomic():
            Space.objects.create(name="Ещё", is_personal=True, created_by=anna)

    def test_admin_command_creates_personal_space(self):
        with patch.dict("os.environ", {"ADMIN_EMAIL": "boss@example.com", "ADMIN_PASSWORD": "correct-horse-42"}):
            call_command("ensure_superuser", stdout=StringIO())
        self.assertEqual(Space.objects.filter(is_personal=True, created_by__email="boss@example.com").count(), 1)


class SharingNeedsNoSpaceTests(ApiTestCase):
    """Делиться можно с любым действующим пользователем: общего пространства для этого не нужно."""

    def setUp(self):
        super().setUp()
        self.anna = self.make_user("anna@example.com", "Аня")
        self.max = self.make_user("max@example.com", "Макс")
        self.off = self.make_user("off@example.com", "Ушёл", is_active=False)

    def invite(self, client, url, user_id):
        return client.post(url, {"user_ids": [user_id]}, format="json")

    def test_list_calendar_note_zone_wishlist_shared_across_strangers(self):
        c = self.client_for(self.anna)
        made = {
            "lists": c.post("/api/lists/", {"name": "Поездка"}, format="json").data,
            "calendars": c.post("/api/calendars/", {"name": "Отпуск"}, format="json").data,
            "notes": c.post("/api/notes/", {"title": "Идея"}, format="json").data,
            "vault/zones": c.post("/api/vault/zones/", {"name": "Документы"}, format="json").data,
            "wishlists": c.post("/api/wishlists/", {"name": "ДР"}, format="json").data,
        }
        for path, obj in made.items():
            url = f"/api/{path}/{obj['id']}/members/"
            self.assertEqual(self.invite(c, url, self.max.pk).status_code, 201, path)
            self.assertEqual(self.invite(c, url, self.off.pk).status_code, 400, path)  # отключённого звать нельзя
            self.assertEqual(self.invite(c, url, 99999).status_code, 400, path)
            self.assertEqual(self.invite(c, url, self.anna.pk).status_code, 400, path)

    def test_content_lives_in_the_owners_personal_space(self):
        c = self.client_for(self.anna)
        c.post("/api/lists/", {"name": "Поездка"}, format="json")
        c.post("/api/notes/", {"title": "Идея"}, format="json")
        home = ensure_personal_space(self.anna)
        self.assertEqual(TaskList.objects.get().space_id, home.pk)
        self.assertEqual(Note.objects.get().space_id, home.pk)
        self.assertEqual(Space.objects.filter(is_personal=False).count(), 0)

    def test_my_lists_include_shared_ones_from_anywhere(self):
        a = self.client_for(self.anna)
        lst = a.post("/api/lists/", {"name": "Общий", "invite_user_ids": [self.max.pk]}, format="json").data
        m = self.client_for(self.max)
        self.assertEqual(m.get("/api/lists/").data[0]["my_status"], "pending")
        m.post(f"/api/lists/{lst['id']}/respond/", {"accept": True}, format="json")
        self.assertEqual([x["name"] for x in m.get("/api/lists/").data], ["Общий"])
        self.assertEqual(m.get("/api/today/").status_code, 200)

    def test_event_attachment_can_come_from_any_of_my_files(self):
        """Файл и календарь больше не обязаны быть в одном пространстве."""
        from django.core.files.uploadedfile import SimpleUploadedFile
        import shutil
        import tempfile
        from django.test import override_settings

        media = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, media, ignore_errors=True)
        with override_settings(MEDIA_ROOT=media):
            c = self.client_for(self.anna)
            cal = c.post("/api/calendars/", {"name": "Отпуск", "invite_user_ids": [self.max.pk]}, format="json").data
            fid = c.post("/api/vault/files/", {"file": SimpleUploadedFile("a.txt", b"hello")}, format="multipart").data["id"]
            ev = c.post(
                f"/api/calendars/{cal['id']}/events/",
                {"title": "Вылет", "starts_at": "2026-10-14T10:00:00Z", "ends_at": "2026-10-14T11:00:00Z", "attachment_ids": [fid]},
                format="json",
            )
            self.assertEqual(ev.status_code, 201, ev.data)


class InvitationTests(ApiTestCase):
    """Регистрация только по ссылке администратора."""

    def setUp(self):
        super().setUp()
        self.boss = self.make_user("boss@example.com", "Админ", is_superuser=True, is_staff=True)

    def invite(self, **kwargs):
        return Invitation.objects.create(invited_by=self.boss, **kwargs)

    def accept(self, token, client=None, **data):
        return (client or APIClient()).post(f"/api/invitations/{token}/accept", data, format="json")

    def test_preview_is_public_and_masks_email(self):
        inv = self.invite(email="lyova@example.com")
        res = APIClient().get(f"/api/invitations/{inv.token}")
        self.assertEqual((res.status_code, res.data["status"], res.data["inviter_name"]), (200, "active", "Админ"))
        self.assertEqual(res.data["email_hint"], "l****@example.com")
        self.assertNotIn("lyova@example.com", str(res.data))

    def test_unknown_token_is_404(self):
        self.assertEqual(APIClient().get("/api/invitations/nope").status_code, 404)

    def test_old_space_invitation_does_not_work_anymore(self):
        space = self.make_space(self.boss, "Старое")
        inv = Invitation.objects.create(space=space, invited_by=self.boss)
        self.assertEqual(APIClient().get(f"/api/invitations/{inv.token}").status_code, 404)
        self.assertEqual(self.accept(inv.token, email="a@example.com", **NEW).status_code, 404)

    def test_preview_reports_expired(self):
        inv = self.invite(expires_at=timezone.now() - timedelta(minutes=1))
        self.assertEqual(APIClient().get(f"/api/invitations/{inv.token}").data["status"], "expired")

    def test_registration_creates_account_logs_in_and_gives_personal_space(self):
        inv = self.invite()
        client = APIClient()
        res = self.accept(inv.token, client, email="Lyova@example.com", **NEW)
        self.assertEqual(res.status_code, 201)
        user = User.objects.get(email="lyova@example.com")
        self.assertEqual(client.get("/api/auth/me").data["display_name"], "Лёва")
        self.assertEqual(Space.objects.filter(is_personal=True, created_by=user).count(), 1)
        inv.refresh_from_db()
        self.assertEqual((inv.status, inv.accepted_by), ("accepted", user))

    def test_single_use_expired_and_revoked(self):
        inv = self.invite()
        self.assertEqual(self.accept(inv.token, email="a@example.com", **NEW).status_code, 201)
        self.assertEqual(self.accept(inv.token, email="b@example.com", **NEW).status_code, 400)
        old = self.invite(expires_at=timezone.now() - timedelta(days=1))
        self.assertEqual(self.accept(old.token, email="c@example.com", **NEW).status_code, 400)
        gone = self.invite(revoked_at=timezone.now())
        self.assertEqual(self.accept(gone.token, email="d@example.com", **NEW).status_code, 400)
        self.assertEqual(User.objects.filter(email__in=["b@example.com", "c@example.com", "d@example.com"]).count(), 0)

    def test_email_locked_invite(self):
        inv = self.invite(email="lyova@example.com")
        self.assertEqual(self.accept(inv.token, email="other@example.com", **NEW).status_code, 400)
        self.assertEqual(self.accept(inv.token, **NEW).status_code, 201)  # почта берётся из приглашения
        self.assertTrue(User.objects.filter(email="lyova@example.com").exists())

    def test_weak_password_missing_fields_and_existing_account(self):
        inv = self.invite()
        self.assertEqual(self.accept(inv.token, email="a@example.com", display_name="А", password="12345678").status_code, 400)
        self.assertEqual(self.accept(inv.token, email="a@example.com").status_code, 400)
        res = self.accept(inv.token, email="boss@example.com", **NEW)
        self.assertEqual((res.status_code, res.data["code"]), (409, "account_exists"))
        self.assertEqual(Invitation.objects.get(pk=inv.pk).status, "active")

    def test_logged_in_user_cannot_use_it(self):
        inv = self.invite()
        res = self.accept(inv.token, self.client_for(self.boss))
        self.assertEqual(res.status_code, 400)

    def test_login_works_afterwards(self):
        inv = self.invite()
        self.accept(inv.token, email="a@example.com", **NEW)
        res = APIClient().post("/api/auth/login", {"email": "a@example.com", "password": NEW["password"]}, format="json")
        self.assertEqual(res.status_code, 200)


class MigrationTests(ApiTestCase):
    """Данные из прежних общих пространств переезжают к владельцам, общий доступ сохраняется."""

    def test_content_moves_to_owners_and_shared_spaces_disappear(self):
        import importlib

        migration = importlib.import_module("core.migrations.0004_no_shared_spaces")
        anna = self.make_user("anna@example.com", "Аня")
        max_ = self.make_user("max@example.com", "Макс")
        lonely = self.make_user("lonely@example.com", "Без личного")
        family = self.make_space(anna, "Семья")
        Membership.objects.create(space=family, user=max_, role=Role.MEMBER)
        Invitation.objects.create(space=family, invited_by=anna)

        shared = TaskList.objects.create(space=family, owner=anna, name="Общий")
        ListMember.objects.create(list=shared, user=anna)
        ListMember.objects.create(list=shared, user=max_)
        mine = TaskList.objects.create(space=family, owner=max_, name="Личный Макса")
        ListMember.objects.create(list=mine, user=max_)
        cal = Calendar.objects.create(space=family, owner=anna, name="К")
        CalendarMember.objects.create(calendar=cal, user=max_)
        wl = Wishlist.objects.create(space=family, owner=max_, name="В")
        WishMember.objects.create(wishlist=wl, user=anna)
        note = Note.objects.create(space=family, owner=anna, title="Н")
        NoteMember.objects.create(note=note, user=max_)
        zone = Zone.objects.create(space=family, owner=max_, name="З")
        ZoneMember.objects.create(zone=zone, user=anna)
        f = VaultFile.objects.create(space=family, owner=anna, name="f", size=1, storage_name="m1.bin", wrapped_key=b"x")
        g = FileGroup.objects.create(space=family, owner=anna, name="Г")
        orphan = TaskList.objects.create(space=family, owner=lonely, name="Бесхозный")

        migration.move_to_personal_spaces(real_apps, None)

        self.assertFalse(Space.objects.filter(is_personal=False).exists())
        self.assertFalse(Invitation.objects.filter(space__isnull=False).exists())
        a_home = Space.objects.get(is_personal=True, created_by=anna)
        m_home = Space.objects.get(is_personal=True, created_by=max_)
        l_home = Space.objects.get(is_personal=True, created_by=lonely)  # личное пространство создаётся и тем, у кого его не было
        for obj in (shared, cal, note, f, g):
            obj.refresh_from_db()
            self.assertEqual(obj.space_id, a_home.pk)
        for obj in (mine, wl, zone):
            obj.refresh_from_db()
            self.assertEqual(obj.space_id, m_home.pk)
        orphan.refresh_from_db()
        self.assertEqual(orphan.space_id, l_home.pk)
        # участие в чужих списках, календарях и заметках не пропало
        self.assertEqual(ListMember.objects.filter(list=shared).count(), 2)
        self.assertTrue(CalendarMember.objects.filter(calendar=cal, user=max_).exists())
        self.assertTrue(NoteMember.objects.filter(note=note, user=max_).exists())
        self.assertTrue(WishMember.objects.filter(wishlist=wl, user=anna).exists())
        self.assertTrue(ZoneMember.objects.filter(zone=zone, user=anna).exists())
        # Макс по-прежнему видит общий список через API
        self.assertEqual(sorted(x["name"] for x in self.client_for(max_).get("/api/lists/").data), ["Личный Макса", "Общий"])
