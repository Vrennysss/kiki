import shutil
import tempfile
from io import BytesIO

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from PIL import Image
from rest_framework.test import APIClient

from tasks.models import ListStatus
from tasks.tests.base import TasksTestCase
from wishlists.models import WishItem, WishMember, Wishlist


def image_file(fmt="PNG", size=(40, 30), name="pic", exif=False, mode="RGB") -> SimpleUploadedFile:
    out = BytesIO()
    img = Image.new(mode, size, "#f8b6d0")
    kwargs = {}
    if exif:
        data = Image.Exif()
        data[0x010F] = "FakeCamera"  # Make
        data[0x8825] = {1: "N", 2: (55.0, 45.0, 0.0)}  # GPS
        kwargs["exif"] = data
    img.save(out, fmt, **kwargs)
    ext = {"JPEG": "jpg", "PNG": "png", "WEBP": "webp", "GIF": "gif"}[fmt]
    return SimpleUploadedFile(f"{name}.{ext}", out.getvalue(), content_type=f"image/{ext}")


class WishlistTestCase(TasksTestCase):
    """Те же люди: Аня (автор), Макс и Ирина (участники пространства), Катя (гость пространства), Чужой."""

    def setUp(self):
        super().setUp()
        self.media = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self.media, ignore_errors=True)
        override = override_settings(MEDIA_ROOT=self.media)
        override.enable()
        self.addCleanup(override.disable)
        self.url = f"/api/wishlists/"
        self.anon = APIClient(enforce_csrf_checks=True)

    def make_wishlist(self, owner, name="День рождения", *, members=(), pending=(), **kwargs) -> Wishlist:
        wl = Wishlist.objects.create(space=self.space, owner=owner, name=name, **kwargs)
        WishMember.objects.create(wishlist=wl, user=owner, status=ListStatus.OK)
        for user in members:
            WishMember.objects.create(wishlist=wl, user=user, status=ListStatus.OK)
        for user in pending:
            WishMember.objects.create(wishlist=wl, user=user, status=ListStatus.PENDING)
        return wl

    def make_item(self, wl, title="Наушники", **kwargs) -> WishItem:
        return WishItem.objects.create(wishlist=wl, title=title, **kwargs)

    def upload(self, client, item, file=None):
        return client.post(f"/api/wishlist-items/{item.pk}/image/", {"image": file or image_file()}, format="multipart")
