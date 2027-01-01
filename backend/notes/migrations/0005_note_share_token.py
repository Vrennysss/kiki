from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("notes", "0004_note_cover"),
    ]

    operations = [
        migrations.AddField(
            model_name="note",
            name="share_token",
            field=models.CharField(blank=True, db_index=True, max_length=32, null=True, unique=True),
        ),
    ]
