#!/bin/bash
# Updates an already-provisioned VPS. Initial database/DNS/TLS setup is deliberately separate.
set -euo pipefail
commit=${1:?Pass the verified full source commit SHA}
[[ "$commit" =~ ^[0-9a-f]{40}$ ]] || { echo 'Expected a full commit SHA' >&2; exit 1; }
cd /opt/lifeos
test -z "$(git status --porcelain)" || { echo 'Deployment checkout has uncommitted changes' >&2; exit 1; }
git fetch --prune origin
git cat-file -e "$commit^{commit}"
sh scripts/backup.sh /var/backups/lifeos
git checkout --detach "$commit"
docker compose config --quiet
docker compose build --pull
docker compose up -d --wait --wait-timeout 240
curl --fail --silent --show-error --max-time 10 http://127.0.0.1:8088/healthz
printf '\nDeployed verified commit %s\n' "$commit"
