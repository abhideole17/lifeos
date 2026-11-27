# Verification evidence

Date: 27 November 2026, Asia/Kolkata.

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
| Public HTTPS / VPS deployment | **Not run: no target host/domain configured** |

Backend tests passed both against an isolated installed PostgreSQL instance and through Testcontainers with Docker PostgreSQL 18. The Docker retry completed all 26 tests without failures, errors or skips in 2 minutes 42 seconds. Browser tests use actual APIs and disposable records. The host test compiler was JDK 24 targeting release 21; the actual Docker build and runtime use Java 21 LTS (runtime Temurin 21.0.13.1). Docker used Desktop 4.100.1, Engine 29.9.3, Compose 5.7.1 and Linux/amd64.

The retry found Docker Desktop in its per-user installation. Slow base-image downloads were resumed through official registry ranged requests; complete blobs/manifests were SHA-256 checked against registry descriptors before Docker loaded them. Maven/npm caches already downloaded on this machine were warmed into BuildKit cache mounts; the normal Dockerfiles compiled the Java and Angular source inside their build stages. This was a cache-warmed build rather than a measured cold-network build. The retry also fixed unquoted comma-separated `tmpfs` options: Compose configuration validation accepted the original YAML, but startup correctly rejected the unintended extra mount.

Browser workflows cover registration, login/logout, account creation, exact income/expense balances, search, manual activities, pause/resume/stop, persistence across reload, budgets, goal progress, actual dashboard/chart data, authenticated Swagger UI, multi-user isolation, mobile navigation and Escape-to-close behavior. Frontend tests also check expiry handling and clearing prior-account workspace state before loading another identity. Backend tests include concurrent writes, idempotency, foreign-user references, midnight/DST, preserved pause segments, planned/actual hours, CSV rollback/formula escaping, deletion and a storage-outage response.

The restore drill used a separate empty database and checked the ledger result `999.90`, a persisted RUNNING timer, Flyway history and application-role ownership. The documented restore uses `--no-comments` so preinstalled administrator-owned extension comments do not block a restricted-role restore.

Nginx responses were checked for CSP, DENY framing, nosniff and no-cache HTML. Both compiled HTML and SPA deep routes were served. No real personal financial data is seeded or included in source artifacts.

The optional smoke restart mode actually restarted the API container while a disposable user's timer was running. The same authenticated session and timer remained valid after readiness returned, elapsed time increased, and the account retained exactly `99.90`; the test then stopped its timer and deleted its user. The separate Docker restore drill used the freshly initialized application schema; the earlier native populated-fixture drill provides the exact `999.90` and running-timer backup evidence. Neither drill overwrote the application database.

The Windows launcher successfully repeated the build/start/wait sequence without replacing `.env` or database storage. API/web non-root users, read-only filesystems, dropped capabilities and private database/API ports were inspected. Both the original native services at http://127.0.0.1:4200 and the independent Docker deployment at http://localhost:8088 remain running as requested.

CI includes these image/startup/smoke/browser checks and retains failure artifacts, but no hosted GitHub Actions or VPS deployment run is claimed. Trusted public HTTPS, target resource sizing, off-server backup scheduling, image/JVM vulnerability review and external security testing remain target-environment responsibilities.
