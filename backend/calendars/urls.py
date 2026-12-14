from django.urls import path

from . import birthdays, geo, summary, views

urlpatterns = [
    path("calendars/", views.CalendarsView.as_view()),
    path("events/", views.EventsView.as_view()),
    path("events/summary/", summary.SummaryView.as_view()),
    path("calendars/<int:calendar_id>/", views.CalendarDetailView.as_view()),
    path("calendars/<int:calendar_id>/members/", views.CalendarMembersView.as_view()),
    path("calendars/<int:calendar_id>/members/<int:user_id>/", views.CalendarMemberDetailView.as_view()),
    path("calendars/<int:calendar_id>/respond/", views.CalendarRespondView.as_view()),
    path("calendars/<int:calendar_id>/events/", views.CalendarEventsView.as_view()),
    path("events/<int:event_id>/", views.EventDetailView.as_view()),
    path("events/<int:event_id>/attachments/<int:file_id>/download/", views.EventAttachmentDownloadView.as_view()),
    path("birthdays/", birthdays.BirthdaysView.as_view()),
    path("birthdays/<int:birthday_id>/", birthdays.BirthdayDetailView.as_view()),
    path("geo/config/", geo.GeoConfigView.as_view()),
    path("geo/search/", geo.GeoSearchView.as_view()),
    path("geo/reverse/", geo.GeoReverseView.as_view()),
]
