FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:1.27-alpine
# Официальный образ nginx сам прогоняет envsubst по *.template из /etc/nginx/templates/
# и подставляет только заданные переменные окружения (свои $host и $scheme не трогает).
# По умолчанию бэкенд виден по имени сервиса docker compose. Если приложения запущены
# отдельными контейнерами (например, TrueNAS), переопределите BACKEND_HOST и BACKEND_PORT.
COPY default.conf.template /etc/nginx/templates/default.conf.template
ENV BACKEND_HOST=backend \
    BACKEND_PORT=8000
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
