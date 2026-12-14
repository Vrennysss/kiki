from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('tasks', '0003_recurring_tasks'),
    ]

    operations = [
        migrations.AddField(
            model_name='tasklist',
            name='is_regular',
            field=models.BooleanField(default=False),
        ),
    ]