from datetime import timedelta
from io import StringIO

from django.core.management import call_command
from django.test import override_settings
from django.utils import timezone

from notes.models import Note, NoteMember, NoteTag
from notes.services import purge_trashed_notes
from tasks.models import ListRole, ListStatus
from tasks.tests.base import TasksTestCase


class NotesTestCase(TasksTestCase):
    def setUp(self):
        super().setUp()
        self.url = f"/api/notes/"

    def create(self, user, **body):
        body = {"title": "Покупки", "body": "Молоко, хлеб", **body}
        return self.client_for(user).post(self.url, body, format="json")

    def share(self, owner, note_id, *users, role="edit", accept=True):
        res = self.client_for(owner).post(f"/api/notes/{note_id}/members/", {"user_ids": [u.pk for u in users], "role": role}, format="json")
        self.assertEqual(res.status_code, 201, res.data)
        if accept:
            for u in users:
                self.assertEqual(self.client_for(u).post(f"/api/notes/{note_id}/respond/", {"accept": True}, format="json").status_code, 200)

    def listing(self, user, **params):
        return self.client_for(user).get(self.url, params).data


class NoteCrudTests(NotesTestCase):
    def test_create_with_color_and_tags(self):
        res = self.create(self.anna, color="mint", tags=["#Дом", "  дом ", "Срочно", ""])
        self.assertEqual(res.status_code, 201)
        self.assertEqual(res.data["color"], "mint")
        self.assertEqual(res.data["tags"], ["дом", "срочно"])  # в нижнем регистре, без # и повторов
        self.assertTrue(res.data["is_owner"])
        self.assertEqual(res.data["updated_by_name"], "Аня")

    def test_default_color_and_validation(self):
        self.assertEqual(self.create(self.anna).data["color"], "butter")
        client = self.client_for(self.anna)
        self.assertEqual(client.post(self.url, {}, format="json").status_code, 400)
        self.assertEqual(client.post(self.url, {"title": "  ", "body": "  "}, format="json").status_code, 400)
        self.assertEqual(self.create(self.anna, color="green").status_code, 400)
        self.assertEqual(self.create(self.anna, tags=["x" * 31]).status_code, 400)
        self.assertEqual(self.create(self.anna, tags=[f"t{i}" for i in range(11)]).status_code, 400)
        self.assertEqual(self.create(self.anna, body="x" * 10001).status_code, 400)
        self.assertEqual(Note.objects.count(), 1)

    def test_body_only_and_tags_only_notes_are_fine(self):
        self.assertEqual(self.client_for(self.anna).post(self.url, {"body": "просто текст"}, format="json").status_code, 201)
        self.assertEqual(self.client_for(self.anna).post(self.url, {"tags": ["идея"]}, format="json").status_code, 201)

    def test_edit_replaces_tags_and_cannot_empty_the_note(self):
        note = self.create(self.anna, tags=["a", "b"]).data
        url = f"/api/notes/{note['id']}/"
        client = self.client_for(self.anna)
        res = client.patch(url, {"title": "Новое", "color": "rose", "tags": ["b", "c"]}, format="json")
        self.assertEqual((res.data["title"], res.data["color"], res.data["tags"]), ("Новое", "rose", ["b", "c"]))
        self.assertEqual(NoteTag.objects.filter(note_id=note["id"]).count(), 2)
        res = client.patch(url, {"title": "", "body": "", "tags": []}, format="json")
        self.assertEqual(res.status_code, 400)

    def test_edit_does_not_bump_note_to_top(self):
        first = self.create(self.anna, title="??????", body="a").data["id"]
        second = self.create(self.anna, title="??????", body="b").data["id"]
        self.assertEqual([n["id"] for n in self.listing(self.anna)["notes"]], [second, first])
        res = self.as_user(self.anna).patch(f"/api/notes/{first}/", {"body": "a-updated"}, format="json")
        self.assertEqual(res.status_code, 200)
        self.assertEqual([n["id"] for n in self.listing(self.anna)["notes"]], [second, first])

    def test_stranger_sees_nothing_until_invited(self):
        note = self.create(self.anna).data
        self.assertEqual(self.client_for(self.stranger).get(f"/api/notes/{note['id']}/").status_code, 404)
        self.assertEqual(self.listing(self.stranger)["notes"], [])
        self.assertEqual(self.client_for(self.max).get(f"/api/notes/{note['id']}/").status_code, 404)  # не приглашён

    def test_my_notes_only_and_limit(self):
        self.create(self.anna, title="Аня")
        self.create(self.max, title="Макс")
        self.assertEqual([n["title"] for n in self.listing(self.anna)["notes"]], ["Аня"])
        with override_settings(MAX_NOTES_PER_USER=1):
            self.assertEqual(self.create(self.anna).status_code, 400)

    def test_note_cover_preset_and_layout(self):
        res = self.create(self.anna, cover_preset="galaxy", cover_layout="bg")
        self.assertEqual(res.status_code, 201)
        self.assertEqual(res.data["cover_preset"], "galaxy")
        self.assertEqual(res.data["cover_layout"], "bg")

        url = f"/api/notes/{res.data['id']}/"
        client = self.client_for(self.anna)

        res = client.patch(url, {"cover_preset": "constellation", "cover_layout": "hdr"}, format="json")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["cover_preset"], "constellation")
        self.assertEqual(res.data["cover_layout"], "hdr")

        res = client.patch(url, {"cover_preset": ""}, format="json")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["cover_preset"], "")
        self.assertEqual(res.data["cover_layout"], "hdr")

        self.assertEqual(self.create(self.anna, cover_preset="unknown_cover").status_code, 400)
        self.assertEqual(client.patch(url, {"cover_preset": "unknown_cover"}, format="json").status_code, 400)
        self.assertEqual(client.patch(url, {"cover_layout": "mark"}, format="json").status_code, 400)


class NoteSearchTests(NotesTestCase):
    def setUp(self):
        super().setUp()
        self.create(self.anna, title="Поездка в Сочи", body="Купить билеты", tags=["отпуск"], color="sky")
        self.create(self.anna, title="Рецепт", body="Борщ со СМЕТАНОЙ", tags=["еда", "дом"])
        self.create(self.anna, title="Дела", body="Позвонить маме", tags=["дом"])

    def titles(self, **params):
        return sorted(n["title"] for n in self.listing(self.anna, **params)["notes"])

    def test_search_title_body_and_tags_case_insensitive_cyrillic(self):
        self.assertEqual(self.titles(q="СОЧИ"), ["Поездка в Сочи"])
        self.assertEqual(self.titles(q="сметан"), ["Рецепт"])
        self.assertEqual(self.titles(q="ОТПУСК"), ["Поездка в Сочи"])
        self.assertEqual(self.titles(q="  позвонить   маме "), ["Дела"])
        self.assertEqual(self.titles(q="нет такого"), [])

    def test_tag_filter_and_counts(self):
        self.assertEqual(self.titles(tag="дом"), ["Дела", "Рецепт"])
        self.assertEqual(self.titles(tag="#Дом"), ["Дела", "Рецепт"])
        self.assertEqual(self.titles(tag="дом", q="маме"), ["Дела"])
        tags = self.listing(self.anna, q="сочи")["tags"]  # список тегов не зависит от поиска
        self.assertEqual(tags, [{"name": "дом", "count": 2}, {"name": "еда", "count": 1}, {"name": "отпуск", "count": 1}])

    def test_search_does_not_see_foreign_notes(self):
        self.create(self.max, title="Секрет Макса", body="сочи")
        self.assertEqual(self.titles(q="сочи"), ["Поездка в Сочи"])


class NoteSharingTests(NotesTestCase):
    def test_invite_accept_and_roles(self):
        note = self.create(self.anna, tags=["семья"]).data
        self.share(self.anna, note["id"], self.max, role="view", accept=False)
        # приглашённый видит только заголовок, без текста и тегов
        invite = self.listing(self.max)["notes"][0]
        self.assertEqual((invite["title"], invite["body"], invite["tags"], invite["my_status"]), ("Покупки", "", [], "pending"))
        self.assertEqual(self.client_for(self.max).get(f"/api/notes/{note['id']}/").data["body"], "")
        self.assertEqual(self.listing(self.max)["tags"], [])
        self.client_for(self.max).post(f"/api/notes/{note['id']}/respond/", {"accept": True}, format="json")
        full = self.listing(self.max)["notes"][0]
        self.assertEqual((full["body"], full["tags"], full["my_role"]), ("Молоко, хлеб", ["семья"], "view"))
        # только чтение
        res = self.client_for(self.max).patch(f"/api/notes/{note['id']}/", {"body": "взлом"}, format="json")
        self.assertEqual(res.status_code, 403)
        self.client_for(self.anna).patch(f"/api/notes/{note['id']}/members/{self.max.pk}/", {"role": "edit"}, format="json")
        res = self.client_for(self.max).patch(f"/api/notes/{note['id']}/", {"body": "Молоко, хлеб, сыр"}, format="json")
        self.assertEqual((res.status_code, res.data["updated_by_name"]), (200, "Макс"))
        self.assertEqual(self.client_for(self.anna).get(f"/api/notes/{note['id']}/").data["body"], "Молоко, хлеб, сыр")

    def test_decline_removes_invite(self):
        note = self.create(self.anna).data
        self.share(self.anna, note["id"], self.max, accept=False)
        self.client_for(self.max).post(f"/api/notes/{note['id']}/respond/", {"accept": False}, format="json")
        self.assertEqual(self.listing(self.max)["notes"], [])
        self.assertEqual(self.client_for(self.max).get(f"/api/notes/{note['id']}/").status_code, 404)

    def test_owner_delete_removes_note_for_everyone(self):
        note = self.create(self.anna, tags=["общее"]).data
        self.share(self.anna, note["id"], self.max, self.irina)
        self.share(self.anna, note["id"], self.katya, role="view", accept=False)  # приглашённый и не ответивший тоже
        self.assertEqual(len(self.listing(self.max)["notes"]), 1)
        # ни участник, ни гость не удаляют чужую заметку
        self.assertEqual(self.client_for(self.max).delete(f"/api/notes/{note['id']}/").status_code, 403)
        self.assertTrue(Note.objects.filter(pk=note["id"]).exists())
        # первый delete переносит в корзину владельца и скрывает от всех участников
        self.assertEqual(self.client_for(self.anna).delete(f"/api/notes/{note['id']}/").status_code, 204)
        for user in (self.max, self.irina, self.katya):
            self.assertEqual(self.client_for(user).get(f"/api/notes/{note['id']}/").status_code, 404)
            self.assertEqual(self.listing(user)["notes"], [])
            self.assertEqual(self.listing(user, view="trash")["notes"], [])
        self.assertEqual([n["id"] for n in self.listing(self.anna, view="trash")["notes"]], [note["id"]])
        # повторный delete удаляет навсегда
        self.assertEqual(self.client_for(self.anna).delete(f"/api/notes/{note['id']}/").status_code, 204)
        self.assertEqual(self.client_for(self.anna).get(f"/api/notes/{note['id']}/").status_code, 404)
        self.assertFalse(NoteMember.objects.exists())
        self.assertFalse(NoteTag.objects.exists())
        self.assertFalse(Note.objects.exists())

    def test_member_can_leave_and_owner_can_remove(self):
        note = self.create(self.anna).data
        self.share(self.anna, note["id"], self.max, self.irina)
        self.assertEqual(self.client_for(self.max).delete(f"/api/notes/{note['id']}/members/{self.max.pk}/").status_code, 204)
        self.assertEqual(self.listing(self.max)["notes"], [])
        self.assertTrue(Note.objects.filter(pk=note["id"]).exists())  # у остальных заметка осталась
        self.assertEqual(self.client_for(self.irina).delete(f"/api/notes/{note['id']}/members/{self.anna.pk}/").status_code, 400)
        self.assertEqual(self.client_for(self.anna).delete(f"/api/notes/{note['id']}/members/{self.irina.pk}/").status_code, 204)
        self.assertEqual(self.client_for(self.anna).delete(f"/api/notes/{note['id']}/members/{self.anna.pk}/").status_code, 400)

    def test_only_owner_invites_and_only_active_users(self):
        note = self.create(self.anna).data
        url = f"/api/notes/{note['id']}/members/"
        self.share(self.anna, note["id"], self.max)
        self.assertEqual(self.client_for(self.max).post(url, {"user_ids": [self.irina.pk]}, format="json").status_code, 403)
        self.assertEqual(self.client_for(self.anna).post(url, {"user_ids": [99999]}, format="json").status_code, 400)
        self.assertEqual(self.client_for(self.anna).post(url, {"user_ids": [self.stranger.pk]}, format="json").status_code, 201)  # общего пространства не нужно
        self.assertEqual(self.client_for(self.anna).post(url, {"user_ids": [self.max.pk]}, format="json").status_code, 400)  # уже в заметке
        self.assertEqual(self.client_for(self.anna).post(url, {"user_ids": [self.anna.pk]}, format="json").status_code, 400)

    def test_create_with_invites(self):
        res = self.create(self.anna, invite_user_ids=[self.max.pk], role="view")
        self.assertEqual(res.status_code, 201)
        self.assertEqual(sorted((m["user_id"], m["status"]) for m in res.data["members"]), sorted([(self.anna.pk, "ok"), (self.max.pk, "pending")]))


class NoteArchiveAndTrashTests(NotesTestCase):
    def test_personal_archive_unarchive_and_viewer_role(self):
        note = self.create(self.anna, title="Общая").data
        self.share(self.anna, note["id"], self.max, role="view")
        self.share(self.anna, note["id"], self.irina, role="view", accept=False)

        # участник с role='view' может убрать в свой архив, у владельца она остаётся активной
        res = self.client_for(self.max).post(f"/api/notes/{note['id']}/archive/", {"archived": True}, format="json")
        self.assertEqual(res.status_code, 200)
        self.assertTrue(res.data["archived"])

        max_active = self.listing(self.max, view="active")
        max_archive = self.listing(self.max, view="archive")
        self.assertEqual(max_active["notes"], [])
        self.assertEqual([n["id"] for n in max_archive["notes"]], [note["id"]])
        self.assertEqual(max_active["counts"], {"active": 0, "archive": 1, "trash": 0})

        anna_active = self.listing(self.anna, view="active")
        self.assertEqual([n["id"] for n in anna_active["notes"]], [note["id"]])
        self.assertFalse(anna_active["notes"][0]["archived"])
        self.assertEqual(anna_active["counts"], {"active": 1, "archive": 0, "trash": 0})

        # не принявший приглашение и посторонний не могут архивировать
        self.assertEqual(self.client_for(self.irina).post(f"/api/notes/{note['id']}/archive/", {"archived": True}, format="json").status_code, 404)
        self.assertEqual(self.client_for(self.stranger).post(f"/api/notes/{note['id']}/archive/", {"archived": True}, format="json").status_code, 404)

        # возврат из архива
        res = self.client_for(self.max).post(f"/api/notes/{note['id']}/archive/", {"archived": False}, format="json")
        self.assertEqual(res.status_code, 200)
        self.assertFalse(res.data["archived"])
        self.assertEqual([n["id"] for n in self.listing(self.max, view="active")["notes"]], [note["id"]])
        self.assertEqual(self.listing(self.max)["counts"], {"active": 1, "archive": 0, "trash": 0})

    def test_views_counts_tags_search_and_trash_ordering(self):
        n_act = self.create(self.anna, title="Активная", tags=["дом"]).data
        n_arch = self.create(self.anna, title="В архив", body="Старый договор", tags=["архив"]).data
        self.client_for(self.anna).post(f"/api/notes/{n_arch['id']}/archive/", {"archived": True}, format="json")

        t1 = self.create(self.anna, title="Удалена первой", tags=["мусор"]).data
        t2 = self.create(self.anna, title="Удалена второй", body="Секрет", tags=["мусор", "важное"]).data
        self.client_for(self.anna).delete(f"/api/notes/{t1['id']}/")
        self.client_for(self.anna).delete(f"/api/notes/{t2['id']}/")
        now = timezone.now()
        Note.objects.filter(pk=t1["id"]).update(trashed_at=now - timedelta(days=5))
        Note.objects.filter(pk=t2["id"]).update(trashed_at=now - timedelta(days=1))

        # входящее приглашение показывается в active (если нет q/tag), не входит в counts
        inv = self.create(self.max, title="От Макса", tags=["чужое"]).data
        self.share(self.max, inv["id"], self.anna, accept=False)

        active = self.listing(self.anna)
        self.assertEqual(active["counts"], {"active": 1, "archive": 1, "trash": 2})
        self.assertEqual(active["trash_days"], 30)
        self.assertEqual({n["id"] for n in active["notes"]}, {n_act["id"], inv["id"]})
        self.assertEqual(active["tags"], [{"name": "дом", "count": 1}])

        # неизвестный view падает в active, поиск скрывает приглашения, но не меняет counts
        with override_settings(NOTE_TRASH_DAYS=14):
            filtered = self.listing(self.anna, view="weird", q="актив")
        self.assertEqual(filtered["trash_days"], 14)
        self.assertEqual([n["id"] for n in filtered["notes"]], [n_act["id"]])
        self.assertEqual(filtered["counts"], {"active": 1, "archive": 1, "trash": 2})

        arch = self.listing(self.anna, view="archive", q="договор")
        self.assertEqual([n["id"] for n in arch["notes"]], [n_arch["id"]])
        self.assertEqual(arch["tags"], [{"name": "архив", "count": 1}])
        self.assertEqual(arch["counts"], {"active": 1, "archive": 1, "trash": 2})

        trash = self.listing(self.anna, view="trash")
        self.assertEqual([n["id"] for n in trash["notes"]], [t2["id"], t1["id"]])  # свежие сверху
        self.assertEqual(trash["tags"], [{"name": "важное", "count": 1}, {"name": "мусор", "count": 2}])
        trash_filtered = self.listing(self.anna, view="trash", tag="важное", q="секрет")
        self.assertEqual([n["id"] for n in trash_filtered["notes"]], [t2["id"]])
        self.assertEqual(trash_filtered["counts"], {"active": 1, "archive": 1, "trash": 2})

    def test_limit_ignores_trashed_notes(self):
        note = self.create(self.anna, title="Первая").data
        with override_settings(MAX_NOTES_PER_USER=1):
            self.assertEqual(self.create(self.anna, title="Лишняя").status_code, 400)
            self.assertEqual(self.client_for(self.anna).delete(f"/api/notes/{note['id']}/").status_code, 204)
            self.assertEqual(self.create(self.anna, title="Новая").status_code, 201)

    def test_trash_blocks_edits_archive_invites_and_respond(self):
        note = self.create(self.anna, title="Общая").data
        self.share(self.anna, note["id"], self.max, role="edit")
        self.share(self.anna, note["id"], self.irina, role="view", accept=False)

        self.assertEqual(self.client_for(self.anna).delete(f"/api/notes/{note['id']}/").status_code, 204)

        # владелец видит в detail, но не может править/архивировать/управлять участниками
        detail = self.client_for(self.anna).get(f"/api/notes/{note['id']}/")
        self.assertEqual(detail.status_code, 200)
        self.assertIsNotNone(detail.data["trashed_at"])
        self.assertEqual(self.client_for(self.anna).patch(f"/api/notes/{note['id']}/", {"title": "X"}, format="json").status_code, 404)
        self.assertEqual(self.client_for(self.anna).post(f"/api/notes/{note['id']}/archive/", {"archived": True}, format="json").status_code, 404)
        self.assertEqual(self.client_for(self.anna).post(f"/api/notes/{note['id']}/members/", {"user_ids": [self.stranger.pk], "role": "view"}, format="json").status_code, 404)

        # другим участникам и приглашённым заметка в корзине недоступна вообще
        self.assertEqual(self.client_for(self.max).get(f"/api/notes/{note['id']}/").status_code, 404)
        self.assertEqual(self.client_for(self.max).patch(f"/api/notes/{note['id']}/", {"title": "X"}, format="json").status_code, 404)
        self.assertEqual(self.client_for(self.max).post(f"/api/notes/{note['id']}/archive/", {"archived": True}, format="json").status_code, 404)
        self.assertEqual(self.client_for(self.max).post(f"/api/notes/{note['id']}/restore/").status_code, 404)
        self.assertEqual(self.client_for(self.irina).post(f"/api/notes/{note['id']}/respond/", {"accept": True}, format="json").status_code, 404)

    def test_restore_from_trash(self):
        note = self.create(self.anna, title="Архивная").data
        self.share(self.anna, note["id"], self.max)
        self.client_for(self.anna).post(f"/api/notes/{note['id']}/archive/", {"archived": True}, format="json")

        # не в корзине -> 400 для владельца, 403 для участника
        self.assertEqual(self.client_for(self.anna).post(f"/api/notes/{note['id']}/restore/").status_code, 400)
        self.assertEqual(self.client_for(self.max).post(f"/api/notes/{note['id']}/restore/").status_code, 403)

        self.client_for(self.anna).delete(f"/api/notes/{note['id']}/")
        res = self.client_for(self.anna).post(f"/api/notes/{note['id']}/restore/")
        self.assertEqual(res.status_code, 200)
        self.assertIsNone(res.data["trashed_at"])
        self.assertTrue(res.data["archived"])
        self.assertEqual([n["id"] for n in self.listing(self.anna, view="archive")["notes"]], [note["id"]])
        self.assertEqual([n["id"] for n in self.listing(self.max, view="active")["notes"]], [note["id"]])

    def test_permanent_delete_query_and_empty_trash(self):
        n1 = self.create(self.anna, title="Сразу").data
        n2 = self.create(self.anna, title="Сразу2").data
        self.assertEqual(self.client_for(self.anna).delete(f"/api/notes/{n1['id']}/?permanent=1").status_code, 204)
        self.assertEqual(self.client_for(self.anna).delete(f"/api/notes/{n2['id']}/?permanent=true").status_code, 204)
        self.assertFalse(Note.objects.filter(pk__in=[n1["id"], n2["id"]]).exists())

        keep_act = self.create(self.anna, title="Живая").data
        keep_arch = self.create(self.anna, title="Архив").data
        self.client_for(self.anna).post(f"/api/notes/{keep_arch['id']}/archive/", {"archived": True}, format="json")
        tr1 = self.create(self.anna, title="В корзину 1").data
        tr2 = self.create(self.anna, title="В корзину 2").data
        max_tr = self.create(self.max, title="Корзина Макса").data
        self.client_for(self.anna).delete(f"/api/notes/{tr1['id']}/")
        self.client_for(self.anna).delete(f"/api/notes/{tr2['id']}/")
        self.client_for(self.max).delete(f"/api/notes/{max_tr['id']}/")

        res = self.client_for(self.anna).post("/api/notes/trash/empty/")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data, {"deleted": 2})
        self.assertEqual(set(Note.objects.values_list("pk", flat=True)), {keep_act["id"], keep_arch["id"], max_tr["id"]})

    def test_purge_trashed_notes_service_and_command(self):
        active = self.create(self.anna, title="Активная").data
        fresh = self.create(self.anna, title="Свежая").data
        old1 = self.create(self.anna, title="Старая 1").data
        old2 = self.create(self.anna, title="Старая 2").data
        for n in (fresh, old1, old2):
            self.client_for(self.anna).delete(f"/api/notes/{n['id']}/")

        now = timezone.now()
        Note.objects.filter(pk=fresh["id"]).update(trashed_at=now - timedelta(days=10))
        Note.objects.filter(pk=old1["id"]).update(trashed_at=now - timedelta(days=31))
        Note.objects.filter(pk=old2["id"]).update(trashed_at=now - timedelta(days=30, minutes=1))

        self.assertEqual(purge_trashed_notes(), 2)
        self.assertEqual(set(Note.objects.values_list("pk", flat=True)), {active["id"], fresh["id"]})

        # management-команда тоже чистит по NOTE_TRASH_DAYS
        Note.objects.filter(pk=fresh["id"]).update(trashed_at=now - timedelta(days=35))
        out = StringIO()
        call_command("purge_trashed_notes", stdout=out)
        self.assertIn("1", out.getvalue())
        self.assertEqual(list(Note.objects.values_list("pk", flat=True)), [active["id"]])
