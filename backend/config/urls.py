from django.conf import settings
from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path("api/", include("core.urls")),
    path("api/", include("tasks.urls")),
    path("api/", include("calendars.urls")),
    path("api/", include("reminders.urls")),
    path("api/", include("wishlists.urls")),
    path("api/", include("vault.urls")),
    path("api/", include("notes.urls")),
]

if settings.DJANGO_ADMIN_ENABLED:
    urlpatterns.append(path("django-admin/", admin.site.urls))
