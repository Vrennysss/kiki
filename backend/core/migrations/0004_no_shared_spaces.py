from django.db import migrations

# Всё содержимое хранится в личном пространстве владельца; доступ другим людям даёт участие в конкретном
# списке, календаре, заметке, зоне или вишлисте. Общие пространства больше не нужны.
OWNED = [
    ("tasks", "TaskList"),
    ("calendars", "Calendar"),
    ("wishlists", "Wishlist"),
    ("notes", "Note"),
    ("vault", "Zone"),
    ("vault", "VaultFile"),
    ("vault", "FileGroup"),
]


def move_to_personal_spaces(apps, schema_editor):
    User = apps.get_model("core", "User")
    Space = apps.get_model("core", "Space")
    Membership = apps.get_model("core", "Membership")

    homes = {}
    for user in User.objects.all():
        home = Space.objects.filter(is_personal=True, created_by=user).first()
        if home is None:
            home = Space.objects.create(name="Личное", is_personal=True, created_by=user)
            Membership.objects.create(space=home, user=user, role="owner")
        homes[user.pk] = home

    for app, name in OWNED:
        model = apps.get_model(app, name)
        for user_id, home in homes.items():
            model.objects.filter(owner_id=user_id).exclude(space_id=home.pk).update(space_id=home.pk)
        leftover = model.objects.filter(space__is_personal=False).count()
        if leftover:  # удалять пространства с данными нельзя: они удалились бы каскадом
            raise RuntimeError(f"{app}.{name}: {leftover} записей остались в общих пространствах")

    # Вместе с общими пространствами уходят их участия и приглашения в них.
    Space.objects.filter(is_personal=False).delete()


class Migration(migrations.Migration):
    dependencies = [
        ("core", "0003_platform_invites_resets"),
        ("tasks", "0002_icon"),
        ("calendars", "0003_event_place_mentions_attachments"),
        ("wishlists", "0002_icon"),
        ("vault", "0003_groups"),
        ("notes", "0001_initial"),
    ]

    operations = [migrations.RunPython(move_to_personal_spaces, migrations.RunPython.noop)]
