from django.urls import path

from . import views

urlpatterns = [
    path("notes/", views.NotesView.as_view()),
    path("notes/trash/empty/", views.NoteTrashEmptyView.as_view()),
    path("notes/images/", views.NoteImagesView.as_view()),
    path("notes/images/<int:image_id>/", views.NoteImageView.as_view()),
    path("notes/<int:note_id>/", views.NoteDetailView.as_view()),
    path("notes/<int:note_id>/archive/", views.NoteArchiveView.as_view()),
    path("notes/<int:note_id>/restore/", views.NoteRestoreView.as_view()),
    path("notes/<int:note_id>/members/", views.NoteMembersView.as_view()),
    path("notes/<int:note_id>/members/<int:user_id>/", views.NoteMemberDetailView.as_view()),
    path("notes/<int:note_id>/respond/", views.NoteRespondView.as_view()),
    path("notes/<int:note_id>/share/", views.NoteShareView.as_view()),
    path("public/notes/<str:token>/", views.PublicNoteView.as_view()),
    path("public/notes/<str:token>/images/<int:image_id>/", views.PublicNoteImageView.as_view()),
]
