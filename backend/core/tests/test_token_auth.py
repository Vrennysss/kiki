from datetime import timedelta
from unittest.mock import patch

from django.utils import timezone
from rest_framework.test import APIClient
from rest_framework.throttling import ScopedRateThrottle

from core.models import AuthToken

from .base import PASSWORD, ApiTestCase


class TokenAuthTests(ApiTestCase):
    def test_issue_token_stores_hash_only(self):
        user = self.make_user("anna@example.com", "Аня")
        client = APIClient(enforce_csrf_checks=True)

        res = client.post(
            "/api/auth/token/",
            {"email": "ANNA@example.com", "password": PASSWORD, "device_name": "Pixel Tablet " + "x" * 100},
            format="json",
        )
        self.assertEqual(res.status_code, 201)
        raw_token = res.data["token"]
        self.assertTrue(raw_token)
        self.assertEqual(res.data["user"]["email"], "anna@example.com")
        self.assertEqual(res.data["user"]["display_name"], "Аня")
        self.assertNotIn("password", res.data["user"])

        token_obj = AuthToken.objects.get(user=user)
        self.assertNotEqual(token_obj.token_hash, raw_token)
        self.assertEqual(token_obj.token_hash, AuthToken.hash_token(raw_token))
        self.assertEqual(len(token_obj.device_name), 80)
        self.assertIsNone(token_obj.last_used_at)

    def test_bearer_access_without_csrf(self):
        user = self.make_user("anna@example.com", "Аня")
        _, raw_token = AuthToken.issue(user, "Samsung Tab")

        client = APIClient(enforce_csrf_checks=True)
        headers = {"HTTP_AUTHORIZATION": f"Bearer {raw_token}"}

        me = client.get("/api/auth/me", **headers)
        self.assertEqual(me.status_code, 200)
        self.assertEqual(me.data["email"], "anna@example.com")

        today = client.get("/api/today/", **headers)
        self.assertEqual(today.status_code, 200)

        lists = client.get("/api/lists/", **headers)
        self.assertEqual(lists.status_code, 200)

        # POST без CSRF-токена работает с Bearer-авторизацией
        created = client.post("/api/lists/", {"name": "Покупки"}, format="json", **headers)
        self.assertEqual(created.status_code, 201)
        self.assertEqual(user.owned_lists.count(), 1)

    def test_last_used_at_throttled_to_5_minutes(self):
        user = self.make_user("anna@example.com")
        token_obj, raw_token = AuthToken.issue(user)
        client = APIClient()
        headers = {"HTTP_AUTHORIZATION": f"Bearer {raw_token}"}

        t0 = timezone.now()
        with patch("core.auth.timezone.now", return_value=t0):
            self.assertEqual(client.get("/api/auth/me", **headers).status_code, 200)
        token_obj.refresh_from_db()
        self.assertEqual(token_obj.last_used_at, t0)

        # Через 2 минуты — не перезаписывается
        t1 = t0 + timedelta(minutes=2)
        with patch("core.auth.timezone.now", return_value=t1):
            self.assertEqual(client.get("/api/auth/me", **headers).status_code, 200)
        token_obj.refresh_from_db()
        self.assertEqual(token_obj.last_used_at, t0)

        # Через 5 минут — обновляется
        t2 = t0 + timedelta(minutes=5)
        with patch("core.auth.timezone.now", return_value=t2):
            self.assertEqual(client.get("/api/auth/me", **headers).status_code, 200)
        token_obj.refresh_from_db()
        self.assertEqual(token_obj.last_used_at, t2)

    def test_invalid_revoked_and_inactive_user_return_401(self):
        user = self.make_user("anna@example.com")
        client = APIClient()

        # Битый токен
        res = client.get("/api/auth/me", HTTP_AUTHORIZATION="Bearer totally-invalid-token")
        self.assertEqual(res.status_code, 401)

        # Пустой Bearer
        res = client.get("/api/auth/me", HTTP_AUTHORIZATION="Bearer ")
        self.assertEqual(res.status_code, 401)

        # Отозванный токен
        token_obj, raw_token = AuthToken.issue(user)
        token_obj.delete()
        res = client.get("/api/auth/me", HTTP_AUTHORIZATION=f"Bearer {raw_token}")
        self.assertEqual(res.status_code, 401)

        # Неактивный пользователь
        _, active_token = AuthToken.issue(user)
        user.is_active = False
        user.save(update_fields=["is_active"])
        res = client.get("/api/auth/me", HTTP_AUTHORIZATION=f"Bearer {active_token}")
        self.assertEqual(res.status_code, 401)

    def test_revoke_token_via_delete(self):
        user = self.make_user("anna@example.com")
        _, raw_token = AuthToken.issue(user, "iPad")
        client = APIClient(enforce_csrf_checks=True)
        headers = {"HTTP_AUTHORIZATION": f"Bearer {raw_token}"}

        self.assertEqual(client.get("/api/auth/me", **headers).status_code, 200)

        res = client.delete("/api/auth/token/", **headers)
        self.assertEqual(res.status_code, 204)
        self.assertEqual(AuthToken.objects.count(), 0)

        self.assertEqual(client.get("/api/auth/me", **headers).status_code, 401)

    def test_wrong_credentials_and_throttling_on_token_issue(self):
        self.make_user("anna@example.com")
        self.make_user("off@example.com", is_active=False)
        client = APIClient()

        bad_pw = client.post("/api/auth/token/", {"email": "anna@example.com", "password": "wrong-password"}, format="json")
        bad_email = client.post("/api/auth/token/", {"email": "nobody@example.com", "password": PASSWORD}, format="json")
        inactive = client.post("/api/auth/token/", {"email": "off@example.com", "password": PASSWORD}, format="json")
        self.assertEqual(bad_pw.status_code, 400)
        self.assertEqual(bad_pw.data, bad_email.data)
        self.assertEqual(inactive.status_code, 400)

        with patch.object(ScopedRateThrottle, "THROTTLE_RATES", {"login": "2/min", "invite": "30/hour"}):
            from django.core.cache import cache

            cache.clear()
            codes = [
                client.post(
                    "/api/auth/token/",
                    {"email": "anna@example.com", "password": "wrong-password"},
                    format="json",
                ).status_code
                for _ in range(3)
            ]
        self.assertEqual(codes, [400, 400, 429])

    def test_session_auth_and_csrf_preserved(self):
        user = self.make_user("anna@example.com", "Аня")
        client = APIClient(enforce_csrf_checks=True)

        # Без токена и сессии — прежний 403
        self.assertEqual(client.get("/api/auth/me").status_code, 403)

        # Обычный вход по сессии
        res = client.post("/api/auth/login", {"email": "anna@example.com", "password": PASSWORD}, format="json")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(client.get("/api/auth/me").data["display_name"], "Аня")

        # CSRF для сессии по-прежнему обязателен
        self.assertEqual(client.post("/api/lists/", {"name": "Дом"}, format="json").status_code, 403)
        csrf = client.get("/api/auth/csrf").data["csrf"]
        ok = client.post("/api/lists/", {"name": "Дом"}, format="json", HTTP_X_CSRFTOKEN=csrf)
        self.assertEqual(ok.status_code, 201)
        self.assertEqual(user.owned_lists.count(), 1)
