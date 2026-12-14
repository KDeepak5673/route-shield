# RouteShield

**Weather-aware truck routing** · Spotter Full Stack Developer Assessment

[![Open RouteShield](https://img.shields.io/badge/Open_live_application-0F766E?style=for-the-badge)](https://route-shield-rust.vercel.app/)
[![GitHub repository](https://img.shields.io/badge/Source_code-0C2635?style=for-the-badge&logo=github)](https://github.com/KDeepak5673/route-shield)

![React](https://img.shields.io/badge/React-19-0C2635?logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Django](https://img.shields.io/badge/Django-5.2-092E20?logo=django)
![MapLibre](https://img.shields.io/badge/MapLibre_GL_JS-0F766E)

A dispatcher choosing between truck routes needs to know **where the truck will encounter weather and when it will get there**. RouteShield compares up to three HERE truck routes using forecast wind, rain and snow at each checkpoint’s estimated arrival time. It explains which routes qualify for recommendation and what the preferred route costs in extra travel time.

[**Try the live dashboard**](https://route-shield-rust.vercel.app/) · [Run locally](#run-locally) · [API reference](#api-reference) · [Technical guide](docs/analysis.md)

## Application screenshots

![Denver to Boulder dashboard showing three eligible routes, the recommended US-36 route and a wind heatmap with a 48-hour slider](docs/screenshots/forecast.png)

In this live Denver–Boulder example, the 29.39-mile route beat a shorter 28.2-mile alternative. The weather metrics tied, so the estimated travel time decided the ranking.

<details>
<summary><strong>Compare all three routes side by side</strong></summary>

![Comparison of three eligible routes with equal risk scores and travel durations of 34, 37 and 44 minutes](docs/screenshots/comparison.png)

</details>

<details>
<summary><strong>Inspect the forecast at the 25-mile checkpoint</strong></summary>

![Checkpoint inspector showing arrival time, wind, gusts, temperature, precipitation and the forecast sampling interval](docs/screenshots/checkpoint.png)

</details>

## Key features

- **Plan a truck trip.** Search for locations, enter a UTC departure and cargo weight, and choose 10, 25 or 50-mile checkpoint spacing.
- **Compare exposure.** Inspect ranked alternatives, risk mileage, travel time and exclusion reasons. Selecting another route leaves the recommendation intact.
- **Follow the road.** Inspect risk-colored road segments, open individual checkpoints from the map or table, and navigate between them.
- **Explore the next 48 hours.** Switch between wind, rain and snow, play the hourly frames or read exact sample values.
- **Keep the last successful analysis.** Editing a draft or retrying a failed request preserves earlier results with their original trip parameters.

## System architecture

```mermaid
flowchart LR
    UI["React dashboard · Vercel"] -->|Trip inputs| API["Django REST API · Render"]
    API -->|Location search and truck routing| HERE["HERE"]
    API -->|Road geometry and maneuver times| ETA["Checkpoints and ETAs"]
    ETA --> Risk["Weather risk and ranking"]
    API -->|Corridor sample points| Frames["49 common UTC frames"]
    Weather["Cached hourly weather"] --> Risk
    Weather --> Frames
    Weather -->|Cache misses| Provider["Open-Meteo"]
    Risk -->|Recommendation and risk segments| UI
    Frames -->|On demand| UI
    UI --> Map["MapLibre GL JS"]
```

### Technology stack

| Layer | Tools |
| --- | --- |
| Dashboard | React, TypeScript, Vite, Tailwind CSS, TanStack Query, Axios |
| Mapping and geometry | MapLibre GL JS, react-map-gl, PyProj, HERE Routing and Geocoding |
| API and forecasts | Python, Django REST Framework, HTTPX, Open-Meteo, Django cache with optional Redis |
| Delivery and testing | Render, Gunicorn, WhiteNoise, Vercel, pytest, Vitest, Testing Library |

## Route analysis workflow

### 1. Checkpoints and estimated arrival times

Django decodes each route’s road geometry and measures cumulative distance along it using WGS84 geodesics. It places checkpoints at the requested interval, including both endpoints. HERE maneuver offsets and durations determine the ETA. When maneuver data is incomplete, the engine estimates elapsed time proportionally within the route section.

### 2. Weather risk and cargo-dependent wind rules

The backend evaluates sustained wind, rainfall and snowfall at each checkpoint’s ETA. The table shows the base classifications before cargo adjustments.

| Risk | Wind (mph) | Rain (in/hr) | Snow (in/hr) |
| --- | --- | --- | --- |
| Low | < 25 | < 0.10 | < 0.5 |
| Moderate | 25 to < 35 | 0.10 to < 0.25 | 0.5 to < 1 |
| High | 35 to < 45 | 0.25 to < 0.50 | 1 to < 2 |
| Severe | 45 to < 55 | 0.50 through 1.00 | 2 through 3 |
| No Travel | ≥ 55 | > 1.00 | > 3 |

At **35 to below 45 mph**, cargo over **40,000 lb** raises wind risk to Severe. At **45 to below 55 mph**, cargo over **30,000 lb** raises it to No Travel. Both weight comparisons are strict.

The highest hazard determines checkpoint risk. Missing required data produces **Unknown** unless a known hazard already warrants **No Travel**. The engine uses the higher endpoint severity for each road segment, tracks mileage by category and weights average risk by distance.

### 3. Route recommendation

Django excludes routes with No Travel conditions, unknown or incomplete assessments, critical routing restrictions or invalid ranking metrics. Excluded routes remain inspectable. If none qualify, the dashboard reports that no recommendation is available.

The backend compares eligible routes in this order, advancing only on ties.

1. Fewest Severe miles
2. Fewest High miles
3. Lowest distance-weighted average risk
4. Shortest travel duration

Route ID breaks an exact tie. Weather trade-offs use the fastest **eligible** route as the baseline. The fastest overall route may be excluded.

## Independent weather heatmap and 48-hour timeline

| Question | Time basis | Effect |
| --- | --- | --- |
| What might the truck encounter? | Each checkpoint’s own ETA | Determines route risk and recommendation |
| What might conditions look like across the corridor at one time? | One UTC hour shared by all samples | Updates only the forecast overlay |

The corridor sampler follows all returned roads, deduplicates shared locations and adjusts spacing to stay within **120 samples**. Enabling Forecast loads **49 hourly frames** from hour 0 through hour 48. Hour 0 is the reference forecast hour. Rain and snow represent accumulation over the preceding hour.

Playback advances every 750 ms. Switching variables and moving the slider use the downloaded dataset. **Neither action changes checkpoint forecasts, risk classifications or route rankings.**

MapLibre displays relative weighted intensity. Sample spacing and overlapping kernels affect color. Use **Sample values** for exact readings at sampled locations. Missing values stay unavailable, while measured zeroes count toward coverage.

[Sampling, response fields and coverage calculations](docs/analysis.md) · [Frontend state and map rendering](frontend/README.md)

## Performance benchmarks

Measurements from local compiled Chrome runs against live providers and a separate deterministic fixture. Hosted latency varies.

| Measurement | Recorded result |
| --- | --- |
| Application entry JavaScript | 1,571.00 → 437.45 kB, **72.2% smaller** |
| Startup JS transfer including map runtime and worker | 596,984 → 595,624 bytes |
| Live Chicago–Denver trip | Three routes, **132 checkpoints**, 111 unique corridor samples |
| Analysis / forecast / cached refresh | 8.96 s / 3.84 s / 82.5 ms |
| Measured slider traversal and playback | **0 additional API requests** |
| 120-sample fixture, 48 forward steps | 48 forecast updates, **0 route or checkpoint GeoJSON replacements** |

The entry reduction lets the planner load separately from MapLibre. Total initial JavaScript transfer changed little. Vite still reports the large MapLibre runtime chunk.

## Project structure

```text
backend/
  config/           Django settings, URL routing and WSGI
  routing/          API views, validation, services and tests
frontend/
  src/components/   Planner, route comparison, map and inspector
  src/hooks/        Analysis, selection, forecast and playback state
  src/services/     API clients and response handling
  src/tests/        Frontend regression tests
docs/               Technical guides and application screenshots
```

## Run locally

Use Python 3.14, Node.js 22.x, npm and a HERE credential with routing and location-search access. The commands below use PowerShell. Copy the examples only on first setup.

```powershell
git clone https://github.com/KDeepak5673/route-shield.git
cd route-shield/backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env.example .env
```

Set the backend secrets in `backend/.env` before starting Django.

```powershell
python manage.py migrate
python manage.py runserver 8000
```

In a second terminal, start from the repository root.

```powershell
cd frontend
npm ci
Copy-Item .env.examples .env
npm run dev
```

Open `http://localhost:5173`. For a compiled preview, run `npm run build` followed by `npm run preview` and open `http://localhost:4173`. The local CORS configuration supports both origins. Existing environment files must include both in the allowlist.

### Environment variables

| File | Variable | Purpose |
| --- | --- | --- |
| [Backend example](backend/.env.example) | `DJANGO_SECRET_KEY`, `HERE_API_KEY` | Generate a private Django secret and supply a HERE key |
| Backend | `DJANGO_DEBUG`, `DJANGO_ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS` | Local or hosted security settings |
| Backend | `REDIS_URL`, `WEATHER_API_KEY` | Optional private cache and provider-plan credential |
| [Frontend example](frontend/.env.examples) | `VITE_API_BASE_URL` | `http://localhost:8000/api/v1` locally, with the version prefix exactly once |
| Frontend | `VITE_MAP_STYLE_URL` | Optional map style override |

Keep credentials on the backend. Vite exposes `VITE_` variables in the browser build.

## API reference

All paths are relative to `/api/v1/`. Send POST bodies as JSON.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `health/` | Check API availability without contacting providers |
| GET | `locations/search/?q=Denver` | Retrieve autocomplete suggestions |
| GET | `locations/geocode/?q=Denver` | Resolve location text to coordinates |
| POST | `routes/generate/` | Generate truck routes, checkpoints and ETAs |
| POST | `trips/analyze/` | Assess weather, rank routes and return corridor sample points |
| POST | `weather/corridor/` | Fetch common-time frames for the supplied `points` |

Trip requests include `origin`, `destination`, `departure_time`, `load_weight_lb` and `checkpoint_interval_miles`. See the [request validators](backend/routing/serializers.py) and [corridor API contract](docs/analysis.md#corridor-forecast-api).

## Automated testing

**279 tests passed** in the submission verification run. Run each suite from its own directory with the backend virtual environment activated for Python commands.

| Directory | Commands | Passing tests |
| --- | --- | ---: |
| `backend/` | `python manage.py check` · `pytest -q` | 195 |
| `frontend/` | `npm test` | 84 |

For a serial frontend run on resource-constrained machines, use `npm test -- --no-file-parallelism`.

## Render and Vercel deployment

The [live dashboard](https://route-shield-rust.vercel.app/) runs on Vercel. Render hosts the Django API through Gunicorn. The [deployment guide](docs/deployment.md) covers build commands, the health check, HTTPS, exact origins, caching and provider budgets.

## Technical limitations

Forecasts and arrival times can change. Checkpoint sampling can miss localized hazards, and the heatmap cannot give exact readings between samples. Even an eligible route may contain High or Severe conditions.

**RouteShield is an assessment prototype.** It cannot guarantee safe travel or replace official road restrictions, weather advisories or professional driving decisions.

## Author

[Deepak Kumar](https://github.com/KDeepak5673) · [GitHub repository](https://github.com/KDeepak5673/route-shield) · [Live application](https://route-shield-rust.vercel.app/)
