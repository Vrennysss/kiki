#!/bin/sh
# Каталог данных на хосте (TrueNAS, bind mount) часто принадлежит root, и тогда пользователь kiki не может в него писать:
# загрузка файлов падает с ошибкой 500. Поэтому стартуем от root, отдаём каталог kiki и дальше работаем уже без прав root.
set -e
if [ "$(id -u)" = "0" ]; then
  mkdir -p /app/media
  find /app/media -not -user kiki -exec chown kiki {} + 2>/dev/null || true
  exec setpriv --reuid=kiki --regid=kiki --clear-groups "$@"
fi
exec "$@"
