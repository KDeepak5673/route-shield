# RouteShield dashboard

The React and TypeScript client presents truck routes, ETA-based weather and risk assessments from Django. Keep HERE credentials and provider calls on the server. Only public settings belong in Vite variables. Configure `VITE_API_BASE_URL` to include the API version prefix. `VITE_MAP_STYLE_URL` overrides the OpenFreeMap fallback.

## Running and verifying

Run these commands from `frontend` with dependencies installed and Django running.

```sh
npm run dev
npm run lint
npm test
npm run build
npm run preview
```

The build runs TypeScript before Vite. Preview serves the compiled assets locally. Use an origin authorized by the backend for API integration. From `backend` with its virtual environment activated, run `python manage.py runserver` for development and the following checks separately.

```sh
python manage.py check
pytest -q
ruff check .
```

## Architecture and recovery

- `Dashboard` connects the responsive shell, planning panel and map. `useTripPlanner` owns the draft, selected locations, UTC conversion and validation. Editing a location invalidates its coordinates.
- `useTripAnalysis` keeps the last success with its immutable submitted request. Pending and failed submissions leave it visible. Django supplies weather, hazard classifications, geometry, ranking, eligibility and explanations. The client preserves zero values, missing data and known hazards in incomplete assessments.
- `useRouteSelection` owns the inspected route and route-scoped checkpoint. Inspecting an alternative leaves the recommendation intact. Fresh successes reconcile selection even when IDs recur. The checkpoint table opens inspection directly, including when circles are hidden. Closing the inspector returns to the preview.
- Search and analysis use TanStack Query with explicit failure states. The UI identifies validation fields without echoing provider payloads. Retry uses the failed snapshot. Analyze current draft validates the edited form. Rate limits pause requests, honoring readable Retry-After headers. There is no automatic trip retry. Separate render boundaries let a user reopen the map or dashboard while retaining parent state. Map status handles style, tile and WebGL problems separately.
- Native dialogs handle the planning drawer, comparison, checkpoint table and narrow inspector. Keyboard controls include editable comboboxes, interval radios, route actions, inspector tabs and layer toggles. Risk labels accompany color. The desktop inspector docks when space permits.
- `MapWorkspace` owns layer visibility. `MapView` keeps one MapLibre instance across normal layout changes. ResizeObserver resizes the canvas. Geographic source data follows analyzed routes while filters and paint update selection. Only new analyses, fit actions, user navigation and revealing offscreen checkpoints intentionally change the camera.

## Corridor weather and playback

Analyze a trip and choose **Forecast** in the map toolbar. The panel lives inside the fullscreen workspace. Its controls scroll independently on short screens. **Reset layer visibility** hides the forecast and restores the original risk layers. Hiding pauses playback and retains the loaded forecast and hour.

- `ForecastProvider` scopes the forecast to the last successful trip. The first enable posts only the descriptor's IDs and coordinates to `POST /api/v1/weather/corridor/`. See the [backend contract](../README.md#corridor-forecast-api) for limits. The query key includes the analysis revision, analysis timestamp and ordered points. Every sample, UTC frame, unit, coverage count and percentage is validated before display.
- TanStack Query retains one dataset for the active analysis. Refresh explicitly requests a new dataset. There is no automatic retry, focus or reconnect refetch. A failed refresh leaves valid data visible with the original time and a warning. Rate limits pause refresh. Pending, failed or edited trip drafts keep the previous analyzed corridor. New successful trips cancel obsolete work, stop playback and start with the overlay off.
- Use Wind, Rain or Snow and the native range control to inspect 49 common UTC hours locally. Hour zero is the backend forecast reference, not an observation. Sustained 10 m wind is in mph. Liquid rain including showers and snowfall depth are in inches accumulated over the preceding hour. Checkpoint forecasts use the truck ETA independently. The timeline never changes trip risk, route ranking or eligibility.
- **Sample values** lists forecast readings by latitude and longitude for the selected hour. Coverage counts all reporting points, including measured zeroes. Missing readings show as unavailable. Neither missing nor zero values add heat. A dry frame and an unavailable frame have different messages.
- Play advances one hour every 750 ms, stops at +48 h and restarts at zero on explicit replay. Manual seeking, hiding the page, refreshing or hiding the layer pauses playback. There is no autoplay. The slider exposes the absolute UTC time without broadcasting every playback step through a live region.
- One GeoJSON source (`corridor-forecast`) feeds one MapLibre heatmap (`corridor-heatmap`). The layer waits for `OTHER_ROUTE_LAYER_ID` on style load and sits below that anchor even when alternatives are hidden. Route and checkpoint sources remain independent.
- The blue-to-violet-to-pink key shows relative weighted density. Each positive value contributes its magnitude divided by a fixed scale, capped at one. Scales are 40 mph for wind, 0.5 in/hr for rain and 2 in/hr for snow. These are display settings only. Zoom affects the kernel radius and intensity. Overlapping samples increase density and sparse sampling leaves gaps. The colors cannot provide exact values between samples.


## Verification scope

Headless Chrome exercised one live Denver–Boulder trip, keyboard search, route ranking, comparison, checkpoint navigation, fullscreen and nested dialogs. Seven viewport sizes from 360 × 540 to 1920 × 1080 retained the canvas without page overflow. Instrumented selection, inspection and layout changes called neither route nor checkpoint source's `setData`. Temporary browser interception covered provider failure, throttling and disconnection. Vitest supplies deterministic hazardous and missing-data cases.

The production preview loaded the compiled UI, map style, worker and credits. Local Django allowed `http://localhost:5173` but omitted the CORS allow-origin header for `http://localhost:4173`, blocking preview API reads. The live integration run used the development origin. Verify the deployment origin before release.

The large JavaScript chunk remains for Phase 9. Physical devices, other browser engines, assistive technology and hardware performance require separate testing.
