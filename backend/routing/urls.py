from django.urls import path

from .views import (
    analyze_trip,
    forecast_corridor,
    generate_routes,
    geocode_location,
    health_check,
    search_locations,
)

app_name = "routing"

urlpatterns = [
    path("weather/corridor/", forecast_corridor, name="forecast_corridor"),
    path(
        "health/",
        health_check,
        name="health_check",
    ),
    path(
        "locations/search/",
        search_locations,
        name="search_locations",
    ),
    path(
        "locations/geocode/",
        geocode_location,
        name="geocode_location",
    ),
    path(
        "routes/generate/",
        generate_routes,
        name="generate_routes",
    ),
    path(
        "trips/analyze/",
        analyze_trip,
        name="analyze_trip",
    ),
]
