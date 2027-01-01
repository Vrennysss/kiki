from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("tasks", "0008_cover_preset_len"),
    ]

    operations = [
        migrations.AddField(
            model_name="listmember",
            name="archived",
            field=models.BooleanField(default=False),
        ),
    ]
