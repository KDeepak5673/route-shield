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