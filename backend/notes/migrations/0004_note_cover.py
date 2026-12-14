from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("notes", "0003_note_archive_and_trash"),
    ]

    operations = [
        migrations.AddField(
            model_name="note",
            name="cover_preset",
            field=models.CharField(blank=True, default="", max_length=24),
        ),
        migrations.AddField(
            model_name="note",
            name="cover_layout",
            field=models.CharField(default="hdr", max_length=4),
        ),
    ]
