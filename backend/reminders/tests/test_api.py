from unittest.mock import MagicMock, patch

from pywebpush import WebPushException
from rest_framework.throttling import ScopedRateThrottle

from core.tests.base import ApiTestCase
from reminders.models import PushDevice, ReminderPrefs

ENDPOINT = "https://fcm.googleapis.com/fcm/send/abc123"
SUB = {"endpoint": ENDPOINT, "p256dh": "BPkey", "auth": "authsecret", "name": "Chrome на ноутбуке"}


def push_error(status):
    response = MagicMock(status_code=status)
    return WebPushException("boom", response=response)


class RemindersApiTests(ApiTestCase):
    def setUp(self):
        super().setUp()
        self.anna = self.make_user("anna@example.com", "Аня")
        self.max = self.make_user("max@example.com", "Макс")
        self.client = self.client_for(self.anna)

    def test_requires_login(self):
        from rest_framework.test import APIClient

        self.assertEqual(APIClient().get("/api/reminders/").status_code, 403)

    def test_overview_creates_keys_and_defaults(self):
        res = self.client.get("/api/reminders/")
        self.assertEqual(res.status_code, 200)
        self.assertTrue(res.data["public_key"].startswith("B"))
        self.assertEqual(res.data["prefs"]["event_lead"], 15)
        self.assertEqual(res.data["prefs"]["digest_time"], "08:00")
        self.assertEqual(res.data["devices"], [])
        # ключи постоянны между запросами
        self.assertEqual(self.client.get("/api/reminders/").data["public_key"], res.data["public_key"])

    def test_env_keys_win(self):
        with self.settings(VAPID_PUBLIC_KEY="PUB", VAPID_PRIVATE_KEY="PRIV"):
            self.assertEqual(self.client.get("/api/reminders/").data["public_key"], "PUB")

    def test_patch_prefs(self):
        res = self.client.patch(
            "/api/reminders/prefs/",
            {"event_lead": 30, "digest_on": False, "digest_time": "07:45", "timezone": "Asia/Yekaterinburg"},
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        prefs = ReminderPrefs.objects.get(user=self.anna)
        self.assertEqual((prefs.event_lead, prefs.digest_on, prefs.timezone), (30, False, "Asia/Yekaterinburg"))
        self.assertEqual(res.data["digest_time"], "07:45")

    def test_prefs_validation(self):
        for body in ({"event_lead": 7}, {"digest_time": "25:00"}, {"timezone": "Mars/Base"}, {"timezone": "../etc"}):
            res = self.client.patch("/api/reminders/prefs/", body, format="json")
            self.assertEqual(res.status_code, 400, body)

    def test_event_lead_zero_turns_off(self):
        res = self.client.patch("/api/reminders/prefs/", {"event_lead": 0}, format="json")
        self.assertEqual(res.data["event_lead"], 0)

    def test_register_device(self):
        res = self.client.post("/api/reminders/devices/", {**SUB, "timezone": "Europe/Samara"}, format="json")
        self.assertEqual(res.status_code, 201)
        self.assertEqual(PushDevice.objects.get().user, self.anna)
        self.assertEqual(ReminderPrefs.objects.get(user=self.anna).timezone, "Europe/Samara")
        self.assertNotIn("p256dh", res.data)
        self.assertEqual(len(self.client.get("/api/reminders/").data["devices"]), 1)

    def test_register_same_endpoint_is_upsert(self):
        self.client.post("/api/reminders/devices/", SUB, format="json")
        self.client.post("/api/reminders/devices/", {**SUB, "auth": "new"}, format="json")
        self.assertEqual(PushDevice.objects.count(), 1)
        self.assertEqual(PushDevice.objects.get().auth, "new")

    def test_endpoint_moves_to_current_user(self):
        self.client.post("/api/reminders/devices/", SUB, format="json")
        self.client_for(self.max).post("/api/reminders/devices/", SUB, format="json")
        self.assertEqual(PushDevice.objects.get().user, self.max)

    def test_rejects_foreign_endpoints(self):
        for endpoint in (
            "http://fcm.googleapis.com/x",
            "https://169.254.169.254/latest",
            "https://localhost/x",
            "https://evil.example.com/googleapis.com",
            "https://fcm.googleapis.com.evil.com/x",
            "https://fcm.googleapis.com:8443/x",
            "https://user:pw@fcm.googleapis.com/x",
        ):
            res = self.client.post("/api/reminders/devices/", {**SUB, "endpoint": endpoint}, format="json")
            self.assertEqual(res.status_code, 400, endpoint)
        self.assertEqual(PushDevice.objects.count(), 0)

    def test_known_push_services_accepted(self):
        for endpoint in (
            "https://updates.push.services.mozilla.com/wpush/v2/x",
            "https://wns2-par02p.notify.windows.com/w/?token=x",
            "https://web.push.apple.com/x",
        ):
            res = self.client.post("/api/reminders/devices/", {**SUB, "endpoint": endpoint}, format="json")
            self.assertEqual(res.status_code, 201, endpoint)

    def test_device_limit(self):
        with self.settings(MAX_DEVICES_PER_USER=2):
            for i in range(2):
                self.client.post("/api/reminders/devices/", {**SUB, "endpoint": f"{ENDPOINT}{i}"}, format="json")
            res = self.client.post("/api/reminders/devices/", {**SUB, "endpoint": f"{ENDPOINT}x"}, format="json")
            self.assertEqual(res.status_code, 400)
            # повторная подписка уже известного устройства лимит не трогает
            res = self.client.post("/api/reminders/devices/", {**SUB, "endpoint": f"{ENDPOINT}0"}, format="json")
            self.assertEqual(res.status_code, 201)

    def test_delete_only_own_device(self):
        self.client.post("/api/reminders/devices/", SUB, format="json")
        device = PushDevice.objects.get()
        self.assertEqual(self.client_for(self.max).delete(f"/api/reminders/devices/{device.pk}/").status_code, 404)
        self.assertEqual(self.client.delete(f"/api/reminders/devices/{device.pk}/").status_code, 204)
        self.assertFalse(PushDevice.objects.exists())

    @patch("reminders.push.webpush")
    def test_test_push(self, webpush):
        self.client.post("/api/reminders/devices/", SUB, format="json")
        device = PushDevice.objects.get()
        res = self.client.post(f"/api/reminders/devices/{device.pk}/test/")
        self.assertEqual(res.data, {"sent": True})
        kwargs = webpush.call_args.kwargs
        self.assertEqual(kwargs["subscription_info"]["endpoint"], ENDPOINT)
        self.assertIn("KIKI", kwargs["data"])
        device.refresh_from_db()
        self.assertIsNotNone(device.last_ok_at)

    @patch("reminders.push.webpush")
    def test_test_push_other_users_device(self, webpush):
        self.client.post("/api/reminders/devices/", SUB, format="json")
        device = PushDevice.objects.get()
        res = self.client_for(self.max).post(f"/api/reminders/devices/{device.pk}/test/")
        self.assertEqual(res.status_code, 404)
        webpush.assert_not_called()

    @patch("reminders.push.webpush", side_effect=push_error(410))
    def test_gone_subscription_is_removed(self, webpush):
        self.client.post("/api/reminders/devices/", SUB, format="json")
        device = PushDevice.objects.get()
        res = self.client.post(f"/api/reminders/devices/{device.pk}/test/")
        self.assertEqual(res.data, {"sent": False})
        self.assertFalse(PushDevice.objects.exists())

    @patch("reminders.push.webpush", side_effect=push_error(500))
    def test_failures_accumulate_then_remove(self, webpush):
        self.client.post("/api/reminders/devices/", SUB, format="json")
        pk = PushDevice.objects.get().pk
        for _ in range(4):
            self.client.post(f"/api/reminders/devices/{pk}/test/")
        self.assertEqual(PushDevice.objects.get().failures, 4)
        self.client.post(f"/api/reminders/devices/{pk}/test/")
        self.assertFalse(PushDevice.objects.exists())

    @patch("reminders.push.webpush")
    def test_test_push_is_throttled(self, webpush):
        self.client.post("/api/reminders/devices/", SUB, format="json")
        pk = PushDevice.objects.get().pk
        with patch.object(ScopedRateThrottle, "THROTTLE_RATES", {"push_test": "2/hour"}):
            codes = [self.client.post(f"/api/reminders/devices/{pk}/test/").status_code for _ in range(3)]
        self.assertEqual(codes, [200, 200, 429])
