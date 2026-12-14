# Render and Vercel deployment guide

[RouteShield](../README.md) runs on Render and Vercel. These instructions reproduce the hosted architecture for a controlled assessment demo. Use your own service names, origins and secrets. Keep real environment files out of version control.

## Render web service

1. Choose the reviewed repository revision, root `backend`, Python runtime and a single instance. Reserve the actual frontend hostname for CORS. The service can be configured before enabling public traffic.
2. Set `PYTHON_VERSION=3.14.10` to match backend/.python-version. [Render supplies RENDER=true](https://render.com/docs/environment-variables) during build and runtime. This activates production validation and skips local dotenv loading. Use the [Python version setting](https://render.com/docs/python-version) explicitly in the monorepo.
3. Configure the variables below before building. Set the health check to `/api/v1/health/`. Include the hostname used by [Render health checks](https://render.com/docs/health-checks) in the allowlist.
4. Use this build command.

```sh
python -m pip install -r requirements.txt && python manage.py collectstatic --noinput && python manage.py check --deploy
```

5. Use this start command.

```sh
gunicorn config.wsgi:application --bind 0.0.0.0:$PORT --workers 1 --worker-class gthread --threads 3 --timeout 180 --graceful-timeout 30
```

Gunicorn monitors worker silence. Its threaded timeout is not a hard per-request deadline. The API bounds provider timeouts and permits one heavy trip or corridor operation per process. Reserve capacity for search and health probes. Verify end-to-end request deadlines and memory on the chosen instance.

| Render setting | Value or purpose |
| --- | --- |
| DJANGO_SECRET_KEY | Unique random secret, e.g. generated privately with Python secrets.token_urlsafe(64) |
| DJANGO_DEBUG | False |
| DJANGO_ALLOWED_HOSTS | Exact lowercase API hostnames separated by commas, without scheme, path or port |
| CORS_ALLOWED_ORIGINS | Exact HTTPS frontend origins separated by commas, without trailing slashes. Add preview origins individually only if required |
| HERE_API_KEY | Backend credential with routing, autosuggest and geocoding permissions |
| DJANGO_HSTS_SECONDS | Start at 0. After verifying HTTPS and redirects, try 300 then increase deliberately |
| REDIS_URL | Optional private Redis-compatible connection URL. Use rediss for TLS. Require shared storage before scaling |
| WEATHER_API_KEY | Only for a provider plan requiring it. Configure the corresponding WEATHER_API_URL |

Keep the defaults in backend/.env.example unless the provider plan requires changes. The HERE endpoints are HERE_ROUTING_URL, HERE_GEOCODING_URL and HERE_AUTOSUGGEST_URL. HERE_SEARCH_CENTER and HERE_COUNTRY_CODE scope searches. HERE uses a 30-second timeout. WEATHER_FORECAST_DAYS defaults to 7, WEATHER_REQUEST_TIMEOUT to 20 seconds, WEATHER_BATCH_SIZE to 25 and WEATHER_MAX_WORKERS to 3. CACHE_TIMEOUT_SECONDS and WEATHER_CACHE_TIMEOUT default to 900 seconds.

Only run behind a trusted HTTPS terminator that strips untrusted forwarded scheme headers and supplies X-Forwarded-Proto. Verify HTTP redirects once and HTTPS returns 200 without a loop. Session and CSRF cookies are secure. The anonymous JSON API needs no additional trusted CSRF origins. Review Django W004 before enabling HSTS. Leave subdomains and preload off until domain ownership and long-term HTTPS coverage justify them (W005 and W021).

Production exposes the stateless API and WhiteNoise static assets. Health does not test external providers. Routing has no persistent models, admin is local only, and the deployed workflow needs no database migration. Never use ephemeral SQLite for durable accounts. If database features are introduced, configure durable storage and run migrations in a single release step before workers start.

## Provider protection

Render limits each direct peer per minute to 30 combined searches/geocodes, four route generation/analysis calls and ten corridor requests. Several users may share a proxy peer. Forwarded client addresses are not trusted. The server returns 429 with Retry-After for local limits and busy heavy work. Provider attempts are capped across callers at 60 HERE requests per minute and 800 per UTC day, and 500 uncached weather locations per minute and 5000 per UTC day. Weather reserves all misses before dispatch. These conservative fixed windows can burst at boundaries. A rejected reservation may consume remaining window capacity.

Without REDIS_URL, restarts clear counters and caches. Use an isolated, private, authenticated cache for shared operation with sufficient capacity and eviction monitoring. Never share writable cache access with untrusted applications. The default data cache and limit counters use separate namespaces. Redis failures return a service error on protected requests. Tests clear caches, so never point tests at a live instance.

Confirm HERE allowances and Open-Meteo usage terms, licensing and actual billable units before launch. Batched requests can consume multiple units. Adjust ceilings for the approved plan. CORS does not stop direct clients. Apply ingress body limits, shared edge rate controls, monitoring and provider-side quotas or restricted access before opening traffic widely.

## Vercel

1. Import the reviewed revision as Vite with root `frontend`, Node 22.x, install `npm ci`, build `npm run build`, output `dist`.
2. Set VITE_API_BASE_URL to `https://<actual-api-host>/api/v1`. Resource paths already include their leading slash. VITE_MAP_STYLE_URL is optional. Only public values belong in Vite settings. Keep Vercel system environment variables enabled for the hosted build check.
3. Confirm the final HTTPS frontend origin in Django. Rebuild after Vite variable changes. Verify preflight and health, then one short live trip, worker and attribution, all 49 forecast frames and cache reuse. Confirm an unlisted origin receives no allow-origin header.
