from django.db import migrations, models


def _columns(schema_editor, table_name: str) -> set[str]:
    with schema_editor.connection.cursor() as cursor:
        return {col.name for col in schema_editor.connection.introspection.get_table_description(cursor, table_name)}


def apply_schema(apps, schema_editor):
    Note = apps.get_model("notes", "Note")
    NoteMember = apps.get_model("notes", "NoteMember")

    note_table = Note._meta.db_table
    if "trashed_at" not in _columns(schema_editor, note_table):
        field = models.DateTimeField(null=True, blank=True, db_index=True)
        field.set_attributes_from_name("trashed_at")
        field.model = Note
        schema_editor.add_field(Note, field)

    member_table = NoteMember._meta.db_table
    if "archived" not in _columns(schema_editor, member_table):
        field = models.BooleanField(default=False)
        field.set_attributes_from_name("archived")
        field.model = NoteMember
        schema_editor.add_field(NoteMember, field)
    else:
        quoted = schema_editor.quote_name(member_table)
        schema_editor.execute(f"UPDATE {quoted} SET archived = %s WHERE archived IS NULL", [False])
        if schema_editor.connection.vendor == "postgresql":
            schema_editor.execute(f"ALTER TABLE {quoted} ALTER COLUMN archived SET DEFAULT false")
            schema_editor.execute(f"ALTER TABLE {quoted} ALTER COLUMN archived SET NOT NULL")


def revert_schema(apps, schema_editor):
    Note = apps.get_model("notes", "Note")
    NoteMember = apps.get_model("notes", "NoteMember")

    member_table = NoteMember._meta.db_table
    if "archived" in _columns(schema_editor, member_table):
        field = models.BooleanField(default=False)
        field.set_attributes_from_name("archived")
        field.model = NoteMember
        schema_editor.remove_field(NoteMember, field)

    note_table = Note._meta.db_table
    if "trashed_at" in _columns(schema_editor, note_table):
        with schema_editor.connection.cursor() as cursor:
            constraints = schema_editor.connection.introspection.get_constraints(cursor, note_table)
        for name, info in constraints.items():
            if info.get("index") and info.get("columns") == ["trashed_at"]:
                schema_editor.execute(f"DROP INDEX {schema_editor.quote_name(name)}")
        field = models.DateTimeField(null=True, blank=True, db_index=False)
        field.set_attributes_from_name("trashed_at")
        field.model = Note
        schema_editor.remove_field(Note, field)


class Migration(migrations.Migration):

    dependencies = [
        ("notes", "0002_note_images"),
    ]

    operations = [
        migrations.SeparateDatabaseAndState(
            database_operations=[
                migrations.RunPython(apply_schema, revert_schema),
            ],
            state_operations=[
                migrations.AddField(
                    model_name="note",
                    name="trashed_at",
                    field=models.DateTimeField(blank=True, db_index=True, null=True),
                ),
                migrations.AddField(
                    model_name="notemember",
                    name="archived",
                    field=models.BooleanField(default=False),
                ),
            ],
        ),
    ]
