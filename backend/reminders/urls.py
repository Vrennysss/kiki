from django.urls import path

from . import views

urlpatterns = [
    path("reminders/", views.RemindersView.as_view()),
    path("reminders/prefs/", views.PrefsView.as_view()),
    path("reminders/devices/", views.DevicesView.as_view()),
    path("reminders/devices/<int:device_id>/", views.DeviceDetailView.as_view()),
    path("reminders/devices/<int:device_id>/test/", views.DeviceTestView.as_view()),
]
