# Trip analysis and corridor forecast reference

[Project overview](../README.md) | [Backend services](../backend/routing/services/) | [Dashboard implementation](../frontend/README.md)

Paths in the implementation notes are relative to the repository root.

## Checkpoint and ETA Engine

RouteShield generates weather sampling checkpoints at configurable intervals of 10, 25, or 50 miles along each alternative truck route.

### Implementation

- WGS84 geodesic calculations using PyProj.
- Cumulative distance profiles for route sections.
- Provider-reported mileage reconciled with decoded route geometry.
- Binary search and geographic coordinate interpolation.
- Origin and destination checkpoints.
- Final partial-distance segment handling.
- Maneuver-based arrival time estimation.
- Section-based fallback when maneuver information is unavailable.
- UTC timestamp normalization.
- Efficient GeoJSON-based checkpoint visualization using MapLibre.

### ETA Estimation

Checkpoint arrival times are estimated using HERE Routing API maneuver offsets and durations, reconciled with section departure and arrival timestamps. When maneuver information is incomplete, section-level proportional interpolation is used.

Checkpoint responses preserve distance from origin, distance from the previous checkpoint, geographic coordinates, estimated arrival timestamp, and estimation method.

### Limitations

Checkpoint locations are approximations derived from the routing provider's compressed geometry. ETA calculations assume uniform movement within individual maneuver intervals and do not independently account for mandatory driver rest periods or unforeseen delays.

The trip analysis endpoint samples forecasts at these estimated times and uses them to assess each road segment.

## Weather Risk Assessment Engine

RouteShield classifies weather-related travel risk at each checkpoint using ETA-based weather forecasts and cargo weight.

### Risk Levels

Weather risk is categorized as Low, Moderate, High, Severe, or No Travel. Unknown represents an incomplete or unavailable risk assessment.

### Assessment Rules

The risk engine implements the wind, rainfall, snowfall, and load-dependent thresholds specified in the Spotter Full Stack Developer assessment.

- Wind speeds of at least 55 mph trigger No Travel for any cargo weight.
- Wind speeds from 45 to below 55 mph trigger No Travel when cargo exceeds 30,000 lb.
- Wind speeds from 35 to below 45 mph escalate to Severe when cargo exceeds 40,000 lb.

Overlapping rainfall and snowfall boundaries are assigned to the higher severity. Wind speed, rather than wind gust speed, is used for the assessment's wind thresholds.

### Combined Risk

The overall checkpoint risk is determined by the highest individual weather hazard. Missing required weather measurements produce an Unknown assessment unless a known forecast hazard already reaches No Travel.

### Route Risk Aggregation

Each checkpoint-to-checkpoint segment is assigned a risk classification using the higher endpoint severity, with explicit handling of Unknown and No Travel conditions.

Route summaries include:

- Mileage by risk category.
- Distance-weighted average risk.
- Maximum risk.
- Highest known hazard.
- Severe-risk mileage.
- High-risk mileage.
- No Travel mileage.
- Assessment completeness.

Average risk is unavailable when required weather information is incomplete.

### Map Visualization

Risk-colored route segments preserve the original road geometry. MapLibre renders route segments and checkpoint markers using shared severity colors and data-driven GeoJSON layers.

### Testing

Automated tests cover threshold boundaries, strict cargo weight limits, invalid measurements, incomplete weather, combined hazards, distance-weighted aggregation, geometry extraction, and Django REST API integration.

### Limitations

Segment severity is estimated from sampled checkpoint conditions and may not capture localized hazards between checkpoints. Weather forecasts and estimated arrival times are uncertain.

The assessment's risk rules are implemented as provided and are not independently validated commercial trucking safety standards. RouteShield is a developer assessment prototype, not a certified navigation or transportation safety system.

## Route Recommendation Engine

RouteShield recommends the preferred eligible truck route using lexicographic ranking based on the Spotter Full Stack Developer assessment requirements.

### Ranking Priorities

Routes are compared in the following order:

1. Fewest Severe-risk miles.
2. Fewest High-risk miles.
3. Lowest distance-weighted average risk.
4. Shortest estimated travel time.

Each subsequent criterion is evaluated only when the preceding criteria are equal. A deterministic route ID tie-breaker is applied when all four metrics are identical.

### Route Eligibility

Routes are excluded from recommendation when they contain:

- No Travel weather conditions.
- Unknown or incomplete weather risk assessments.
- Critical truck routing restrictions.
- Missing or invalid recommendation metrics.

Excluded routes remain visible for inspection, together with their exclusion reasons.

### Recommendation Features

- Automatic preferred-route selection.
- Fastest overall and fastest eligible route identification.
- Ranked route comparison.
- Human-readable recommendation explanations.
- Signed weather exposure and travel time comparisons.
- Explicit handling when no eligible route exists.

### Implementation

The recommendation engine runs entirely within the Django backend and reuses the risk summaries generated during trip analysis. No additional external API requests are required.

React displays recommendation results and automatically highlights the preferred route while preserving weather-based map colors.

### Limitations

Recommendations are based on forecast weather, estimated arrival times, sampled checkpoint conditions and the assessment's prescribed risk rules. An eligible route may still contain High or Severe weather conditions.

RouteShield is an assessment prototype and does not guarantee safe travel or replace official road restrictions, weather advisories or professional trucking safety decisions.

## Corridor forecast API

### Sampling a trip

`POST /api/v1/trips/analyze/` adds `forecast_corridor` after the existing ETA assessment and recommendation. Sampling is geographic only. It never requests corridor weather. Treat the descriptor as optional for older servers.

- On success the descriptor has `status: "AVAILABLE"`, `sample_count`, `target_spacing_miles`, `effective_spacing_miles`, `max_samples` and `points`. Each point has a deterministic coordinate-based string `id`, numeric `lat` and `lng`, and `route_ids` for paths sampled at that location. Membership includes excluded alternatives. Points use first-encounter order across routes and should not be connected to draw a road.
- On failure the trip remains usable. The descriptor has `status: "UNAVAILABLE"`, `sample_count: 0`, and `points: []`. The trip warnings include a safe explanation.
- WGS84 distances follow GeoJSON road vertices in longitude, latitude order. Connected MultiLineString parts join, disconnected parts retain separate endpoints. Identical paths share one allocation. Duplicate sample positions merge at the five-decimal weather-cache precision, including equivalent poles and antimeridians.
- The sampler reserves endpoints, then assigns each remaining interval to the path with the largest length divided by its current interval count. It stops at the 25-mile target or 120-location budget. Effective spacing is the larger of the target and the largest remaining gap. Interior samples use multiples of this spacing and the last interval can be shorter. Deduplication can leave unused slots. The sampler accepts one to three routes and at most 250,000 input vertices. Excessive geometry or endpoints that cannot fit the budget make the descriptor unavailable. See `backend/routing/constants.py`. Risk checkpoints retain their own 10, 25 or 50 mile intervals.

### Requesting the forecast

Send `POST /api/v1/weather/corridor/` with `Content-Type: application/json`. Use the active analysis descriptor's points directly. This example uses one sample from the Denver–Boulder verification.

```json
{"points":[{"id":"p39.73846_-104.99024","lat":39.73846,"lng":-104.99024}]}
```

Only `points` is accepted at the top level. Supply 1–120 unique IDs and geographic positions. IDs use 1–64 ASCII letters, digits, underscores, periods or hyphens and cannot start with a period. Latitude and longitude must be finite JSON numbers within ±90 and ±180 respectively. Optional `route_ids` accepts up to three nonempty strings of up to 128 characters and is ignored after validation. No query parameters, credentials, provider URLs, variable selection or horizon overrides are accepted.

The server validates this request independently. It does not rerun HERE, use a saved trip, change the recommendation or evaluate checkpoint risk. Invalid requests return 400, oversized declared bodies above 128 KiB return 413, unsupported media types return 415 and throttled requests return 429. The endpoint limits each direct peer address to ten requests per minute including validation failures. Local Django uses process-local caching. Render can use shared Redis. For production, enforce request sizes and quotas at ingress, configure trusted proxy addresses, and use shared caching across workers. The application throttle is best-effort and cannot guarantee a global provider quota.

### Reading a successful HTTP 200 response

| Field | Meaning |
| --- | --- |
| `status` | `COMPLETE` when every value exists, `PARTIAL` when some exist, `UNAVAILABLE` when none exist |
| `source` | `Open-Meteo` |
| `reference_time`, `generated_at` | ISO 8601 UTC request hour and response generation instant |
| `horizon_hours`, `step_hours`, `timestamps` | 48, 1 and 49 shared ISO 8601 UTC timestamps including both endpoints |
| `units` | `wind_mph` uses mph. Both precipitation fields use in/hr |
| `sample_count`, `points` | Number requested and results in request order, including unavailable locations |
| `coverage` | Each measurement key maps to `valid_counts` and `percent`, both arrays of length 49 |
| `warnings` | Safe strings for retrieval or coverage problems |

Each point echoes `id`, `lat`, `lng` and has a raw dataset retrieval timestamp `fetched_at` (UTC or null). Its three arrays contain exactly 49 nonnegative numbers or nulls each, at most 17,640 measurement values across a request.

- `wind_mph` is sustained 10 m wind at the frame time.
- `rain_in_per_hour` combines liquid rain and showers during the preceding hour. Both components must exist.
- `snow_in_per_hour` measures preceding-hour snowfall depth, excluding any conversion to water equivalent.

Frame zero is the forecast for the UTC hour containing the request start. It need not represent an observation. All points use the same frame time regardless of truck ETA. The raw weather service validates contiguous hourly UTC time axes. Invalid axes invalidate that location. Missing hours outside a dataset, unavailable variables, unsupported units and invalid measurements produce nulls without interpolation or carry-forward. Zero is valid. Each frame's percentage equals 100 times the variable's non-null count divided by all requested locations, rounded to two decimals.

The existing weather service checks the raw forecast cache once per collection. Defaults are a 900-second cache lifetime, seven forecast days, 25 locations per Open-Meteo batch and three concurrent workers. A cold 120-point request needs up to five batches. Cached checkpoint locations are reusable. Failed batches leave gaps and can be retried on explicit refresh. There is no derived dataset cache.

### Dashboard integration

Fetch once on demand per active analysis and retain all 49 frames separately from trip results. Discard obsolete responses when the analysis changes. Select a variable and hour locally, display the absolute UTC timestamp and corresponding coverage, and omit missing values. An explicit refresh may advance the reference hour. Keep the ETA inspector, risk lines and recommendation unchanged.

The dashboard uses the `forecastPanel` region and inserts an independent MapLibre layer below `OTHER_ROUTE_LAYER_ID`, preserving ordering after a style reload or hiding alternatives. A native MapLibre heatmap represents relative weighted point density. Sampling density and spacing affect it, so it cannot establish exact weather between samples. The timeline plays hourly steps locally at 750 ms per frame. Use Sample values to inspect exact readings.
