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

## Phase 8 design boundary

Keep a separately cached corridor dataset and a common forecast timestamp independent of each checkpoint's ETA. The future `forecastPanel` slot can host 0–48 hour selection, availability, loading, errors and later playback. Drive wind, rain and snow visibility independently. Reuse spatial data and update only changing measurements or presentation. Cancel obsolete work and stop playback on unmount. Changing forecast time must leave analysis, recommendation and inspector values intact.

Insert the forecast layer above the base style with `beforeId={OTHER_ROUTE_LAYER_ID}`. Keep that alternative layer mounted when hidden. Selected outline and risk lines, checkpoint circles, endpoint markers and popups remain above the forecast. On style reload restore sources and layers once, wait for the anchor, then restore ordering, timestamp and visibility. Clean up listeners. Forecast transport and data contracts remain open.

## Verification scope

Headless Chrome exercised one live Denver–Boulder trip, keyboard search, route ranking, comparison, checkpoint navigation, fullscreen and nested dialogs. Seven viewport sizes from 360 × 540 to 1920 × 1080 retained the canvas without page overflow. Instrumented selection, inspection and layout changes called neither route nor checkpoint source's `setData`. Temporary browser interception covered provider failure, throttling and disconnection. Vitest supplies deterministic hazardous and missing-data cases.

The production preview loaded the compiled UI, map style, worker and credits. Local Django allowed `http://localhost:5173` but omitted the CORS allow-origin header for `http://localhost:4173`, blocking preview API reads. The live integration run used the development origin. Verify the deployment origin before release.

The large JavaScript chunk remains for Phase 9. Physical devices, other browser engines, assistive technology and hardware performance require separate testing.
