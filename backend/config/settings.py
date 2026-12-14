import os
from pathlib import Path

from django.core.exceptions import ImproperlyConfigured
from dotenv import load_dotenv

from .production import production_cache, validate_production

BASE_DIR = Path(__file__).resolve().parent.parent
# Render provides this flag in both the build and runtime environments.
ON_RENDER = os.getenv("RENDER") == "true"
if not ON_RENDER:
    load_dotenv(BASE_DIR / ".env")

SECRET_KEY = os.environ.get("DJANGO_SECRET_KEY", "")
if not SECRET_KEY.strip():
    raise ImproperlyConfigured("DJANGO_SECRET_KEY is required.")

DEBUG = os.getenv("DJANGO_DEBUG", "False").lower() == "true"

ALLOWED_HOSTS = [
    host.strip()
    for host in os.getenv(
        "DJANGO_ALLOWED_HOSTS", "" if ON_RENDER else "localhost,127.0.0.1"
    ).split(",")
    if host.strip()
]

# Application definition

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    # Third-party apps
    "rest_framework",
    "corsheaders",
    # Local apps
    "routing",
]

MIDDLEWARE = [
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"


# Database
# https://docs.djangoproject.com/en/6.1/ref/settings/#databases

DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.sqlite3",
        "NAME": BASE_DIR / "db.sqlite3",
    }
}


# Password validation
# https://docs.djangoproject.com/en/6.1/ref/settings/#auth-password-validators

AUTH_PASSWORD_VALIDATORS = [
    {
        "NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator",
    },
    {
        "NAME": "django.contrib.auth.password_validation.MinimumLengthValidator",
    },
    {
        "NAME": "django.contrib.auth.password_validation.CommonPasswordValidator",
    },
    {
        "NAME": "django.contrib.auth.password_validation.NumericPasswordValidator",
    },
]


# Internationalization
# https://docs.djangoproject.com/en/6.1/topics/i18n/

LANGUAGE_CODE = "en-us"

TIME_ZONE = "UTC"

USE_I18N = True

USE_TZ = True


# Static files (CSS, JavaScript, Images)
# https://docs.djangoproject.com/en/6.1/howto/static-files/

STATIC_URL = "/static/"

STATIC_ROOT = BASE_DIR / "staticfiles"

# Email
# https://docs.djangoproject.com/en/6.1/topics/email/#topic-email-configuration

MAILERS = {
    "default": {
        "BACKEND": "django.core.mail.backends.console.EmailBackend",
    },
}

REST_FRAMEWORK = {
    "DEFAULT_RENDERER_CLASSES": [
        "rest_framework.renderers.JSONRenderer",
    ],
    "DEFAULT_PERMISSION_CLASSES": [
        "rest_framework.permissions.AllowAny",
    ],
    "DEFAULT_AUTHENTICATION_CLASSES": [],
}

if DEBUG:
    REST_FRAMEWORK["DEFAULT_RENDERER_CLASSES"].append(
        "rest_framework.renderers.BrowsableAPIRenderer"
    )

HERE_API_KEY = os.getenv("HERE_API_KEY", "")

HERE_ROUTING_URL = os.getenv("HERE_ROUTING_URL", "https://router.hereapi.com/v8/routes")

HERE_GEOCODING_URL = os.getenv(
    "HERE_GEOCODING_URL", "https://geocode.search.hereapi.com/v1/geocode"
)

HERE_AUTOSUGGEST_URL = os.getenv(
    "HERE_AUTOSUGGEST_URL", "https://autosuggest.search.hereapi.com/v1/autosuggest"
)

WEATHER_API_URL = os.getenv("WEATHER_API_URL", "https://api.open-meteo.com/v1/forecast")

CACHES = {
    "default": {
        "BACKEND": ("django.core.cache.backends.locmem.LocMemCache"),
        "LOCATION": "route-shield-cache",
        "TIMEOUT": int(os.getenv("CACHE_TIMEOUT_SECONDS", "900")),
        "OPTIONS": {
            "MAX_ENTRIES": 1000,
        },
    }
}

HERE_SEARCH_CENTER = os.getenv("HERE_SEARCH_CENTER", "39.8283,-98.5795")

HERE_COUNTRY_CODE = os.getenv("HERE_COUNTRY_CODE", "USA")

HERE_REQUEST_TIMEOUT = 30

HERE_MAX_ALTERNATIVES = 2

DEFAULT_LOCAL_ORIGINS = "http://localhost:5173,http://localhost:4173" if DEBUG else ""
CORS_ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.getenv("CORS_ALLOWED_ORIGINS", DEFAULT_LOCAL_ORIGINS).split(",")
    if origin.strip()
]

CORS_URLS_REGEX = r"^/api/.*$"

WEATHER_API_KEY = os.getenv("WEATHER_API_KEY", "")

WEATHER_FORECAST_DAYS = int(os.getenv("WEATHER_FORECAST_DAYS", "7"))

WEATHER_REQUEST_TIMEOUT = int(os.getenv("WEATHER_REQUEST_TIMEOUT", "20"))

WEATHER_BATCH_SIZE = int(os.getenv("WEATHER_BATCH_SIZE", "25"))

WEATHER_MAX_WORKERS = int(os.getenv("WEATHER_MAX_WORKERS", "3"))

WEATHER_CACHE_TIMEOUT = int(os.getenv("WEATHER_CACHE_TIMEOUT", "900"))

if ON_RENDER:
    validate_production(
        SECRET_KEY, DEBUG, ALLOWED_HOSTS, CORS_ALLOWED_ORIGINS, HERE_API_KEY
    )
    for url in (
        HERE_ROUTING_URL,
        HERE_GEOCODING_URL,
        HERE_AUTOSUGGEST_URL,
        WEATHER_API_URL,
    ):
        if not url.startswith("https://"):
            raise ImproperlyConfigured("Provider endpoints must use HTTPS.")
    if not (
        1 <= WEATHER_MAX_WORKERS <= 3
        and 1 <= WEATHER_BATCH_SIZE <= 25
        and 1 <= WEATHER_REQUEST_TIMEOUT <= 20
        and WEATHER_CACHE_TIMEOUT > 0
    ):
        raise ImproperlyConfigured("Invalid weather provider limits.")
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
    SECURE_SSL_REDIRECT = True
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True
    SECURE_HSTS_SECONDS = int(os.getenv("DJANGO_HSTS_SECONDS", "0"))
    if not 0 <= SECURE_HSTS_SECONDS <= 31536000:
        raise ImproperlyConfigured("Invalid HSTS duration.")
    # Validate scheme and host before answering even CORS preflights.
    MIDDLEWARE.remove("corsheaders.middleware.CorsMiddleware")
    MIDDLEWARE.remove("django.middleware.common.CommonMiddleware")
    MIDDLEWARE.insert(1, "django.middleware.common.CommonMiddleware")
    MIDDLEWARE.insert(2, "corsheaders.middleware.CorsMiddleware")
    MIDDLEWARE.insert(3, "whitenoise.middleware.WhiteNoiseMiddleware")
    CACHES = production_cache(os.getenv("REDIS_URL"), CACHES["default"])
    # Provider credentials travel in query parameters. Do not log HTTP URLs.
    LOGGING = {
        "version": 1,
        "disable_existing_loggers": False,
        "loggers": {name: {"level": "WARNING"} for name in ("httpx", "httpcore")},
    }
