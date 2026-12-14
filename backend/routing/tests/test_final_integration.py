from copy import deepcopy
from unittest.mock import patch

from django.test import override_settings

from routing.services.checkpoints import CheckpointService, prepare_sections
from routing.services.corridor import sample_corridor
from routing.services.route_risk import RouteRiskService
from routing.tests.risk_fixtures import make_risk_route


@override_settings(
    CORS_ALLOWED_ORIGINS=["http://localhost:5173", "http://localhost:4173"]
)
def test_preview_preflight_and_exact_origins(client):
    for origin in [
        "http://localhost:5173",
        "http://localhost:4173",
        "http://localhost:41730",
        "http://127.0.0.1:4173",
        "https://localhost:4173",
    ]:
        allowed = (
            origin
            if origin in {"http://localhost:5173", "http://localhost:4173"}
            else None
        )
        response = client.options(
            "/api/v1/weather/corridor/",
            HTTP_ORIGIN=origin,
            HTTP_ACCESS_CONTROL_REQUEST_METHOD="POST",
            HTTP_ACCESS_CONTROL_REQUEST_HEADERS="content-type",
        )
        assert response.get("Access-Control-Allow-Origin") == allowed
        assert (
            client.get("/api/v1/health/", HTTP_ORIGIN=origin).get(
                "Access-Control-Allow-Origin"
            )
            == allowed
        )


def test_shared_profile_preserves_checkpoints_segments_and_corridor():
    route = make_risk_route(distance_miles=1250)
    route["geometry"]["coordinates"] = [[-88, 41], [-93, 40], [-93, 40], [-105, 39]]
    expected = deepcopy(route)
    expected["checkpoints"] = CheckpointService.generate(expected, 10)
    RouteRiskService.assess_routes([expected], 35000)
    corridor = sample_corridor([expected])
    profile = prepare_sections(route)
    with (
        patch(
            "routing.services.route_risk.prepare_sections", side_effect=AssertionError
        ),
        patch(
            "routing.services.checkpoints.prepare_sections", side_effect=AssertionError
        ),
    ):
        route["checkpoints"] = CheckpointService.generate(route, 10, prepared=profile)
        RouteRiskService.assess_routes([route], 35000, prepared=[profile])
        assert route == expected
        assert sample_corridor([route], prepared=[profile]) == corridor


def test_corridor_rejects_bad_length_before_provider_calls(client):
    with patch("routing.views.corridor_forecast") as provider:
        for length, code in [("invalid", 400), ("-1", 400), ("131073", 413)]:
            response = client.post(
                "/api/v1/weather/corridor/",
                data="{}",
                content_type="application/json",
                CONTENT_LENGTH=length,
                REMOTE_ADDR="192.0.2.53",
            )
            assert response.status_code == code
        provider.assert_not_called()
