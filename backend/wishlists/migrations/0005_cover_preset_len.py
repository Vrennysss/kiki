from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("wishlists", "0004_wishlist_appearance"),
    ]

    operations = [
        migrations.AlterField(
            model_name="wishlist",
            name="cover_preset",
            field=models.CharField(blank=True, default="", max_length=24),
        ),
    ]
