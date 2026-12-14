from datetime import date

from calendars.models import Birthday

from .base import CalendarTestCase


class BirthdayTests(CalendarTestCase):
    def setUp(self):
        super().setUp()
        self.url = "/api/birthdays/"

    def test_create_with_and_without_year(self):
        client = self.client_for(self.anna)
        res = client.post(self.url, {"name": "  Мама ", "month": 3, "day": 12, "year": 1965}, format="json")
        self.assertEqual(res.status_code, 201)
        self.assertEqual((res.data["name"], res.data["year"]), ("Мама", 1965))
        res = client.post(self.url, {"name": "Друг", "month": 7, "day": 1}, format="json")
        self.assertEqual(res.status_code, 201)
        self.assertIsNone(res.data["year"])
        self.assertEqual([r["name"] for r in client.get(self.url).data], ["Мама", "Друг"])

    def test_validation(self):
        client = self.client_for(self.anna)
        bad = [
            {"name": " ", "month": 1, "day": 1},
            {"name": "A", "month": 13, "day": 1},
            {"name": "A", "month": 4, "day": 31},
            {"name": "A", "month": 2, "day": 29, "year": 2023},
            {"name": "A", "month": 1, "day": 1, "year": date.today().year + 1},
            {"name": "A", "month": 1, "day": 1, "year": 1800},
            {"name": "A", "month": 1},
        ]
        for body in bad:
            self.assertEqual(client.post(self.url, body, format="json").status_code, 400, body)

    def test_leap_day_allowed(self):
        client = self.client_for(self.anna)
        self.assertEqual(client.post(self.url, {"name": "A", "month": 2, "day": 29}, format="json").status_code, 201)
        self.assertEqual(client.post(self.url, {"name": "B", "month": 2, "day": 29, "year": 2000}, format="json").status_code, 201)

    def test_update_and_clear_year(self):
        b = Birthday.objects.create(owner=self.anna, name="Оля", month=5, day=9, year=1990)
        client = self.client_for(self.anna)
        res = client.patch(f"{self.url}{b.pk}/", {"year": None, "note": "торт"}, format="json")
        self.assertEqual(res.status_code, 200)
        b.refresh_from_db()
        self.assertEqual((b.year, b.note), (None, "торт"))

    def test_private_to_owner(self):
        b = Birthday.objects.create(owner=self.anna, name="Оля", month=5, day=9)
        other = self.client_for(self.max)
        self.assertEqual(other.get(self.url).data, [])
        self.assertEqual(other.patch(f"{self.url}{b.pk}/", {"name": "X"}, format="json").status_code, 404)
        self.assertEqual(other.delete(f"{self.url}{b.pk}/").status_code, 404)
        self.assertEqual(self.client_for(self.anna).delete(f"{self.url}{b.pk}/").status_code, 204)
        self.assertFalse(Birthday.objects.exists())