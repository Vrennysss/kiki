from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("core", "0004_no_shared_spaces"),
    ]

    operations = [
        migrations.AddField(
            model_name="user",
            name="avatar",
            field=models.CharField(blank=True, default="", max_length=120),
        ),
        migrations.AddField(
            model_name="user",
            name="avatar_version",
            field=models.PositiveIntegerField(default=0),
        ),
    ]
