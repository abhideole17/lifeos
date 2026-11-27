#!/bin/sh
set -eu

case "${PORT:-}" in ''|*[!0-9]*) echo 'PORT must be numeric.' >&2; exit 1;; esac
if [ "$PORT" -lt 1024 ] || [ "$PORT" -gt 65535 ] || [ "$PORT" -eq 8081 ]; then
  echo 'PORT must be 1024..65535 and different from the internal API port 8081.' >&2
  exit 1
fi
: "${DATABASE_URL:?Set the JDBC database URL without embedded credentials.}"
: "${DATABASE_USERNAME:?Set the database role.}"
: "${DATABASE_PASSWORD:?Set the database password as a secret.}"
if [ -n "${SPRING_FLYWAY_URL:-}" ]; then
  export SPRING_FLYWAY_USER="${SPRING_FLYWAY_USER:-$DATABASE_USERNAME}"
  export SPRING_FLYWAY_PASSWORD="${SPRING_FLYWAY_PASSWORD:-$DATABASE_PASSWORD}"
fi
export FRONTEND_URL="${FRONTEND_URL:-${RENDER_EXTERNAL_URL:-}}"
: "${FRONTEND_URL:?Set FRONTEND_URL or deploy on Render with RENDER_EXTERNAL_URL.}"

mkdir -p /tmp/lifeos-nginx/client /tmp/lifeos-nginx/proxy /tmp/lifeos-nginx/fastcgi
envsubst '${PORT}' < /app/nginx.conf.template > /tmp/lifeos-nginx/nginx.conf
nginx -t -c /tmp/lifeos-nginx/nginx.conf

java -jar /app/app.jar --server.port=8081 --server.address=127.0.0.1 &
api_pid=$!
nginx -c /tmp/lifeos-nginx/nginx.conf -g 'daemon off;' &
web_pid=$!

shutdown() {
  trap - TERM INT
  kill -QUIT "$web_pid" 2>/dev/null || true
  kill -TERM "$api_pid" 2>/dev/null || true
  wait "$api_pid" 2>/dev/null || true
  wait "$web_pid" 2>/dev/null || true
}
trap 'shutdown; exit 0' TERM INT
# Monitor both children, including early startup failures, then stop the sibling.
set +e
while kill -0 "$api_pid" 2>/dev/null && kill -0 "$web_pid" 2>/dev/null; do
  sleep 1 &
  wait $!
done
if kill -0 "$api_pid" 2>/dev/null; then
  wait "$web_pid"
else
  wait "$api_pid"
fi
result=$?
shutdown
if [ "$result" -eq 0 ]; then result=1; fi
exit "$result"
