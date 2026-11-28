# Verification evidence

Date: 28 November 2026, Asia/Kolkata.

| Check | Observed result |
|---|---|
| Java build/tests | `mvn verify`: 26 passed, 0 failures/errors/skips, including a repeat through Testcontainers PostgreSQL |
| Frontend production build | Passed strict compilation and initial bundle budget |
| Frontend tests | 16 passed across 5 Vitest files |
| Browser workflows | 3 passed through Docker Nginx/API/PostgreSQL in 21.8 seconds; previous native Nginx run also passed |
| PostgreSQL migrations | Passed on PostgreSQL 18.4, including a non-superuser role |
| Nginx | Container syntax, SPA/API/Swagger routing, headers and query-free JSON access logs passed |
| HTTP smoke | Passed through Docker; API restart preserved session, running timer, elapsed time and exact balance |
| Backup/restore | Native populated fixture passed; container backup restored 13 tables, migration history and application ownership in a separate database |
| Compose configuration | Production/development validation passed; production database/API/web are healthy |
| Production frontend audit | 0 known vulnerabilities reported |
| Shell scripts | Bootstrap, backup and deployment syntax passed |
| OpenAPI snapshot | 25 paths, 21 distinct schemas; exact decimal strings and same-origin server verified |
| Docker images / Compose startup | Both multi-stage images built; all three services healthy; only loopback web port published |
| Windows launcher | Passed using the per-user Docker Desktop installation and existing configuration |
| Free-host container | `Dockerfile.render` built; 3 Playwright workflows passed against Neon under 0.1 CPU / 512 MiB, in 2.4 minutes |
| Accounted memory in free-host browser run | Peak 400.6 MiB, limit 512 MiB; no OOM kill |
| Neon access | PostgreSQL 18.7, restricted application role, verified client TLS 1.3 and certificate verification |
| Combined-container restart | Passed: session, RUNNING timer, elapsed time and exact balance survived; smoke/OpenAPI and test-user cleanup completed |
| Supervisor stop signal | Final image sets SIGTERM; stop check exited 0 without an OOM kill |
| Public HTTPS deployment | Render Free + Neon Free live at https://lifeos-kya9.onrender.com; public smoke and all 4 Playwright tests passed (1.6m), including applied styles; no VPS configured |

Backend tests passed both against an isolated installed PostgreSQL instance and through Testcontainers with Docker PostgreSQL 18. The Docker retry completed all 26 tests without failures, errors or skips in 2 minutes 42 seconds. Browser tests use actual APIs and disposable records. The host test compiler was JDK 24 targeting release 21; the actual Docker build and runtime use Java 21 LTS (runtime Temurin 21.0.13.1). Docker used Desktop 4.100.1, Engine 29.9.3, Compose 5.7.1 and Linux/amd64.

The retry found Docker Desktop in its per-user installation. Slow base-image downloads were resumed through official registry ranged requests; complete blobs/manifests were SHA-256 checked against registry descriptors before Docker loaded them. Maven/npm caches already downloaded on this machine were warmed into BuildKit cache mounts; the normal Dockerfiles compiled the Java and Angular source inside their build stages. This was a cache-warmed build rather than a measured cold-network build. The retry also fixed unquoted comma-separated `tmpfs` options: Compose configuration validation accepted the original YAML, but startup correctly rejected the unintended extra mount.

Browser workflows cover registration, login/logout, account creation, exact income/expense balances, search, manual activities, pause/resume/stop, persistence across reload, budgets, goal progress, actual dashboard/chart data, authenticated Swagger UI, multi-user isolation, mobile navigation and Escape-to-close behavior. Frontend tests also check expiry handling and clearing prior-account workspace state before loading another identity. Backend tests include concurrent writes, idempotency, foreign-user references, midnight/DST, preserved pause segments, planned/actual hours, CSV rollback/formula escaping, deletion and a storage-outage response.

The restore drill used a separate empty database and checked the ledger result `999.90`, a persisted RUNNING timer, Flyway history and application-role ownership. The documented restore uses `--no-comments` so preinstalled administrator-owned extension comments do not block a restricted-role restore.

Nginx responses were checked for CSP, DENY framing, nosniff and no-cache HTML. Both compiled HTML and SPA deep routes were served. No real personal financial data is seeded or included in source artifacts.

The optional smoke restart mode actually restarted the API container while a disposable user's timer was running. The same authenticated session and timer remained valid after readiness returned, elapsed time increased, and the account retained exactly `99.90`; the test then stopped its timer and deleted its user. The separate Docker restore drill used the freshly initialized application schema; the earlier native populated-fixture drill provides the exact `999.90` and running-timer backup evidence. Neither drill overwrote the application database.

The Windows launcher successfully repeated the build/start/wait sequence without replacing `.env` or database storage. API/web non-root users, read-only filesystems, dropped capabilities and private database/API ports were inspected. Both the original native services at http://127.0.0.1:4200 and the independent Docker deployment at http://localhost:8088 remain running as requested.

The free-host follow-up uses the same Java/Angular source in a single Nginx/API container and a separate Neon acceptance branch. It passed all three browser workflows in 2.4 minutes with explicit slow-deployment wait budgets. Initial runs exposed a too-small three-connection pool and short waits under remote database latency; the Render profile now uses six connections, a 30-second acquisition wait and bounded JDBC connect/read times. Password hashing and functional/security assertions were retained. Peak cgroup-accounted memory was 400.6 MiB under a hard 512 MiB limit and 0.1 CPU cap. Local Docker Desktop DNS instability required a temporary host mapping only in the acceptance harness; TLS certificate/hostname verification remained enabled. No fixed IP is included in the deployment configuration.

The named combined-container restart smoke also completed with exit code 0. The authenticated session, RUNNING timer identity, elapsed time and exact `99.90` balance persisted through a real restart; its OpenAPI check and own-user cleanup then passed. Observed process cold starts at the strict 0.1 CPU cap were about 168–179 seconds. The acceptance container can be stopped after verification so its health probes do not keep the isolated Neon branch awake.

The restart persistence run also withstood the inherited Nginx SIGQUIT stop signal's eventual forced termination. The final image overrides that signal to SIGTERM so the supervisor can forward shutdown to both children; a separate stop-dispatch check exited with code 0. The acceptance container is stopped. Original native and Compose previews remain available.

The user authorized making https://github.com/abhideole17/lifeos public. Application commit `7f341969786513d73eaabcfb2862f8f93c1221cc` was deployed as `dep-dc545jl6e07s739c6mc0` on Free Render service `srv-dc545it6e07s739c6ji0`. Render reported `live` after 2m 53s. Public smoke and all three Playwright workflows passed (1.4m) against https://lifeos-kya9.onrender.com, using disposable test users and real production APIs. Flyway version 1 completed successfully in the Neon production branch. The saved Render HTTP health check is `/healthz`; its public response was 200/UP. HTTPS certificate validation, SPA deep routes and response security/cache headers passed. Public source history was scanned for committed credentials before the visibility change. The initial push intentionally skipped hosted CI; no hosted CI run is claimed. See [Render/Neon operations](RENDER.md).

CI includes these image/startup/smoke/browser checks and retains failure artifacts, but no hosted GitHub Actions or VPS deployment run is claimed. Trusted public HTTPS and actual hosted functional acceptance are now verified. Long-term certificate renewal, load capacity, off-server backup scheduling, image/JVM vulnerability review and external security testing remain operational responsibilities.

### Stylesheet correction — 28 November 2026

The initial functional workflows passed while the welcome page was unstyled. Angular's critical-CSS optimization emitted a print-only stylesheet plus an inline activation script; the existing `script-src 'self'` policy blocked that script. The production build now sets `optimization.styles.inlineCritical=false`, retaining minification and emitting a normal external stylesheet link. The security policy is unchanged.

The added rendering regression failed against the initial public release (`display: block` instead of `grid`), then passed against the corrected production build with the same CSP. The corrected hosted release `3c3097f61dbf3608e363e74cdaf60d6f30bedd98` / `dep-dc557akipgvc73fjb9tg` passed the public smoke and all four Playwright tests (1.6m), including desktop/mobile computed styles, no print-only stylesheet and no CSP console errors. A live browser screenshot was inspected after release. The original three workflows cover functional behavior; the fourth specifically covers this previously missed rendering failure.
