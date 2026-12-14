from django.urls import path

from . import public, views

urlpatterns = [
    path("wishlists/", views.WishlistsView.as_view()),
    path("wishlists/<int:wishlist_id>/", views.WishlistDetailView.as_view()),
    path("wishlists/<int:wishlist_id>/cover/", views.WishlistCoverView.as_view()),
    path("wishlists/<int:wishlist_id>/members/", views.WishlistMembersView.as_view()),
    path("wishlists/<int:wishlist_id>/members/<int:user_id>/", views.WishlistMemberDetailView.as_view()),
    path("wishlists/<int:wishlist_id>/respond/", views.WishlistRespondView.as_view()),
    path("wishlists/<int:wishlist_id>/link/", views.WishlistLinkView.as_view()),
    path("wishlists/<int:wishlist_id>/items/", views.WishlistItemsView.as_view()),
    path("wishlist-items/<int:item_id>/", views.WishItemDetailView.as_view()),
    path("wishlist-items/<int:item_id>/image/", views.WishItemImageView.as_view()),
    path("wishlist-items/<int:item_id>/reserve/", views.WishItemReserveView.as_view()),
    path("public/wishlists/<str:token>/", public.PublicWishlistView.as_view()),
    path("public/wishlists/<str:token>/items/<int:item_id>/image/", public.PublicImageView.as_view()),
    path("public/wishlists/<str:token>/items/<int:item_id>/reserve/", public.PublicReserveView.as_view()),
]
