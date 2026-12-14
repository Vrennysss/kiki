from django.db import migrations
from django.db.models import Count


def merge_regular_lists(apps, schema_editor):
    """У каждого владельца оставляет один список «Регулярные», самый старый: задачи из лишних переносит в него, лишние удаляет."""
    TaskList = apps.get_model("tasks", "TaskList")
    Task = apps.get_model("tasks", "Task")
    owners = (
        TaskList.objects.filter(is_regular=True).values("owner_id").annotate(n=Count("id")).filter(n__gt=1).values_list("owner_id", flat=True)
    )
    for owner_id in list(owners):
        keep, *extra = TaskList.objects.filter(owner_id=owner_id, is_regular=True).order_by("created_at", "id")
        extra_ids = [tl.pk for tl in extra]
        Task.objects.filter(list_id__in=extra_ids).update(list_id=keep.pk)
        TaskList.objects.filter(pk__in=extra_ids).delete()


class Migration(migrations.Migration):

    dependencies = [
        ("tasks", "0004_tasklist_is_regular"),
    ]

    operations = [
        migrations.RunPython(merge_regular_lists, migrations.RunPython.noop),
    ]
