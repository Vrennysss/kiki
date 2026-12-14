from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('wishlists', '0002_icon'),
    ]

    operations = [
        migrations.AddField(
            model_name='wishitem',
            name='given_at',
            field=models.DateTimeField(blank=True, null=True),
        ),
    ]