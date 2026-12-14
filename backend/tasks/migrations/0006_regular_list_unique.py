# Ограничение отдельной миграцией: в Postgres индекс нельзя создавать в одной транзакции с правкой строк (pending trigger events).
from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("tasks", "0005_merge_regular_lists"),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.AddConstraint(
            model_name="tasklist",
            constraint=models.UniqueConstraint(
                condition=models.Q(("is_regular", True)), fields=("owner",), name="uniq_regular_list_per_owner"
            ),
        ),
    ]
