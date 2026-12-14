import shutil
import tempfile
from datetime import timedelta

from django.test import override_settings
from django.utils import timezone
from rest_framework.test import APIClient

from core.models import Invitation, PasswordReset, Space, User

from .base import PASSWORD, ApiTestCase

NEW = {"display_name": "Лёва", "password": "correct-horse-42"}


class AdminBase(ApiTestCase):
    def setUp(self):
        super().setUp()
        self.boss = User.objects.create_superuser(email="boss@example.com", password=PASSWORD, display_name="Админ")
        self.anna = self.make_user("anna@example.com", "Аня")
        self.admin = self.client_for(self.boss)
        self.user = self.client_for(self.anna)

    def platform_invite(self, **data):
        res = self.admin.post("/api/admin/invitations/", data, format="json")
        self.assertEqual(res.status_code, 201, res.data)
        return res.data


class AccessTests(AdminBase):
    ENDPOINTS = (
        ("get", "/api/admin/users/"),
        ("get", "/api/admin/invitations/"),
        ("post", "/api/admin/invitations/"),
        ("delete", "/api/admin/invitations/1/"),
        ("post", "/api/admin/users/1/reset-password/"),
    )

    def test_only_system_admin(self):
        for method, url in self.ENDPOINTS:
            self.assertEqual(getattr(self.user, method)(url).status_code, 403, url)
            self.assertEqual(getattr(APIClient(), method)(url).status_code, 403, url)

    def test_regular_staff_is_not_enough(self):
        staff = User.objects.create_user(email="staff@example.com", password=PASSWORD, display_name="С", is_staff=True)
        self.assertEqual(self.client_for(staff).get("/api/admin/users/").status_code, 403)

    def test_is_admin_flag_in_profile(self):
        self.assertTrue(self.admin.get("/api/auth/me").data["is_admin"])
        self.assertFalse(self.user.get("/api/auth/me").data["is_admin"])

    def test_flag_cannot_be_set_through_profile(self):
        self.user.patch("/api/auth/me", {"is_admin": True}, format="json")
        self.anna.refresh_from_db()
        self.assertFalse(self.anna.is_superuser)


class PlatformInviteTests(AdminBase):
    def test_create_list_revoke(self):
        inv = self.platform_invite()
        self.assertEqual(inv["status"], "active")
        self.assertGreaterEqual(len(inv["token"]), 40)
        self.assertEqual([i["id"] for i in self.admin.get("/api/admin/invitations/").data], [inv["id"]])
        self.assertEqual(self.admin.delete(f"/api/admin/invitations/{inv['id']}/").status_code, 204)
        self.assertEqual(self.admin.get("/api/admin/invitations/").data[0]["status"], "revoked")
        self.assertEqual(APIClient().get(f"/api/invitations/{inv['token']}").data["status"], "revoked")

    def test_ordinary_user_cannot_use_invitation_api(self):
        inv = self.platform_invite()
        self.assertEqual(self.user.get("/api/admin/invitations/").status_code, 403)
        self.assertEqual(self.user.delete(f"/api/admin/invitations/{inv['id']}/").status_code, 403)

    def test_email_and_days(self):
        inv = self.platform_invite(email="Lyova@Example.com", days=3)
        self.assertEqual(inv["email"], "lyova@example.com")
        left = (Invitation.objects.get(pk=inv["id"]).expires_at - timezone.now()).total_seconds()
        self.assertAlmostEqual(left, 3 * 86400, delta=120)

    def test_validation(self):
        for body in ({"email": "anna@example.com"}, {"email": "не-почта"}, {"days": 0}, {"days": 999}):
            self.assertEqual(self.admin.post("/api/admin/invitations/", body, format="json").status_code, 400, body)

    def test_preview_says_it_is_for_the_system(self):
        inv = self.platform_invite()
        data = APIClient().get(f"/api/invitations/{inv['token']}").data
        self.assertEqual(data["status"], "active")
        self.assertEqual(data["inviter_name"], "Админ")

    def test_registration_gives_only_a_personal_space(self):
        inv = self.platform_invite()
        client = APIClient()
        res = client.post(f"/api/invitations/{inv['token']}/accept", {**NEW, "email": "lyova@example.com"}, format="json")
        self.assertEqual(res.status_code, 201, res.data)
        self.assertEqual(res.data["display_name"], "Лёва")
        self.assertEqual(Space.objects.filter(is_personal=True, created_by__email="lyova@example.com").count(), 1)
        self.assertEqual(client.get("/api/auth/me").data["display_name"], "Лёва")
        self.assertFalse(client.get("/api/auth/me").data["is_admin"])
        row = Invitation.objects.get(pk=inv["id"])
        self.assertEqual((row.status, row.accepted_by.email), ("accepted", "lyova@example.com"))

    def test_link_works_once(self):
        inv = self.platform_invite()
        first = APIClient().post(f"/api/invitations/{inv['token']}/accept", {**NEW, "email": "a1@example.com"}, format="json")
        self.assertEqual(first.status_code, 201)
        second = APIClient().post(f"/api/invitations/{inv['token']}/accept", {**NEW, "email": "a2@example.com"}, format="json")
        self.assertEqual(second.status_code, 400)
        self.assertFalse(User.objects.filter(email="a2@example.com").exists())

    def test_expired_and_revoked_links_do_not_register(self):
        old = self.platform_invite()
        Invitation.objects.filter(pk=old["id"]).update(expires_at=timezone.now() - timedelta(seconds=1))
        revoked = self.platform_invite()
        self.admin.delete(f"/api/admin/invitations/{revoked['id']}/")
        for inv in (old, revoked):
            res = APIClient().post(f"/api/invitations/{inv['token']}/accept", {**NEW, "email": "x@example.com"}, format="json")
            self.assertEqual(res.status_code, 400)
        self.assertFalse(User.objects.filter(email="x@example.com").exists())

    def test_email_bound_invite_checks_email(self):
        inv = self.platform_invite(email="lyova@example.com")
        wrong = APIClient().post(f"/api/invitations/{inv['token']}/accept", {**NEW, "email": "other@example.com"}, format="json")
        self.assertEqual(wrong.status_code, 400)
        ok = APIClient().post(f"/api/invitations/{inv['token']}/accept", NEW, format="json")  # почта берётся из приглашения
        self.assertEqual(ok.status_code, 201)
        self.assertTrue(User.objects.filter(email="lyova@example.com").exists())

    def test_existing_user_cannot_use_system_invite(self):
        inv = self.platform_invite()
        res = self.user.post(f"/api/invitations/{inv['token']}/accept")
        self.assertEqual(res.status_code, 400)
        self.assertEqual(Invitation.objects.get(pk=inv["id"]).status, "active")

    def test_weak_password_is_refused_and_invite_survives(self):
        inv = self.platform_invite()
        res = APIClient().post(f"/api/invitations/{inv['token']}/accept", {"display_name": "Л", "password": "12345678", "email": "w@example.com"}, format="json")
        self.assertEqual(res.status_code, 400)
        self.assertEqual(Invitation.objects.get(pk=inv["id"]).status, "active")

    def make_list_for_anna(self):
        from tasks.models import ListMember, TaskList

        tl = TaskList.objects.create(space=self.make_space(self.anna, "Семья"), owner=self.anna, name="Дом")
        ListMember.objects.create(list=tl, user=self.anna)

    def test_new_person_sees_nothing_of_others(self):
        inv = self.platform_invite()
        client = APIClient()
        client.post(f"/api/invitations/{inv['token']}/accept", {**NEW, "email": "lyova@example.com"}, format="json")
        self.make_list_for_anna()
        self.assertEqual(client.get("/api/lists/").data, [])
        self.assertEqual(Space.objects.filter(memberships__user__email="lyova@example.com").count(), 1)


class UsersListTests(AdminBase):
    def setUp(self):
        super().setUp()
        self.media = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self.media, ignore_errors=True)
        o = override_settings(MEDIA_ROOT=self.media)
        o.enable()
        self.addCleanup(o.disable)

    def row(self, email):
        return next(r for r in self.admin.get("/api/admin/users/").data["users"] if r["email"] == email)

    def test_lists_everyone_with_basic_facts(self):
        data = self.admin.get("/api/admin/users/").data
        self.assertEqual([u["email"] for u in data["users"]], ["boss@example.com", "anna@example.com"])
        boss, anna = data["users"]
        self.assertTrue(boss["is_admin"])
        self.assertFalse(anna["is_admin"])
        self.assertIsNone(anna["last_login"])
        self.assertEqual((anna["files"], anna["vault_bytes"], anna["image_bytes"], anna["total_bytes"]), (0, 0, 0, 0))
        self.assertGreater(data["quota_bytes"], 0)
        self.assertIn("free", data["disk"])

    def test_counts_vault_files_and_bytes(self):
        from vault.models import VaultFile

        space = self.make_space(self.anna, "Семья")
        for i, size in enumerate((1000, 2500)):
            VaultFile.objects.create(space=space, owner=self.anna, name=f"f{i}", size=size, storage_name=f"{i}.bin", wrapped_key=b"x")
        a = self.row("anna@example.com")
        self.assertEqual((a["files"], a["vault_bytes"]), (2, 3500))
        self.assertEqual(self.row("boss@example.com")["vault_bytes"], 0)

    def test_counts_wishlist_images_from_disk(self):
        from pathlib import Path

        from wishlists.models import WishItem, Wishlist

        space = self.make_space(self.anna, "Семья")
        wl = Wishlist.objects.create(space=space, owner=self.anna, name="Х")
        (Path(self.media) / "wishlists").mkdir()
        (Path(self.media) / "wishlists" / "a.webp").write_bytes(b"x" * 700)
        WishItem.objects.create(wishlist=wl, title="Есть", image="wishlists/a.webp")
        WishItem.objects.create(wishlist=wl, title="Файла нет", image="wishlists/missing.webp")
        WishItem.objects.create(wishlist=wl, title="Без картинки")
        a = self.row("anna@example.com")
        self.assertEqual((a["image_bytes"], a["total_bytes"]), (700, 700))

    def test_total_is_sum_of_everyone(self):
        from vault.models import VaultFile

        space = self.make_space(self.anna, "Семья")
        VaultFile.objects.create(space=space, owner=self.anna, name="a", size=400, storage_name="a.bin", wrapped_key=b"x")
        VaultFile.objects.create(space=space, owner=self.boss, name="b", size=100, storage_name="b.bin", wrapped_key=b"x")
        self.assertEqual(self.admin.get("/api/admin/users/").data["total_bytes"], 500)

    def test_last_login_is_shown(self):
        client = APIClient()
        client.get("/api/auth/csrf")
        res = client.post("/api/auth/login", {"email": "anna@example.com", "password": PASSWORD}, format="json")
        self.assertEqual(res.status_code, 200)
        self.assertIsNotNone(self.row("anna@example.com")["last_login"])

    def test_no_secrets_in_the_list(self):
        text = str(self.admin.get("/api/admin/users/").data)
        for word in ("password", "prefs", "token"):
            self.assertNotIn(word, text)


class PasswordResetTests(AdminBase):
    def reset(self, user=None):
        res = self.admin.post(f"/api/admin/users/{(user or self.anna).pk}/reset-password/")
        self.assertEqual(res.status_code, 201, res.data)
        return res.data

    def confirm(self, token, password="brand-new-pass-77", client=None):
        return (client or APIClient()).post(f"/api/password-reset/{token}/confirm", {"password": password}, format="json")

    def can_login(self, password):
        client = APIClient()
        client.get("/api/auth/csrf")
        return client.post("/api/auth/login", {"email": "anna@example.com", "password": password}, format="json").status_code == 200

    def test_full_flow(self):
        r = self.reset()
        self.assertEqual(r["email"], "anna@example.com")
        preview = APIClient().get(f"/api/password-reset/{r['token']}").data
        self.assertEqual((preview["status"], preview["display_name"]), ("active", "Аня"))
        self.assertNotIn("anna@example.com", str(preview))
        self.assertEqual(self.confirm(r["token"]).status_code, 204)
        self.assertTrue(self.can_login("brand-new-pass-77"))
        self.assertFalse(self.can_login(PASSWORD))

    def test_old_password_works_until_link_is_used(self):
        self.reset()
        self.assertTrue(self.can_login(PASSWORD))

    def test_link_is_single_use(self):
        r = self.reset()
        self.assertEqual(self.confirm(r["token"]).status_code, 204)
        again = self.confirm(r["token"], "another-pass-9876")
        self.assertEqual(again.status_code, 400)
        self.assertEqual(again.data["code"], "used")
        self.assertTrue(self.can_login("brand-new-pass-77"))
        self.assertEqual(APIClient().get(f"/api/password-reset/{r['token']}").data["status"], "used")

    def test_new_link_cancels_the_previous_one(self):
        first = self.reset()
        second = self.reset()
        self.assertEqual(self.confirm(first["token"]).status_code, 400)
        self.assertEqual(self.confirm(second["token"]).status_code, 204)

    def test_expired_link(self):
        r = self.reset()
        PasswordReset.objects.filter(token=r["token"]).update(expires_at=timezone.now() - timedelta(seconds=1))
        res = self.confirm(r["token"])
        self.assertEqual((res.status_code, res.data["code"]), (400, "expired"))
        self.assertTrue(self.can_login(PASSWORD))

    def test_link_lives_three_days(self):
        r = self.reset()
        left = PasswordReset.objects.get(token=r["token"]).expires_at - timezone.now()
        self.assertAlmostEqual(left.total_seconds(), 3 * 86400, delta=120)

    def test_weak_password_is_refused_and_link_stays_valid(self):
        r = self.reset()
        for weak in ("short", "12345678", "password", "anna@example.com"):
            self.assertEqual(self.confirm(r["token"], weak).status_code, 400, weak)
        self.assertEqual(self.confirm(r["token"]).status_code, 204)

    def test_unknown_token_and_unknown_user(self):
        self.assertEqual(APIClient().get("/api/password-reset/nope").status_code, 404)
        self.assertEqual(self.confirm("nope").status_code, 404)
        self.assertEqual(self.admin.post("/api/admin/users/9999/reset-password/").status_code, 404)

    def test_disabled_account_cannot_get_a_link(self):
        User.objects.filter(pk=self.anna.pk).update(is_active=False)
        self.assertEqual(self.admin.post(f"/api/admin/users/{self.anna.pk}/reset-password/").status_code, 400)

    def test_existing_sessions_stop_working_after_reset(self):
        session = APIClient()
        session.get("/api/auth/csrf")
        session.post("/api/auth/login", {"email": "anna@example.com", "password": PASSWORD}, format="json")
        self.assertEqual(session.get("/api/auth/me").status_code, 200)
        self.confirm(self.reset()["token"])
        self.assertEqual(session.get("/api/auth/me").status_code, 403)

    def test_works_without_login_and_csrf(self):
        r = self.reset()
        res = APIClient(enforce_csrf_checks=True).post(f"/api/password-reset/{r['token']}/confirm", {"password": "brand-new-pass-77"}, format="json")
        self.assertEqual(res.status_code, 204)

    def test_admin_can_reset_another_admin(self):
        other = User.objects.create_superuser(email="b2@example.com", password=PASSWORD, display_name="Б")
        self.assertEqual(self.admin.post(f"/api/admin/users/{other.pk}/reset-password/").status_code, 201)
