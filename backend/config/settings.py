"""Настройки KIKI. Всё, что зависит от окружения, берётся из переменных окружения."""
import os
from pathlib import Path

from django.core.exceptions import ImproperlyConfigured

BASE_DIR = Path(__file__).resolve().parent.parent


def env_bool(name: str, default: bool = False) -> bool:
    return os.environ.get(name, str(default)).strip().lower() in {"1", "true", "yes", "on"}


def env_list(name: str, default: str = "") -> list[str]:
    return [item.strip() for item in os.environ.get(name, default).split(",") if item.strip()]


DEBUG = env_bool("DJANGO_DEBUG", False)

_DEV_KEY = "dev-insecure-key-change-me"
SECRET_KEY = os.environ.get("DJANGO_SECRET_KEY", _DEV_KEY)
if not DEBUG and SECRET_KEY == _DEV_KEY:
    raise ImproperlyConfigured("Задайте DJANGO_SECRET_KEY для работы с DJANGO_DEBUG=false")

ALLOWED_HOSTS = env_list("DJANGO_ALLOWED_HOSTS", "localhost,127.0.0.1,backend")
CSRF_TRUSTED_ORIGINS = env_list("DJANGO_CSRF_TRUSTED_ORIGINS")

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "rest_framework",
    "core",
    "tasks",
    "calendars",
    "reminders",
    "wishlists",
    "vault",
    "notes",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"
WSGI_APPLICATION = "config.wsgi.application"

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

if os.environ.get("POSTGRES_HOST"):
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.postgresql",
            "NAME": os.environ.get("POSTGRES_DB", "kiki"),
            "USER": os.environ.get("POSTGRES_USER", "kiki"),
            "PASSWORD": os.environ.get("POSTGRES_PASSWORD", ""),
            "HOST": os.environ["POSTGRES_HOST"],
            "PORT": os.environ.get("POSTGRES_PORT", "5432"),
            "CONN_MAX_AGE": 60,
        }
    }
else:
    # Для локальной разработки и тестов без Postgres.
    DATABASES = {"default": {"ENGINE": "django.db.backends.sqlite3", "NAME": BASE_DIR / "db.sqlite3"}}

# Кеш общий для всех воркеров gunicorn (нужен троттлингу входа). С Redis на следующих этапах его можно заменить.
CACHES = {
    "default": {"BACKEND": "django.core.cache.backends.db.DatabaseCache", "LOCATION": "kiki_cache"},
}

AUTH_USER_MODEL = "core.User"

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator", "OPTIONS": {"min_length": 8}},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

LANGUAGE_CODE = "ru"
TIME_ZONE = os.environ.get("TZ", "Europe/Moscow")
USE_I18N = True
USE_TZ = True

STATIC_URL = "/static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
MEDIA_ROOT = Path(os.environ.get("MEDIA_ROOT", BASE_DIR / "media"))
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# --- сессии и CSRF: приложение работает на одном домене с фронтендом (nginx проксирует /api) ---
HTTPS = env_bool("DJANGO_HTTPS", not DEBUG)
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
SESSION_COOKIE_NAME = "kiki_sid"
SESSION_COOKIE_AGE = 60 * 60 * 24 * 30
SESSION_COOKIE_HTTPONLY = True
SESSION_COOKIE_SAMESITE = "Lax"
SESSION_COOKIE_SECURE = HTTPS
CSRF_COOKIE_NAME = "kiki_csrf"
CSRF_COOKIE_SAMESITE = "Lax"
CSRF_COOKIE_SECURE = HTTPS
CSRF_COOKIE_HTTPONLY = False  # фронтенд читает токен и кладёт его в заголовок X-CSRFToken
SECURE_CONTENT_TYPE_NOSNIFF = True
SECURE_REFERRER_POLICY = "same-origin"
X_FRAME_OPTIONS = "DENY"
# HSTS отдаётся только за HTTPS (Django видит его по X-Forwarded-Proto). Поддомены и preload не включаем сами:
# это необратимо на месяцы, пусть владелец решит осознанно.
SECURE_HSTS_SECONDS = int(os.environ.get("DJANGO_HSTS_SECONDS", str(60 * 60 * 24 * 180))) if HTTPS else 0
# Встроенная админка Django даёт правку любых записей и пароля любого человека, поэтому в рабочем режиме она выключена:
# учётными записями управляет раздел администратора в самом приложении. Включить: DJANGO_ADMIN_ENABLED=true.
DJANGO_ADMIN_ENABLED = env_bool("DJANGO_ADMIN_ENABLED", DEBUG)

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": [
        "core.auth.BearerTokenAuthentication",
        "rest_framework.authentication.SessionAuthentication",
    ],
    "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.IsAuthenticated"],
    "DEFAULT_RENDERER_CLASSES": ["rest_framework.renderers.JSONRenderer"],
    # Перед Django стоят два прокси (ваш nginx и nginx фронтенда): по ним DRF находит настоящий IP клиента
    # для троттлинга и не даёт обойти лимит поддельным X-Forwarded-For.
    "NUM_PROXIES": int(os.environ.get("NUM_PROXIES", "2")),
    "DEFAULT_THROTTLE_RATES": {
        "login": os.environ.get("THROTTLE_LOGIN", "10/min"),
        "invite": os.environ.get("THROTTLE_INVITE", "30/hour"),
        "push_test": os.environ.get("THROTTLE_PUSH_TEST", "20/hour"),
        "public": os.environ.get("THROTTLE_PUBLIC", "120/min"),
        "public_reserve": os.environ.get("THROTTLE_PUBLIC_RESERVE", "20/hour"),
        "geo": os.environ.get("THROTTLE_GEO", "60/min"),
    },
}

# --- правила приложения ---
INVITE_TTL_DAYS = int(os.environ.get("INVITE_TTL_DAYS", "7"))

# --- напоминания (Web Push) ---
# Ключи VAPID можно задать здесь; если их нет, приложение само создаёт пару и хранит её в базе.
VAPID_PUBLIC_KEY = os.environ.get("VAPID_PUBLIC_KEY", "")
VAPID_PRIVATE_KEY = os.environ.get("VAPID_PRIVATE_KEY", "")
VAPID_SUBJECT = os.environ.get("VAPID_SUBJECT") or "mailto:" + (os.environ.get("ADMIN_EMAIL") or "admin@example.com")
# Сервер шлёт запросы по адресу, который прислал браузер. Чтобы это нельзя было направить внутрь вашей сети,
# принимаются только адреса настоящих push-сервисов браузеров.
PUSH_ALLOWED_HOSTS = env_list(
    "PUSH_ALLOWED_HOSTS",
    "googleapis.com,push.services.mozilla.com,notify.windows.com,push.apple.com",
)
# --- хранилище файлов ---
# Главный ключ шифрования (32 байта в base64url): python manage.py generate_vault_key.
# Каждый файл шифруется своим случайным ключом, а тот хранится в базе, закрытый этим главным. Потеряете главный ключ,
# файлы не открыть никак, поэтому храните его отдельно от базы и каталога media.
VAULT_MASTER_KEY = os.environ.get("VAULT_MASTER_KEY", "")
# Прежние главные ключи: нужны, чтобы читать файлы после смены ключа, пока не выполнена команда vault_rewrap.
VAULT_OLD_KEYS = env_list("VAULT_OLD_KEYS")
if not DEBUG and not VAULT_MASTER_KEY:
    raise ImproperlyConfigured("Задайте VAULT_MASTER_KEY для работы с DJANGO_DEBUG=false (python manage.py generate_vault_key)")
VAULT_MAX_FILE_BYTES = int(os.environ.get("VAULT_MAX_FILE_MB", "100")) * 1024 * 1024
VAULT_USER_QUOTA_BYTES = int(os.environ.get("VAULT_USER_QUOTA_MB", "1024")) * 1024 * 1024
MAX_VAULT_FILES_PER_USER = int(os.environ.get("MAX_VAULT_FILES_PER_USER", "500"))
MAX_ZONES_PER_USER = int(os.environ.get("MAX_ZONES_PER_USER", "20"))
MAX_FILE_GROUPS = int(os.environ.get("MAX_FILE_GROUPS", "30"))
MAX_ZONE_GROUPS = int(os.environ.get("MAX_ZONE_GROUPS", "30"))

# --- вишлисты ---
MAX_WISHLISTS_PER_USER = int(os.environ.get("MAX_WISHLISTS_PER_USER", "30"))
MAX_WISHES_PER_LIST = int(os.environ.get("MAX_WISHES_PER_LIST", "200"))
WISH_IMAGE_MAX_BYTES = int(os.environ.get("WISH_IMAGE_MAX_MB", "5")) * 1024 * 1024
MAX_DEVICES_PER_USER = int(os.environ.get("MAX_DEVICES_PER_USER", "10"))
REMINDER_INTERVAL = int(os.environ.get("REMINDER_INTERVAL", "30"))

# Поиск адресов и карта. Запросы к геокодеру идут через сервер, поэтому адрес и IP человека не уходят третьей стороне.
# Пустой GEOCODER_URL отключает поиск (место тогда вводят текстом). Плитки карты браузер берёт по MAP_TILE_URL.
GEOCODER_URL = os.environ.get("GEOCODER_URL", "https://nominatim.openstreetmap.org")
GEOCODER_CONTACT = os.environ.get("GEOCODER_CONTACT", "")  # почта администратора: этого требуют правила Nominatim
MAP_TILE_URL = os.environ.get("MAP_TILE_URL", "https://tile.openstreetmap.org/{z}/{x}/{y}.png")
MAX_NOTES_PER_USER = int(os.environ.get("MAX_NOTES_PER_USER", "500"))
NOTE_TRASH_DAYS = int(os.environ.get("NOTE_TRASH_DAYS", "30"))
# Картинки в заметках: исходник не больше NOTE_IMAGE_MAX_MB, после загрузки сжимается до NOTE_IMAGE_SIDE пикселей по большой стороне.
NOTE_IMAGE_MAX_BYTES = int(os.environ.get("NOTE_IMAGE_MAX_MB", "15")) * 1024 * 1024
NOTE_IMAGE_SIDE = int(os.environ.get("NOTE_IMAGE_SIDE", "2400"))
MAX_NOTE_IMAGES = int(os.environ.get("MAX_NOTE_IMAGES", "30"))
MAX_EVENT_ATTACHMENTS = int(os.environ.get("MAX_EVENT_ATTACHMENTS", "10"))

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "handlers": {"console": {"class": "logging.StreamHandler"}},
    "root": {"handlers": ["console"], "level": os.environ.get("LOG_LEVEL", "INFO")},
}
