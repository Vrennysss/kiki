from django.urls import path

from . import groups, views

urlpatterns = [
    path("vault/files/", views.FilesView.as_view()),
    path("vault/zones/", views.ZonesView.as_view()),
    path("vault/groups/", groups.GroupsView.as_view()),
    path("vault/groups/<int:group_id>/", groups.GroupDetailView.as_view()),
    path("vault/zones/<int:zone_id>/groups/", groups.ZoneGroupsView.as_view()),
    path("vault/zone-groups/<int:group_id>/", groups.ZoneGroupDetailView.as_view()),
    path("vault/files/<int:file_id>/", views.FileDetailView.as_view()),
    path("vault/files/<int:file_id>/download/", views.FileDownloadView.as_view()),
    path("vault/files/<int:file_id>/shares/<int:zone_id>/", views.FileShareView.as_view()),
    path("vault/zones/<int:zone_id>/", views.ZoneDetailView.as_view()),
    path("vault/zones/<int:zone_id>/members/", views.ZoneMembersView.as_view()),
    path("vault/zones/<int:zone_id>/members/<int:user_id>/", views.ZoneMemberDetailView.as_view()),
    path("vault/zones/<int:zone_id>/respond/", views.ZoneRespondView.as_view()),
    path("vault/zones/<int:zone_id>/files/", views.ZoneFilesView.as_view()),
    path("vault/zones/<int:zone_id>/files/<int:file_id>/", views.ZoneFileDetailView.as_view()),
]
