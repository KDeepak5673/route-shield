from django.conf import settings
from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path("api/v1/", include("routing.urls")),
]

if not settings.ON_RENDER:
    urlpatterns.append(path("admin/", admin.site.urls))
