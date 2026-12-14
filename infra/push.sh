#!/usr/bin/env bash
# Собирает образы backend и frontend и пушит их в Docker Hub (vrenysss/kiki-*).
# Запускать можно из корня репозитория или из infra/: путь определяется сам.
#
# Каждая сборка получает две метки: "latest" и метку с датой и временем (UTC).
# Вторая уникальна для каждой сборки, поэтому Redeploy на TrueNAS гарантированно
# тянет именно эту сборку, а не залипший в кеше "latest". Метка прописывается прямо
# в docker-compose.truenas-yaml.yml, так что файл готов к вставке сразу после push.
#
# Использование:
#   ./infra/push.sh            # только метка даты и времени
#   ./infra/push.sh v1.2.0     # плюс своя метка (например, версия)

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
COMPOSE_FILE="$SCRIPT_DIR/docker-compose.truenas-yaml.yml"
NAMESPACE="${DOCKER_NAMESPACE:-vrenysss}"
EXTRA_TAG="${1:-}"
TIMESTAMP_TAG="$(date -u +%Y%m%d-%H%M%S)"

for svc in backend frontend; do
  image="$NAMESPACE/kiki-$svc"
  echo "==> Сборка $svc"
  docker build -t "$image:latest" "$ROOT_DIR/$svc"
  docker tag "$image:latest" "$image:$TIMESTAMP_TAG"
  [ -n "$EXTRA_TAG" ] && docker tag "$image:latest" "$image:$EXTRA_TAG"
done

for svc in backend frontend; do
  image="$NAMESPACE/kiki-$svc"
  echo "==> Push $svc"
  docker push "$image:latest"
  docker push "$image:$TIMESTAMP_TAG"
  [ -n "$EXTRA_TAG" ] && docker push "$image:$EXTRA_TAG"
done

echo "$TIMESTAMP_TAG" > "$SCRIPT_DIR/.last_image_tag"

# Шаблон (в git) и боевой файл с настоящими ключами (в .gitignore): метка обновляется в обоих.
for f in "$COMPOSE_FILE" "$SCRIPT_DIR/docker-compose.truenas.local.yml"; do
  if [ -f "$f" ]; then
    sed -i -E "s#($NAMESPACE/kiki-(backend|frontend):)[A-Za-z0-9_.-]+#\1$TIMESTAMP_TAG#g" "$f"
    echo "==> В $(basename "$f") подставлена метка $TIMESTAMP_TAG"
  fi
done

echo "Готово. Скопируйте infra/docker-compose.truenas.local.yml (боевой, не в git) в форму TrueNAS и нажмите Redeploy."
