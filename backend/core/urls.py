from django.urls import path

from . import admin_api, views

urlpatterns = [
    path("auth/csrf", views.CsrfView.as_view()),
    path("auth/login", views.LoginView.as_view()),
    path("auth/logout", views.LogoutView.as_view()),
    path("auth/token/", views.TokenAuthView.as_view()),
    path("auth/me", views.MeView.as_view()),
    path("auth/me/avatar/", views.MeAvatarView.as_view()),
    path("users/<int:user_id>/avatar/", views.UserAvatarView.as_view()),
    path("auth/password", views.PasswordChangeView.as_view()),
    path("invitations/<str:token>", views.InvitationPreviewView.as_view()),
    path("invitations/<str:token>/accept", views.InvitationAcceptView.as_view()),
    path("admin/users/", admin_api.AdminUsersView.as_view()),
    path("admin/users/<int:user_id>/reset-password/", admin_api.AdminResetPasswordView.as_view()),
    path("admin/invitations/", admin_api.AdminInvitationsView.as_view()),
    path("admin/invitations/<int:invite_id>/", admin_api.AdminInvitationDetailView.as_view()),
    path("password-reset/<str:token>", admin_api.PasswordResetPreviewView.as_view()),
    path("password-reset/<str:token>/confirm", admin_api.PasswordResetConfirmView.as_view()),
    path("people/", views.PeopleView.as_view()),
]
