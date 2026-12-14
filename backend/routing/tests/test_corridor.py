from copy import deepcopy

import pytest

from routing.services.corridor import sample_corridor


def road(coords, name="a", kind="LineString"):
    return {
        "id": name,
        "geometry": {"type": kind, "coordinates": coords},
        "checkpoints": [{"risk": "HIGH"}],
    }


def test_short_and_repeated_vertices_keep_both_endpoints():
    a, b = [-105, 40], [-105.05, 40]
    route = road([a, a, b, b])
    before = deepcopy(route)
    result = sample_corridor([route])
    assert [(p["lng"], p["lat"]) for p in result["points"]] == [tuple(a), tuple(b)]
    assert sample_corridor([road([a, a])])["sample_count"] == 1
    assert sample_corridor([route]) == result
    assert route == before


def test_follows_bend_and_merges_shared_road_even_when_excluded():
    a, b, c = [-105, 39], [-105, 40], [-104, 40]
    routes = [
        road([a, b, c]),
        road([[a, b], [b, c]], "b", "MultiLineString"),
        road([a, b, [-106, 40]], "c"),
    ]
    routes[1]["recommendation"] = {"eligible": False}
    points = sample_corridor(routes)["points"]
    assert points[1]["lng"] == -105 and 39 < points[1]["lat"] < 40
    assert points[1]["route_ids"] == ["a", "b", "c"]
    assert len({p["id"] for p in points}) == len(points)
    assert len({(p["lat"], p["lng"]) for p in points}) == len(points)
    assert any(p["route_ids"] == ["a", "b"] for p in points)


def test_disconnected_parts_are_never_bridged():
    parts = [[[1, 1], [1, 1.1]], [[2, 2], [2, 2.1]]]
    route = road(parts, kind="MultiLineString")
    assert sample_corridor([route])["sample_count"] == 4
    with pytest.raises(ValueError):
        sample_corridor([route], max_samples=3)


def test_long_alternatives_share_budget_across_entire_length():
    routes = [road([[-125, 40], [-98, y], [-70, 40]], str(y)) for y in (30, 40, 50)]
    data = sample_corridor(routes)
    assert data["effective_spacing_miles"] > 25
    assert data["sample_count"] == 120
    assert data == sample_corridor(routes)
    for route in routes:
        points = [p for p in data["points"] if route["id"] in p["route_ids"]]
        # A shared endpoint appears once, in first-encounter order across routes.
        assert {-125, -70} <= {p["lng"] for p in points}
        assert any(-85 < p["lng"] < -70 for p in points)
    assert sample_corridor(routes, max_samples=8)["sample_count"] <= 8


@pytest.mark.parametrize(
    "coords",
    [
        [],
        [[0, 0]],
        [[0, 0], [181, 0]],
        [[0, 0], [0, -91]],
        [[0, 0], [float("nan"), 0]],
        [[True, 0], [1, 1]],
    ],
)
def test_invalid_geometry(coords):
    with pytest.raises(ValueError):
        sample_corridor([road(coords)])


def test_missing_geometry_and_vertex_limit(monkeypatch):
    with pytest.raises(KeyError):
        sample_corridor([{"id": "a"}])
    monkeypatch.setattr("routing.services.corridor.CORRIDOR_MAX_VERTICES", 2)
    with pytest.raises(ValueError):
        sample_corridor([road([[0, 0], [1, 1], [2, 2]])])
