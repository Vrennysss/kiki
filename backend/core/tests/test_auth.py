from django.test import TestCase
from unittest.mock import patch

from rest_framework.test import APIClient
from rest_framework.throttling import ScopedRateThrottle

from .base import PASSWORD, ApiTestCase


class AuthTests(ApiTestCase):
    def test_login_logout_flow(self):
        self.make_user("anna@example.com", "Аня")
        client = APIClient()
        self.assertEqual(client.get("/api/auth/me").status_code, 403)

        res = client.post("/api/auth/login", {"email": "ANNA@example.com", "password": PASSWORD}, format="json")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["email"], "anna@example.com")
        self.assertNotIn("password", res.data)

        self.assertEqual(client.get("/api/auth/me").data["display_name"], "Аня")
        self.assertEqual(client.post("/api/auth/logout").status_code, 204)
        self.assertEqual(client.get("/api/auth/me").status_code, 403)

    def test_wrong_credentials_are_indistinguishable(self):
        self.make_user("anna@example.com")
        client = APIClient()
        bad_pw = client.post("/api/auth/login", {"email": "anna@example.com", "password": "nope-nope-1"}, format="json")
        bad_email = client.post("/api/auth/login", {"email": "who@example.com", "password": PASSWORD}, format="json")
        self.assertEqual(bad_pw.status_code, 400)
        self.assertEqual(bad_pw.data, bad_email.data)

    def test_inactive_user_cannot_login(self):
        self.make_user("off@example.com", is_active=False)
        res = APIClient().post("/api/auth/login", {"email": "off@example.com", "password": PASSWORD}, format="json")
        self.assertEqual(res.status_code, 400)

    def test_login_is_throttled(self):
        self.make_user("anna@example.com")
        client = APIClient()
        with patch.object(ScopedRateThrottle, "THROTTLE_RATES", {"login": "3/min", "invite": "30/hour"}):
            codes = [
                client.post("/api/auth/login", {"email": "anna@example.com", "password": "bad-pass-1"}, format="json").status_code
                for _ in range(5)
            ]
        self.assertEqual(codes[:3], [400, 400, 400])
        self.assertEqual(codes[3], 429)

    def test_update_profile_and_prefs(self):
        user = self.make_user("anna@example.com", "Аня")
        client = self.client_for(user)
        prefs = {"kiki": {"color": "mint", "extra": "ears"}, "theme": "dark"}
        res = client.patch("/api/auth/me", {"display_name": "  Анна ", "prefs": prefs}, format="json")
        self.assertEqual(res.status_code, 200)
        user.refresh_from_db()
        self.assertEqual(user.display_name, "Анна")
        self.assertEqual(user.prefs, prefs)

    def test_cannot_change_email_via_profile(self):
        user = self.make_user("anna@example.com")
        self.client_for(user).patch("/api/auth/me", {"email": "evil@example.com"}, format="json")
        user.refresh_from_db()
        self.assertEqual(user.email, "anna@example.com")

    def test_prefs_validation(self):
        client = self.client_for(self.make_user("anna@example.com"))
        self.assertEqual(client.patch("/api/auth/me", {"prefs": ["x"]}, format="json").status_code, 400)
        self.assertEqual(client.patch("/api/auth/me", {"prefs": {"big": "x" * 9000}}, format="json").status_code, 400)

    def test_password_change(self):
        user = self.make_user("anna@example.com")
        client = self.client_for(user)
        bad = client.post("/api/auth/password", {"old_password": "wrong-one-1", "new_password": "fresh-pass-77"}, format="json")
        self.assertEqual(bad.status_code, 400)
        weak = client.post("/api/auth/password", {"old_password": PASSWORD, "new_password": "12345678"}, format="json")
        self.assertEqual(weak.status_code, 400)
        ok = client.post("/api/auth/password", {"old_password": PASSWORD, "new_password": "fresh-pass-77"}, format="json")
        self.assertEqual(ok.status_code, 204)
        user.refresh_from_db()
        self.assertTrue(user.check_password("fresh-pass-77"))

    def test_csrf_is_enforced_for_session_auth(self):
        user = self.make_user("anna@example.com")
        client = APIClient(enforce_csrf_checks=True)
        client.post("/api/auth/login", {"email": "anna@example.com", "password": PASSWORD}, format="json")
        # сессия есть, но заголовка X-CSRFToken нет
        self.assertEqual(client.post("/api/lists/", {"name": "Дом"}, format="json").status_code, 403)
        token = client.get("/api/auth/csrf").data["csrf"]
        res = client.post("/api/lists/", {"name": "Дом"}, format="json", HTTP_X_CSRFTOKEN=token)
        self.assertEqual(res.status_code, 201)
        self.assertEqual(user.owned_lists.count(), 1)


class DjangoAdminOffTests(TestCase):
    """Встроенная админка Django в рабочем режиме не подключена: через неё можно было бы читать и править чужое."""

    def test_not_mounted_when_disabled(self):
        import importlib

        from django.test import override_settings
        from django.urls import clear_url_caches

        import config.urls

        with override_settings(DJANGO_ADMIN_ENABLED=False):
            importlib.reload(config.urls)
            clear_url_caches()
            with override_settings(ROOT_URLCONF="config.urls"):
                self.assertEqual(self.client.get("/django-admin/login/").status_code, 404)
        importlib.reload(config.urls)
        clear_url_caches()
