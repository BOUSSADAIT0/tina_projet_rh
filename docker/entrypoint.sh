#!/bin/sh
set -e

wait_for() {
  host="$1"
  port="$2"
  name="$3"
  echo "Waiting for $name at $host:$port..."
  while ! nc -z "$host" "$port" 2>/dev/null; do
    sleep 2
  done
  echo "$name is up."
}

if [ -n "$OLTP_HOST" ]; then
  wait_for "$OLTP_HOST" "${OLTP_PORT:-5432}" "PostgreSQL"
fi

if [ "$STORAGE_BACKEND" = "minio" ] && [ -n "$MINIO_ENDPOINT" ]; then
  wait_for "$MINIO_ENDPOINT" "${MINIO_PORT:-9000}" "MinIO"
fi

exec "$@"
