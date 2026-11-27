#!/bin/sh
set -eu
if [ "${#DATABASE_PASSWORD}" -lt 24 ] || [ "${#POSTGRES_PASSWORD}" -lt 24 ]; then
  echo 'Both database passwords must contain at least 24 characters.' >&2
  exit 1
fi
if [ "$DATABASE_USERNAME" = "$POSTGRES_USER" ] || [ "$DATABASE_PASSWORD" = "$POSTGRES_PASSWORD" ]; then
  echo 'Use separate application and administrator credentials.' >&2
  exit 1
fi
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  --set=app_user="$DATABASE_USERNAME" --set=app_password="$DATABASE_PASSWORD" --set=db_name="$POSTGRES_DB" <<'SQL'
SELECT format('CREATE ROLE %I LOGIN PASSWORD %L NOSUPERUSER NOCREATEDB NOCREATEROLE', :'app_user', :'app_password') \gexec
SELECT format('GRANT CONNECT, TEMPORARY ON DATABASE %I TO %I', :'db_name', :'app_user') \gexec
SELECT format('GRANT USAGE, CREATE ON SCHEMA public TO %I', :'app_user') \gexec
CREATE EXTENSION IF NOT EXISTS btree_gist;
SQL
