import shutil
import tempfile

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings

from tasks.models import ListStatus
from tasks.tests.base import TasksTestCase
from vault import storage
from vault.models import FileShare, VaultFile, Zone, ZoneMember

SECRET = b"\xd0\x9f\xd0\xb0\xd1\x81\xd0\xbf\xd0\xbe\xd1\x80\xd1\x82 \xe2\x84\x96 4510 123456 -- very secret body"


def upload_file(name="passport.pdf", data=SECRET, content_type="application/pdf") -> SimpleUploadedFile:
    return SimpleUploadedFile(name, data, content_type=content_type)


class VaultTestCase(TasksTestCase):
    """Аня (создаёт зоны), Макс и Ирина (участники пространства), Катя (гость), Чужой (вне пространства)."""

    def setUp(self):
        super().setUp()
        self.media = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self.media, ignore_errors=True)
        override = override_settings(MEDIA_ROOT=self.media)
        override.enable()
        self.addCleanup(override.disable)
        self.files_url = f"/api/vault/files/"
        self.zones_url = f"/api/vault/zones/"

    def upload(self, user, name="passport.pdf", data=SECRET, **extra):
        return self.client_for(user).post(self.files_url, {"file": upload_file(name, data), **extra}, format="multipart")

    def make_zone(self, owner, name="Семейные документы", *, members=(), pending=(), **kwargs) -> Zone:
        zone = Zone.objects.create(space=self.space, owner=owner, name=name, **kwargs)
        ZoneMember.objects.create(zone=zone, user=owner, status=ListStatus.OK)
        for user in members:
            ZoneMember.objects.create(zone=zone, user=user, status=ListStatus.OK)
        for user in pending:
            ZoneMember.objects.create(zone=zone, user=user, status=ListStatus.PENDING)
        return zone

    def make_file(self, owner, name="doc.pdf", data=SECRET) -> VaultFile:
        res = self.upload(owner, name, data)
        assert res.status_code == 201, res.data
        return VaultFile.objects.get(pk=res.data["id"])

    def share(self, file, zone, days=0):
        res = self.client_for(file.owner).put(f"/api/vault/files/{file.pk}/shares/{zone.pk}/", {"expires_days": days}, format="json")
        assert res.status_code == 200, res.data
        return FileShare.objects.get(file=file, zone=zone)

    def download(self, user, file):
        res = self.client_for(user).get(f"/api/vault/files/{file.pk}/download/")
        body = b"".join(res.streaming_content) if res.status_code == 200 else b""
        return res, body

    def blobs(self):
        return sorted(p.name for p in storage.vault_dir().iterdir())
