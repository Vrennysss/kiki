from django.core.cache import cache
from rest_framework.test import APIClient, APITestCase

from core.models import Invitation, Membership, Role, Space, User

PASSWORD = "correct-horse-42"


class ApiTestCase(APITestCase):
    def setUp(self):
        cache.clear()  # сбрасываем счётчики троттлинга

    def make_user(self, email, name=None, **extra) -> User:
        return User.objects.create_user(email=email, password=PASSWORD, display_name=name or email.split("@")[0], **extra)

    def client_for(self, user: User) -> APIClient:
        client = APIClient()
        client.force_authenticate(user)
        return client

    def make_space(self, owner: User, name="Семья", **members) -> Space:
        """members: имя=роль, например make_space(owner, ann=Role.ADMIN)."""
        space = Space.objects.create(name=name, created_by=owner)
        Membership.objects.create(space=space, user=owner, role=Role.OWNER)
        for user, role in members.items():
            Membership.objects.create(space=space, user=user, role=role)
        return space

    def make_invite(self, space, by, **kwargs) -> Invitation:
        return Invitation.objects.create(space=space, invited_by=by, **kwargs)
