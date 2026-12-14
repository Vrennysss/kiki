from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('calendars', '0003_event_place_mentions_attachments'),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.CreateModel(
            name='Birthday',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('name', models.CharField(max_length=80, verbose_name='имя')),
                ('month', models.PositiveSmallIntegerField(verbose_name='месяц')),
                ('day', models.PositiveSmallIntegerField(verbose_name='день')),
                ('year', models.PositiveSmallIntegerField(blank=True, null=True, verbose_name='год рождения')),
                ('note', models.CharField(blank=True, default='', max_length=200, verbose_name='заметка')),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('owner', models.ForeignKey(on_delete=models.deletion.CASCADE, related_name='birthdays', to=settings.AUTH_USER_MODEL)),
            ],
            options={
                'verbose_name': 'день рождения',
                'verbose_name_plural': 'дни рождения',
                'ordering': ['month', 'day', 'name', 'id'],
            },
        ),
    ]