FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    DJANGO_DEBUG=false

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

# Статика админки Django собирается в образ, раздаёт её whitenoise.
RUN DJANGO_DEBUG=true python manage.py collectstatic --noinput \
    && useradd --system --no-create-home kiki \
    && mkdir -p /app/media \
    && chown -R kiki /app/media && sed -i 's/\r$//' entrypoint.sh && chmod +x entrypoint.sh

# Стартует от root только ради прав на каталог данных, сам сервер работает от kiki (см. entrypoint.sh).
ENTRYPOINT ["/app/entrypoint.sh"]

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
    CMD python -c "import urllib.request;urllib.request.urlopen('http://127.0.0.1:8000/api/auth/csrf')" || exit 1

# Миграции и первый администратор применяются при каждом старте, это безопасно.
CMD ["sh", "-c", "python manage.py migrate --noinput && python manage.py createcachetable && python manage.py ensure_superuser && exec gunicorn config.wsgi:application --bind 0.0.0.0:8000 --workers 3 --threads 4 --timeout 120"]
