from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("tasks", "0007_list_appearance"),
    ]

    operations = [
        migrations.AlterField(
            model_name="tasklist",
            name="cover_preset",
            field=models.CharField(blank=True, default="", max_length=24),
        ),
    ]
