from unittest import mock

import requests
from django.core.cache import cache
from django.test import override_settings

from calendars.models import Event
from tasks.models import ListRole
from vault.tests.base import VaultTestCase

from .base import CalendarTestCase


class EventExtrasTests(VaultTestCase, CalendarTestCase):
    """Место, отметки участников и вложения событий."""

    def setUp(self):
        super().setUp()
        self.cal = self.shared_calendar(self.anna, self.max, name="Семья")
        self.url = f"/api/calendars/{self.cal.pk}/events/"

    def body(self, **kwargs):
        return {"title": "Встреча", "starts_at": "2026-10-14T10:00:00+03:00", "ends_at": "2026-10-14T11:00:00+03:00", **kwargs}

    # ------------------------------------------------------------ место
    def test_location_with_coordinates(self):
        res = self.client_for(self.anna).post(self.url, self.body(location=" Новосибирск, Красный проспект 1 ", lat=55.03, lon=82.92), format="json")
        self.assertEqual(res.status_code, 201)
        self.assertEqual(res.data["location"], "Новосибирск, Красный проспект 1")
        self.assertEqual((res.data["lat"], res.data["lon"]), (55.03, 82.92))

    def test_location_clear_and_validation(self):
        client = self.client_for(self.anna)
        ev = client.post(self.url, self.body(location="Парк", lat=1, lon=2), format="json").data
        res = client.patch(f"/api/events/{ev['id']}/", {"location": "", "lat": None, "lon": None}, format="json")
        self.assertEqual((res.data["location"], res.data["lat"], res.data["lon"]), ("", None, None))
        self.assertEqual(client.post(self.url, self.body(lat=10), format="json").status_code, 400)
        self.assertEqual(client.post(self.url, self.body(lat=10, lon=None), format="json").status_code, 400)
        self.assertEqual(client.post(self.url, self.body(lat=95, lon=10), format="json").status_code, 400)

    # ------------------------------------------------------------ отметки
    def test_mentions_only_calendar_members(self):
        client = self.client_for(self.anna)
        res = client.post(self.url, self.body(mention_ids=[self.max.pk]), format="json")
        self.assertEqual(res.status_code, 201)
        self.assertEqual([m["display_name"] for m in res.data["mentions"]], ["Макс"])
        # Ирина в пространстве, но не в календаре
        self.assertEqual(client.post(self.url, self.body(mention_ids=[self.irina.pk]), format="json").status_code, 400)
        self.assertEqual(Event.objects.count(), 1)

    def test_mentions_replace_and_notify_only_new(self):
        client = self.client_for(self.anna)
        with mock.patch("reminders.push.send_to_user") as send:
            ev = client.post(self.url, self.body(mention_ids=[self.max.pk, self.anna.pk]), format="json").data
            self.assertEqual(send.call_count, 1)  # автору уведомление не нужно
            self.assertEqual(send.call_args.args[0], self.max)
            send.reset_mock()
            res = client.patch(f"/api/events/{ev['id']}/", {"mention_ids": [self.max.pk]}, format="json")
            self.assertEqual(send.call_count, 0)
        self.assertEqual([m["user_id"] for m in res.data["mentions"]], [self.max.pk])
        res = client.patch(f"/api/events/{ev['id']}/", {"title": "Новое"}, format="json")  # без mention_ids отметки не трогаем
        self.assertEqual(len(res.data["mentions"]), 1)
        res = client.patch(f"/api/events/{ev['id']}/", {"mention_ids": []}, format="json")
        self.assertEqual(res.data["mentions"], [])

    def test_push_failure_does_not_break_save(self):
        with mock.patch("reminders.push.send_to_user", side_effect=RuntimeError("boom")):
            res = self.client_for(self.anna).post(self.url, self.body(mention_ids=[self.max.pk]), format="json")
        self.assertEqual(res.status_code, 201)

    # ------------------------------------------------------------ вложения
    def test_attach_own_file_and_members_download(self):
        file_id = self.upload(self.anna).data["id"]
        res = self.client_for(self.anna).post(self.url, self.body(attachment_ids=[file_id]), format="json")
        self.assertEqual(res.status_code, 201)
        self.assertEqual(res.data["attachments"][0]["name"], "passport.pdf")
        dl = f"/api/events/{res.data['id']}/attachments/{file_id}/download/"
        got = self.client_for(self.max).get(dl)
        self.assertEqual(got.status_code, 200)
        self.assertIn(b"very secret body", b"".join(got.streaming_content))
        self.assertEqual(self.client_for(self.irina).get(dl).status_code, 404)  # не в календаре
        self.assertEqual(self.client_for(self.stranger).get(dl).status_code, 404)
        # а сам файл по-прежнему закрыт для Макса
        self.assertEqual(self.client_for(self.max).get(f"/api/vault/files/{file_id}/download/").status_code, 404)

    def test_cannot_attach_someone_elses_file(self):
        foreign = self.upload(self.max).data["id"]
        client = self.client_for(self.anna)
        self.assertEqual(client.post(self.url, self.body(attachment_ids=[foreign]), format="json").status_code, 400)
        self.assertEqual(Event.objects.count(), 0)

    def test_attachment_limit(self):
        ids = [self.upload(self.anna, name=f"{i}.txt").data["id"] for i in range(3)]
        with override_settings(MAX_EVENT_ATTACHMENTS=2):
            res = self.client_for(self.anna).post(self.url, self.body(attachment_ids=ids), format="json")
        self.assertEqual(res.status_code, 400)

    def test_remove_attachment_rules(self):
        a = self.upload(self.anna).data["id"]
        m = self.upload(self.max, name="max.txt").data["id"]
        ev = self.client_for(self.anna).post(self.url, self.body(attachment_ids=[a]), format="json").data
        edit = f"/api/events/{ev['id']}/"
        self.client_for(self.max).patch(edit, {"attachment_ids": [m]}, format="json")
        # Макс не убирает файл Ани, Аня (владелец календаря) убирает файл Макса
        self.assertEqual(self.client_for(self.max).patch(edit, {"remove_attachment_ids": [a]}, format="json").status_code, 403)
        res = self.client_for(self.anna).patch(edit, {"remove_attachment_ids": [m]}, format="json")
        self.assertEqual([x["file_id"] for x in res.data["attachments"]], [a])
        self.assertEqual(self.client_for(self.max).get(f"{edit}attachments/{m}/download/").status_code, 404)

    def test_deleting_file_removes_attachment(self):
        a = self.upload(self.anna).data["id"]
        ev = self.client_for(self.anna).post(self.url, self.body(attachment_ids=[a]), format="json").data
        self.client_for(self.anna).delete(f"/api/vault/files/{a}/")
        listed = self.client_for(self.anna).get(f"/api/events/?from=2026-10-12T00:00:00Z&to=2026-10-19T00:00:00Z").data
        self.assertEqual(listed[0]["attachments"], [])
        self.assertEqual(ev["attachments"][0]["file_id"], a)

    def test_viewer_cannot_change_but_can_read(self):
        cal = self.shared_calendar(self.anna, self.max, role=ListRole.VIEW, name="Только чтение")
        a = self.upload(self.anna).data["id"]
        res = self.client_for(self.anna).post(f"/api/calendars/{cal.pk}/events/", self.body(attachment_ids=[a]), format="json")
        self.assertEqual(self.client_for(self.max).patch(f"/api/events/{res.data['id']}/", {"location": "x"}, format="json").status_code, 403)
        self.assertEqual(self.client_for(self.max).get(f"/api/events/{res.data['id']}/attachments/{a}/download/").status_code, 200)

    def test_moving_event_drops_foreign_attachments_and_outsider_mentions(self):
        """Файл приложен для участников одного календаря: при переносе в другой он не должен открыться чужим людям."""
        other = self.shared_calendar(self.max, self.anna, name="Другой")  # Макса и Ани, Ирины тут нет
        mine = self.upload(self.max).data["id"]
        theirs = self.upload(self.anna).data["id"]
        ev = self.client_for(self.anna).post(self.url, self.body(attachment_ids=[theirs]), format="json").data
        self.client_for(self.max).patch(f"/api/events/{ev['id']}/", {"attachment_ids": [mine]}, format="json")
        res = self.client_for(self.max).patch(f"/api/events/{ev['id']}/", {"calendar_id": other.pk}, format="json")
        self.assertEqual(res.status_code, 200)
        self.assertEqual([x["file_id"] for x in res.data["attachments"]], [mine])  # чужой файл Ани отпал, свой Макса остался
        self.assertEqual(self.client_for(self.anna).get(f"/api/events/{ev['id']}/attachments/{theirs}/download/").status_code, 404)


GEO_ROWS = [{"display_name": "Красный проспект, Новосибирск", "lat": "55.0302", "lon": "82.9204"}, {"bad": 1}]


@override_settings(GEOCODER_URL="https://geo.test", MAP_TILE_URL="https://t/{z}/{x}/{y}.png")
class GeoTests(CalendarTestCase):
    def setUp(self):
        super().setUp()
        cache.clear()

    def get(self, path, **params):
        return self.client_for(self.anna).get(f"/api/geo/{path}/", params)

    def fake(self, payload):
        resp = mock.Mock()
        resp.json.return_value = payload
        resp.raise_for_status.return_value = None
        return mock.patch("calendars.geo.requests.get", return_value=resp)

    def test_requires_login(self):
        self.assertEqual(self.client.get("/api/geo/search/?q=москва").status_code, 403)

    def test_config(self):
        self.assertEqual(self.get("config").data, {"search": True, "tile_url": "https://t/{z}/{x}/{y}.png"})
        with override_settings(GEOCODER_URL=""):
            self.assertFalse(self.get("config").data["search"])

    def test_search_filters_bad_rows_and_caches(self):
        with self.fake(GEO_ROWS) as get:
            res = self.get("search", q="Красный  проспект")
            self.assertEqual(res.data, [{"label": "Красный проспект, Новосибирск", "lat": 55.0302, "lon": 82.9204}])
            cache.delete("geo:lock")
            self.get("search", q="красный проспект")  # тот же запрос из кеша
            self.assertEqual(get.call_count, 1)
        sent = get.call_args
        self.assertIn("KIKI", sent.kwargs["headers"]["User-Agent"])
        self.assertEqual(sent.kwargs["params"]["accept-language"], "ru")

    def test_label_is_shortened(self):
        row = {
            "display_name": "Кафе Утро, 25/1, Красный проспект, Депутатский, Центральный район, Новосибирск, Новосибирская область, Россия",
            "name": "Кафе Утро",
            "lat": "55.03",
            "lon": "82.92",
            "address": {"road": "Красный проспект", "house_number": "25/1", "suburb": "Депутатский", "city": "Новосибирск", "postcode": "630099"},
        }
        with self.fake([row]):
            self.assertEqual(self.get("search", q="кафе утро").data[0]["label"], "Кафе Утро, Красный проспект, 25/1, Новосибирск")
        cache.clear()
        village = {"display_name": "Деревня Х, Район, Область", "name": "Деревня Х", "lat": "1", "lon": "2", "address": {"village": "Деревня Х", "state": "Область"}}
        with self.fake({**village}):
            self.assertEqual(self.get("reverse", lat="1", lon="2").data["label"], "Деревня Х")

    def test_short_query_does_not_call_geocoder(self):
        with self.fake([]) as get:
            self.assertEqual(self.get("search", q="ко").data, [])
            get.assert_not_called()

    def test_reverse(self):
        with self.fake({"display_name": "Площадь Ленина, Новосибирск"}):
            self.assertEqual(self.get("reverse", lat="55.03", lon="82.92").data, {"label": "Площадь Ленина, Новосибирск"})
        self.assertEqual(self.get("reverse", lat="abc", lon="1").status_code, 400)
        self.assertEqual(self.get("reverse", lat="100", lon="1").status_code, 400)

    def test_geocoder_down_and_disabled(self):
        with mock.patch("calendars.geo.requests.get", side_effect=requests.ConnectionError()):
            self.assertEqual(self.get("search", q="москва").status_code, 503)
        cache.clear()
        with override_settings(GEOCODER_URL=""):
            self.assertEqual(self.get("search", q="москва").status_code, 503)

    def test_global_rate_guard(self):
        with self.fake(GEO_ROWS):
            self.assertEqual(self.get("search", q="первый").status_code, 200)
            self.assertEqual(self.get("search", q="второй").status_code, 429)
