# RouteShield

**Weather Intelligence for Safer Trucking**

RouteShield is a weather-aware truck routing application that compares alternative truck routes using forecasted weather conditions, cargo weight, checkpoint arrival times, and weather-related travel risk.

Developed as part of the Spotter Full Stack Developer Assessment.

## Features

- Alternative truck route generation
- Distance-based weather checkpoints
- ETA-based weather forecasting
- Weather and load-dependent risk classification
- Risk-prioritized route recommendations
- Interactive route visualization
- Weather corridor heatmap
- 48-hour forecast timeline

## Technology Stack

**Frontend:** React, TypeScript, Vite, Tailwind CSS, MapLibre GL JS, TanStack Query

**Backend:** Python, Django, Django REST Framework

**Planned external APIs:** HERE Routing and Geocoding, Open-Meteo

## Project Structure

- `frontend/` — React frontend
- `backend/` — Django REST API
- `docs/` — Architecture and technical documentation

## Local Development

### Backend

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```

Generate a secure Django secret key and update the backend `.env` file.

```powershell
python manage.py migrate
python manage.py runserver 8000
```

### Frontend

```powershell
cd frontend
npm install
Copy-Item .env.example .env
npm run dev
```

## Local Endpoints

- Frontend: http://localhost:5173
- Backend: http://localhost:8000
- Health check: http://localhost:8000/api/v1/health/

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

Weather forecasts and weather-related risk assessments are implemented in subsequent development phases.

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

The overall checkpoint risk is determined by the highest individual weather hazard. Missing required weather measurements produce an Unknown assessment unless an observed hazard already reaches No Travel.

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

## Development Progress

- [x] Project architecture
- [x] React and TypeScript foundation
- [x] Django REST Framework foundation
- [x] Environment configuration
- [x] Health-check endpoint
- [x] Routing API integration
- [x] Geocoding
- [x] Checkpoint generation
- [x] ETA-based weather integration
- [x] Weather risk engine
- [x] Route recommendation engine
- [x] Interactive map dashboard
- [ ] Weather heatmap
- [ ] Testing and optimization
- [ ] Production deployment

## Disclaimer

RouteShield is a developer assessment prototype and decision-support application. It is not a certified navigation or road safety system. Weather forecasts are subject to uncertainty.