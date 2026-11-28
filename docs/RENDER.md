# Free Render and Neon deployment

LIFEOS keeps its Angular, Spring Boot/Java 21 and PostgreSQL implementation. One non-root container serves Angular through Nginx and runs the API on loopback port 8081. Render exposes only Nginx's `PORT` (10000 by default). UI, API, cookies and Swagger share the same HTTPS origin.

## Selected infrastructure

- Public source repository: https://github.com/abhideole17/lifeos
- Render: the user-confirmed workspace `tea-d2moslbipnbc73f5deqg`; one **Free** web service in Singapore. No Render database, paid worker, cron job or persistent disk is requested.
- Neon: **Free** organization `org-rough-sky-17134141`, project `quiet-voice-93655740` (LIFEOS), PostgreSQL 18, Singapore (`aws-ap-southeast-1`), fixed 0.25 CU with the Free plan's automatic suspension behavior.
- Production branch: `br-hidden-boat-bih50pcj`; isolated acceptance branch: `br-dark-lake-biz9o94b`. Database: `lifeos`. The application role, `lifeos_app`, is not a superuser and cannot create databases/roles or bypass row-level security. It can create/migrate application objects in this database's public schema. The administrator provisioned `btree_gist` separately.

The production branch was initialized by Flyway during the public deployment; it contains no seeded personal records. Local application databases and credentials are not replaced or uploaded.

## Configuration

`render.yaml` declares the Free plan, Singapore region, `Dockerfile.render`, `/healthz`, a 40-second shutdown allowance and disabled automatic deploys. It contains secret placeholders, never secret values. The published Render JSON Schema validates this configuration; the live service was created directly through Render MCP rather than through a Blueprint. The Dashboard HTTP health check is `/healthz`. The Blueprint remains a reproducible deployment alternative; its 40-second shutdown setting is not claimed as an inspected setting of the direct-created service.

Configure these variables through Render's secret configuration:

| Variable | Value |
|---|---|
| `DATABASE_URL` | Credential-free JDBC URL for the Neon application connection |
| `SPRING_FLYWAY_URL` | Direct/unpooled JDBC URL for migrations |
| `DATABASE_USERNAME` | `lifeos_app` |
| `DATABASE_PASSWORD` | The role's password, held in Render configuration |

The direct JDBC URL has this shape:

```text
jdbc:postgresql://YOUR_DIRECT_NEON_HOST/lifeos?sslmode=verify-full&sslrootcert=/etc/ssl/certs/ca-certificates.crt&connectTimeout=10&socketTimeout=30
```

Do not embed credentials in the URL. A small long-lived instance may use this same direct URL for both variables; its Hikari pool bounds application connections. If a pooled application URL is used, migrations must still use the direct hostname. The entrypoint explicitly supplies the migration username/password from the database secrets unless separately configured.

`FRONTEND_URL` defaults to Render's documented `RENDER_EXTERNAL_URL`. Set it explicitly when using a custom domain. `SECURE_COOKIE=true` is the production default. Only local HTTP acceptance overrides it to false. No Firebase cookie/session redesign is needed because this deployment serves the app directly from Render.

## Resource limits and lifecycle

The runtime bounds Java heap to 192 MB, metaspace to 128 MB, direct memory to 16 MB, code cache to 32 MB and Tomcat threads to 32. It uses Serial GC and first-tier compilation for this small service. Hikari allows six connections, a 30-second acquisition wait, zero minimum idle connections, a 60-second idle timeout and no keepalive traffic. JDBC connect/read timeouts bound stalled connections. These are small-service settings, not load-test certification.

`/healthz` proxies the API's database-aware readiness probe. The supervisor waits for API readiness before exposing the Nginx port, stops both Java and Nginx when either process exits, and forwards shutdown signals. Temporary files live under `/tmp`; application data lives in PostgreSQL. `Dockerfile.render` combines official Nginx and Temurin Alpine images without downloading system packages at startup/build time.

Render Free currently provides 0.1 CPU and 512 MB, sleeps after 15 idle minutes, can restart services, and shares its included instance-hour allowance with the workspace's other free services. This workspace already has other free services; their allowance is not changed. Neon Free quotas can suspend service when exhausted. No plan upgrade is authorized. Expect cold starts and slower sign-in under these limits.

## Build and acceptance

```sh
docker build -f Dockerfile.render -t lifeos-render:local .
```

Use an isolated database/Neon branch for acceptance. Run the image with 512 MB memory and 0.1 CPU to check the Free plan envelope, inject secrets through environment variables, and test its published frontend port. Never point destructive backend integration tests at the production branch.

For slower hosted E2E checks, retain all assertions and set the wait budgets explicitly:

```sh
BASE_URL=https://YOUR_SERVICE.onrender.com E2E_TIMEOUT_MS=240000 E2E_EXPECT_TIMEOUT_MS=60000 npm run e2e
```

For local single-container restart verification:

```sh
BASE_URL=http://127.0.0.1:8090 VERIFY_RESTART=1 RESTART_CONTAINER=lifeos-render-acceptance RESTART_WAIT_SECONDS=300 node scripts/smoke.mjs
```

This intentionally restarts that named local test container. It is not a command to restart a remote Render service. Without `RESTART_CONTAINER`, the existing optional restart mode targets the Compose API service.

Local Docker Desktop exhibited intermittent Neon DNS failures. The acceptance harness can temporarily map the hostname to its normally resolved address while retaining TLS hostname/certificate verification. No fixed address is included in the production image, Blueprint or source configuration. The actual Render deployment separately passed normal DNS, public HTTPS and deployed application acceptance without a fixed host mapping.

Observed local result: the final six-connection profile passed all three browser workflows in 2.4 minutes under a hard 0.1 CPU / 512 MiB limit. Peak cgroup-accounted memory was 400.6 MiB, with no OOM kill. Initial three-connection and short-wait runs failed and were corrected before this result. The subsequently authorized public repository resolved the source-access blocker. The actual Render release and its public acceptance checks passed separately.

The full-container restart smoke passed as well: session, running timer and exact `99.90` balance survived; OpenAPI and own-user cleanup completed. Under the strict local CPU cap, observed process cold starts were about 168–179 seconds. Stop the isolated acceptance container after testing to let its Neon branch become idle. The two original local app environments can remain available independently.

The image explicitly sets `STOPSIGNAL SIGTERM` for its supervisor. The inherited Nginx image signal was SIGQUIT, which forced the earlier local restart to terminate after its timeout; persistence still passed. After correcting the signal, a supervisor stop test exited cleanly with code 0 and no OOM kill. The isolated acceptance container is now stopped so its readiness probes do not keep Neon awake. The original local environments remain running.

## Initial public release — 28 November 2026

- App: [https://lifeos-kya9.onrender.com](https://lifeos-kya9.onrender.com)
- Dashboard: https://dashboard.render.com/web/srv-dc545it6e07s739c6ji0
- Service: `srv-dc545it6e07s739c6ji0`; Free, Singapore, one Docker web service.
- Deployment: `dep-dc545jl6e07s739c6mc0`, observed `live`; build/start duration 2m 53s.
- Application source: `7f341969786513d73eaabcfb2862f8f93c1221cc`. Later documentation-only commits do not change this deployed application revision.
- Automatic deployment is disabled. After an application change, push `main`, trigger a manual Render deploy, wait for `live`, and rerun acceptance. A documentation push alone does not redeploy the app.
- `/healthz`: HTTP 200, `UP`. Render's saved HTTP health check points here.
- Smoke: passed registration, CSRF/cookies, exact decimal accounting, analytics, timer and OpenAPI; its disposable user was removed.
- Playwright: all three hosted workflows passed (1.4m), covering full core flows, sign-in again, tenant isolation, mobile navigation and keyboard behavior.
- Public HTTPS certificate validation, SPA deep routes, CSP, framing protection, nosniff and no-cache HTML were checked. Secure cookie attributes were verified without recording cookie values.

Create an account at the public URL; there is no default password or demonstration financial data. Source is public by the user's explicit authorization. Database secrets remain in Render configuration and are excluded from Git and the delivery archive. No Firebase billing was enabled and no paid database/service was provisioned.

### Stylesheet correction — 28 November 2026

The initial functional workflows passed while the welcome page was unstyled. Angular's critical-CSS optimization emitted a print-only stylesheet plus an inline activation script; the existing `script-src 'self'` policy blocked that script. The production build now sets `optimization.styles.inlineCritical=false`, retaining minification and emitting a normal external stylesheet link. The security policy is unchanged.

The added rendering regression failed against the initial public release (`display: block` instead of `grid`), then passed against the corrected production build with the same CSP. The corrected hosted release `3c3097f61dbf3608e363e74cdaf60d6f30bedd98` / `dep-dc557akipgvc73fjb9tg` passed the public smoke and all four Playwright tests (1.6m), including desktop/mobile computed styles, no print-only stylesheet and no CSP console errors. A live browser screenshot was inspected after release. The original three workflows cover functional behavior; the fourth specifically covers this previously missed rendering failure.

## Backups and recovery

Use the direct Neon endpoint for `pg_dump`/`pg_restore`, with credentials in the client's protected environment and certificate verification enabled. The existing Compose backup script targets its local `db` service and does not automatically back up Neon. The Free plan's short instant-restore history is not a scheduled off-server backup. Keep independent encrypted backups and verify restores into a separate database before recovery. Do not rely on the container filesystem for persistence.

References: [Render Free](https://render.com/docs/free), [compute plans](https://render.com/docs/compute-plans), [Blueprint specification](https://render.com/docs/blueprint-spec), [default environment variables](https://render.com/docs/environment-variables), [Neon plans](https://neon.com/docs/introduction/plans).
