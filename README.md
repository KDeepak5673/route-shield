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

## Development Progress

- [x] Project architecture
- [x] React and TypeScript foundation
- [x] Django REST Framework foundation
- [x] Environment configuration
- [x] Health-check endpoint
- [ ] Routing API integration
- [ ] Geocoding
- [ ] Checkpoint generation
- [ ] ETA-based weather integration
- [ ] Weather risk engine
- [ ] Route recommendation engine
- [ ] Interactive map dashboard
- [ ] Weather heatmap
- [ ] Testing and optimization
- [ ] Production deployment

## Disclaimer

RouteShield is a developer assessment prototype and decision-support application. It is not a certified navigation or road safety system. Weather forecasts are subject to uncertainty.