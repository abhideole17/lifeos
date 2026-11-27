#!/bin/sh
set -eu
umask 077
cd "$(dirname "$0")/.."
backup_dir=${1:-./backups}
mkdir -p "$backup_dir"
file="$backup_dir/lifeos-$(date -u +%Y%m%dT%H%M%SZ)-$$.dump"
docker compose exec -T db sh -c 'PGPASSWORD="$POSTGRES_PASSWORD" pg_dump -h 127.0.0.1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom --no-owner --no-acl' > "$file.partial"
test -s "$file.partial"
mv "$file.partial" "$file"
printf 'Backup saved: %s\n' "$file"
