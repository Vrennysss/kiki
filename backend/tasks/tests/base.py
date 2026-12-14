from core.models import Membership, Role
from core.tests.base import ApiTestCase

from tasks.models import ListMember, ListRole, ListStatus, Task, TaskList


class TasksTestCase(ApiTestCase):
    """Семья Орловых: Аня (владелец), Макс (участник), Ирина (участник), Катя (гость), Чужой (вне пространства)."""

    def setUp(self):
        super().setUp()
        self.anna = self.make_user("anna@example.com", "Аня")
        self.max = self.make_user("max@example.com", "Макс")
        self.irina = self.make_user("irina@example.com", "Ирина")
        self.katya = self.make_user("katya@example.com", "Катя")
        self.stranger = self.make_user("stranger@example.com", "Чужой")
        self.space = self.make_space(self.anna, "Семья")
        for user, role in [(self.max, Role.MEMBER), (self.irina, Role.MEMBER), (self.katya, Role.GUEST)]:
            Membership.objects.create(space=self.space, user=user, role=role)
        self.lists_url = f"/api/lists/"

    def make_list(self, owner, name="Дом", *, space=None, members=(), **kwargs) -> TaskList:
        """members: пары (пользователь, роль, статус)."""
        task_list = TaskList.objects.create(space=space or self.space, owner=owner, name=name, **kwargs)
        ListMember.objects.create(list=task_list, user=owner, role=ListRole.EDIT, status=ListStatus.OK)
        for user, role, st in members:
            ListMember.objects.create(list=task_list, user=user, role=role, status=st)
        return task_list

    def make_task(self, task_list, title="Задача", **kwargs) -> Task:
        return Task.objects.create(list=task_list, title=title, **kwargs)

    def shared(self, owner, *others, role=ListRole.EDIT, **kwargs) -> TaskList:
        return self.make_list(owner, members=[(u, role, ListStatus.OK) for u in others], **kwargs)
