from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("wishlists", "0003_wishitem_given_at"),
    ]

    operations = [
        migrations.AddField(model_name="wishlist", name="pattern", field=models.CharField(blank=True, default="", max_length=12)),
        migrations.AddField(model_name="wishlist", name="pattern_level", field=models.FloatField(default=1.0)),
        migrations.AddField(model_name="wishlist", name="cover_preset", field=models.CharField(blank=True, default="", max_length=12)),
        migrations.AddField(model_name="wishlist", name="cover", field=models.CharField(blank=True, default="", max_length=120)),
        migrations.AddField(model_name="wishlist", name="cover_version", field=models.PositiveIntegerField(default=0)),
        migrations.AddField(model_name="wishlist", name="cover_layout", field=models.CharField(default="hdr", max_length=4)),
        migrations.AddField(model_name="wishlist", name="cover_x", field=models.PositiveSmallIntegerField(default=50)),
        migrations.AddField(model_name="wishlist", name="cover_y", field=models.PositiveSmallIntegerField(default=50)),
        migrations.AddField(model_name="wishlist", name="cover_zoom", field=models.FloatField(default=1.0)),
        migrations.AddField(model_name="wishlist", name="tile_size", field=models.CharField(blank=True, default="", max_length=4)),
    ]
