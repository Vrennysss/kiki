from django.urls import path

from . import views

urlpatterns = [
    path("lists/", views.ListsView.as_view()),
    path("today/", views.TodayView.as_view()),
    path("deadlines/", views.DeadlinesView.as_view()),
    path("lists/regular/", views.RegularListView.as_view()),
    path("lists/<int:list_id>/", views.ListDetailView.as_view()),
    path("lists/<int:list_id>/cover/", views.ListCoverView.as_view()),
    path("lists/<int:list_id>/members/", views.ListMembersView.as_view()),
    path("lists/<int:list_id>/members/<int:user_id>/", views.ListMemberDetailView.as_view()),
    path("lists/<int:list_id>/respond/", views.ListRespondView.as_view()),
    path("lists/<int:list_id>/archive/", views.ListArchiveView.as_view()),
    path("lists/<int:list_id>/tasks/", views.ListTasksView.as_view()),
    path("tasks/<int:task_id>/", views.TaskDetailView.as_view()),
]
