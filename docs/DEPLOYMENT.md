# Deployment and recovery

## Requirements

Linux VPS (Ubuntu/Debian are straightforward), 2 vCPU, 2 GB RAM minimum / 4 GB recommended, 10 GB free disk plus database/backups, Docker Engine and Compose v2+, a domain and trusted TLS. Budget database connection limits for `replica_count × DATABASE_POOL_SIZE`, migrations and administration. Keep time synchronized with NTP.

Install Docker using the official distribution instructions at [docs.docker.com/engine/install](https://docs.docker.com/engine/install/). Verify `docker version` and `docker compose version`. The user running Docker has host-equivalent privilege; restrict that access. Use the official Caddy packages for a host TLS proxy or an equivalent trusted certificate provider.

## Configure and start

1. Clone/copy the repository to a dedicated path such as `/opt/lifeos`.
2. `cp .env.example .env && chmod 600 .env`.
3. Generate **two different** secrets with `openssl rand -hex 32`. Fill the administrator and application database passwords. Both must be at least 24 characters. Leave real secrets out of Git and shell history.
4. Set `FRONTEND_URL=https://your-hostname`, `BACKEND_URL=https://your-hostname`, `ACTIVE_PROFILE=production`, `SECURE_COOKIE=true`, and the desired `SESSION_DAYS`. Set `DATABASE_URL` only if using a separate private PostgreSQL service. No JWT signing key is required; authentication uses opaque random session tokens stored as hashes.
5. Run `docker compose config --quiet`, then `docker compose up --build -d --wait --wait-timeout 240`.
6. Inspect `docker compose ps` and `docker compose logs --tail=100 api`. Flyway must finish and Hibernate must validate the schema. The API readiness probe depends on database availability.

Only `127.0.0.1:8088` is published. PostgreSQL and API remain inside Docker networks. The database uses the named `lifeos_postgres_data` volume, mounted at PostgreSQL 18's `/var/lib/postgresql`. Role initialization runs only on a fresh volume. Changing a password in `.env` alone does **not** rotate an existing PostgreSQL role.

For a local HTTP trial only, set `FRONTEND_URL=http://localhost:8088` and `SECURE_COOKIE=false`. Secure cookies must be restored before HTTPS production operation. The development override is not the production configuration.

## DNS and HTTPS

Create an A record (and AAAA if supported) pointing your hostname to the server. Open ports 80 and 443 to the TLS proxy. Keep 5432, 8080 and 8088 blocked externally. Replace the hostname in `infra/Caddyfile`, install it as the Caddy configuration and reload Caddy. The example obtains trusted certificates automatically and proxies to loopback port 8088. Confirm certificate renewal is enabled.

Open the HTTPS hostname, register an account and create an account/transaction/timer. Check DevTools for the HttpOnly/Secure/SameSite session cookie and a matching XSRF header on mutations. The generated API specification is at `/api/openapi`; Swagger UI starts at `/api/docs` after sign-in. A public API port is unnecessary.

The API doesn't trust forwarded headers. Nginx is the only public application ingress and applies security headers. The backend auth limiter sees its connection peer; add a trusted client-IP-aware ingress limit if you need many users signing in simultaneously.

## Verify the deployment

Use an isolated deployment for the provided destructive test workflows:

```sh
BASE_URL=https://your-test-hostname node scripts/smoke.mjs
cd frontend
npm ci
npx playwright install --with-deps chromium
BASE_URL=https://your-test-hostname BROWSER_CHANNEL=chromium npm run e2e
```

These create disposable users and delete their own records. The backend integration suite targets a separate empty database and truncates it. Never run that suite against production. CI builds images, starts the private network/database stack and runs both smoke and browser tests, but those CI results must be observed on your repository before being treated as deployment evidence.

## Backups

Run `sh scripts/backup.sh /secure/backups/lifeos` daily through an operating-system scheduler. It performs a custom-format consistent `pg_dump`, writes a temporary partial file, verifies it is nonempty and atomically renames it. It uses the administrator credential inside the container without printing it. Keep backup directory permissions restricted. Exit failures must alert an operator; do not assume the existence of yesterday's backup means today's job worked.

Suggested policy: 7 daily + 4 weekly + 6 monthly backups, encrypted off-server copies, a documented recovery owner, RPO of 24 hours and a measured RTO from restore drills. This is guidance, not an installed scheduler or managed backup service. For a lower RPO, use managed PostgreSQL PITR/WAL archiving. Monitor free disk. Backups contain personal data, so deletion and retention policies apply.

## Restore drill (new database)

Preserve the original database. Restore into a new empty database first; do not run `pg_restore --clean` against live data.

```sh
# Stop API/web writers for an actual recovery; omit for an isolated drill database.
docker compose stop api web
docker compose exec db createdb -U lifeos_admin -O lifeos lifeos_restore
cat /secure/backups/lifeos/CHOSEN.dump | docker compose exec -T db \
  pg_restore -U lifeos_admin -d lifeos_restore --no-owner --no-acl --no-comments --role=lifeos --exit-on-error
```

If you changed `DATABASE_USERNAME`, use that role instead of `lifeos`. Ensure `btree_gist` exists in the new database before restoring (administrator: `CREATE EXTENSION IF NOT EXISTS btree_gist`). Inspect restored ownership, row counts and Flyway history. Revoke restored auth_sessions before making a recovered database public so recovery forces fresh sign-ins. Point `DATABASE_URL` to `jdbc:postgresql://db:5432/lifeos_restore` in `.env`, restart with `docker compose up -d --wait`, and verify sign-in, account balances, timers and reports. Do not delete the old database until the restored application is accepted and separately backed up.

## Updates and migrations

1. Read release/migration notes. Take and verify a backup.
2. Build/test the new version on an isolated database restored from a recent backup.
3. Pull the desired source commit and run `docker compose build`.
4. `docker compose up -d --wait --wait-timeout 240` applies forward-only Flyway migrations during API startup.
5. Check health and run a controlled verification. Retain the previous images and backup.

This is a single-host Compose deployment, so updates can briefly interrupt service. A load balancer and multiple stateless API instances can reduce downtime, but database changes must remain backward compatible. Do not roll an old application over an incompatible new schema. Restore a verified backup into a separate database if a migration rollback is needed. Never edit an already-applied Flyway file.

## Logs, metrics and troubleshooting

```sh
docker compose logs --tail=100 api
docker compose logs --tail=100 web
docker compose ps
docker compose exec api wget -q -O - http://127.0.0.1:8080/actuator/health/readiness
docker compose exec db pg_isready -U lifeos_admin -d lifeos
```

- Database unhealthy: check initializer errors, strong/different passwords, disk space and volume permissions. A failed first initialization may require repairing a newly-created empty database. Never discard a volume containing user data.
- Flyway checksum error: restore the applied migration file and create a new migration. Do not run repair to conceal an unexplained schema difference.
- 401 after login on HTTP: a Secure cookie is expected to require HTTPS. Use the explicit local dev configuration for HTTP.
- 403 on mutations: refresh to get `/api/auth/csrf`, verify same-origin routing and matching cookie/header. Check `FRONTEND_URL` exactly, including scheme and port.
- 409 on activity: another timer or an overlapping interval already exists. Stop the timer or correct the interval explicitly; data is not discarded.
- 409 on an account: referenced accounts cannot be deleted; currencies cannot change once transactions exist.
- Slow reports: narrow the period, inspect PostgreSQL query plans and connection saturation, then add measured indexes. Avoid arbitrary caches around balances/timers.
- API unavailable: health should fail; inspect safe correlation references and database connectivity. Client errors remain visible and user actions can be retried. Retain request keys when retrying transactions.

Keep structured logs behind access controls with finite retention. Do not enable request-body, SQL-parameter, cookie or authentication debug logging in production. Configure host monitoring for container restarts, readiness failures, pool saturation, backup failures, certificate renewal and disk pressure.

## Validation boundary

Both Docker images, healthy Compose startup, smoke/restart persistence and browser acceptance have been verified locally. See `PROJECT_STATUS.md` and `docs/VALIDATION.md` for the observed results and cache-warmed build conditions. Repeat acceptance on the target host, including its real domain, trusted HTTPS, backup schedule and resource sizing; no public deployment has been performed.

## Optional manual deployment workflow

After initial VPS/DNS/TLS provisioning, create the GitHub production environment and configure its DEPLOY_HOST, DEPLOY_USER, DEPLOY_SSH_KEY and DEPLOY_KNOWN_HOSTS secrets. Verify the SSH host fingerprint independently; the workflow uses strict host verification. The remote checkout must be clean at /opt/lifeos, have repository access, an existing .env and a writable /var/backups/lifeos. The deployment user needs Docker access.

The Deploy LIFEOS workflow is manual. It requires a successful Verify LIFEOS run for the exact source commit, takes a backup, checks out that commit, rebuilds and waits for healthy services. It has no configured credentials in this deliverable and has not contacted a server. There is no automatic database rollback; follow the recovery guide for an incompatible migration.
