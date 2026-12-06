# LIFEOS project status

Updated: **28 November 2026** (Asia/Kolkata).

## Delivery state

The Angular/Spring Boot/PostgreSQL implementation is complete for the core time, finance, budgeting, goal and reporting workflows below. **Both Docker images build, all three Compose services are healthy, and smoke/restart/browser acceptance passed against that exact stack.** **Public HTTPS deployment is live at [https://lifeos-kya9.onrender.com](https://lifeos-kya9.onrender.com), with smoke and all four browser tests, including rendered styles, passing against the actual hosted application.** Independent security certification and VPS deployment are not claimed.

## Phase results

| Phase | Implemented |
|---|---|
| Foundation | Angular 22.3 strict standalone application, Spring Boot 4.2 / Java 21 target, PostgreSQL 18, Flyway, database sessions, BCrypt, CSRF and ownership constraints |
| Core | Accounts, exact decimal ledger, income/expenses/transfers, request idempotency, paged/filterable transactions, CSV, durable timer segments, manual corrections, budgets, goals/history and custom categories |
| Analytics | Database aggregates, dashboard, timezone clipping, daily/weekly/monthly views, income/expense trends, category allocations, savings, untracked time, goal allocations, planned/actual hour goals and recurring patterns |
| Experience | Responsive desktop/mobile UI, dark/light/system themes, live timer, quick forms, loading/error/empty/success states, confirmation dialogs, keyboard access, profile, export and deletion |
| Delivery | Tests, OpenAPI, non-root multi-stage containers, production/development Compose, probes, backup script, native restore drill, CI, manual VPS deployment workflow and operating documentation |

## Observed validation

- `mvn verify`: **26 tests passed**, none skipped. Real PostgreSQL API/service/repository integration, tenant isolation, concurrent writes/timers, real CSRF cookies, decimals beyond JavaScript safe integers, midnight/DST, formula-safe CSV round trip and atomic import, budgets/plans/goals, deletion and outage handling.
- Docker retry: **26 backend tests passed through Testcontainers PostgreSQL 18**, with no failures/errors/skips. Both multi-stage images compiled successfully using Java 21 LTS and Node 24 inside Linux containers. BuildKit dependency caches reduce repeat downloads.
- Angular production build: passed strict TypeScript/templates and bundle budget.
- Frontend: **16 Vitest tests passed** across five files, including session expiry, clearing prior-account state, form/error handling, timezone rollover and exact large-number display.
- Playwright: **3 workflows passed** through Nginx, compiled frontend and a restricted PostgreSQL role. Includes complete core flows, search, live analytics, Swagger, isolation, mobile navigation and keyboard behavior.
- PostgreSQL migration and Hibernate validation passed on fresh databases and restart, including a non-superuser application role.
- HTTP smoke passed registration, cookies/CSRF, decimal accounting, analytics, timers and OpenAPI through Nginx.
- Both Compose manifests passed configuration validation. Production Compose started PostgreSQL/API/Nginx successfully; all three health checks passed. The retry corrected quoted `tmpfs` options that configuration-only validation had not caught.
- Docker HTTP smoke and an actual API restart passed: authentication, running timer identity/elapsed time and exact `99.90` account balance survived. **All three Playwright workflows passed against Docker in 21.8 seconds.**
- Container Nginx syntax, SPA routing, security/cache headers and query-free JSON access logs passed. API/web run non-root with read-only filesystems and all capabilities dropped; only web is published on loopback. Java runtime is Temurin 21.0.13.1 LTS; the database application role has no superuser/create-role/create-database privileges.
- The Windows launcher found the per-user Docker installation, rebuilt from cache and waited for healthy services without replacing existing configuration. A container-produced backup restored into a separate empty database with all 13 tables, successful Flyway history and application-role ownership.
- Native Nginx configuration, same-origin routing and security/cache headers passed; only local paths, port and upstream were adapted.
- A real PostgreSQL custom-format backup/restore retained the exact `999.90` fixture balance, a running timer, Flyway history and non-superuser table ownership.
- `npm audit --omit=dev`: zero known production frontend vulnerabilities reported at verification time. No comprehensive JVM/container vulnerability certification is claimed.
- Bootstrap, backup and deployment shell scripts passed syntax checks.
- `docs/openapi.json` was generated and checked: 25 paths, 21 distinct fully-qualified DTO schemas, decimal-string types and a same-origin server.

See [validation details](docs/VALIDATION.md) for the verification boundary.

Firebase follow-up: a separate project, `lifeos-abhishek-20261127`, was created successfully. Billing is disabled, and the user requested a free solution. No application Hosting release, Cloud Run service or Cloud SQL instance has been deployed. See [Firebase status and free alternatives](docs/FIREBASE.md). Existing local deployments remain available.

The user selected Free Render + Free Neon and subsequently authorized public source visibility. The [public repository](https://github.com/abhideole17/lifeos) is deployed through one Free Render web service in Singapore, backed by the restricted Neon production role. Public deployment `3c3097f` passed smoke and all four browser tests (1.6m); `/healthz` returns UP and is configured as Render's HTTP readiness check. The earlier local free-resource acceptance also passed restart persistence and measured 400.6 MiB peak memory. See [Render deployment](docs/RENDER.md).

## Architecture decisions

1. Modular monolith: controllers derive authenticated identity and use DTOs; transactional services enforce invariants.
2. Random opaque cookies backed by PostgreSQL replace JWT signing keys. Restoring a session does not rotate CSRF; actual sign-in/out does. Authoritative state survives backend processes.
3. PostgreSQL `numeric(19,2)` and Java `BigDecimal`; JSON/input values stay decimal strings. Balances derive from signed entries. Transfers never become income or expenses.
4. Per-user serialization, unique indexes and interval exclusion protect timers/ledger writes. Pauses are separate segments. Metadata edits preserve them; interval replacement requires explicit correction.
5. UTC instants with IANA timezone boundaries and clipping. DST days may contain 23 or 25 elapsed hours.
6. Same-origin Nginx and VPS/container hosting retain the requested JVM/PostgreSQL stack. Cloudflare Sites cannot execute this Java backend; no disconnected hosted mockup was created.
7. Empty accounts and API-derived reports. Only category definitions are provisioned; no fabricated financial/activity records are seeded.
8. AI is an optional boundary with no active provider or frontend key.

## Deployment and operational checks

- [x] Build both Docker images and start production Compose on a Docker daemon.
- [x] Observe healthy containers and run smoke/Playwright against that exact stack.
- [ ] Review container/JVM vulnerabilities and resource limits on the target infrastructure.
- [x] Verify the public Render HTTPS origin, Secure cookies and actual hosted browser workflows. Render manages TLS; certificate renewal has not been observed over time. A custom domain is optional.
- [ ] Configure encrypted off-server retention/backup alerts and repeat the restore drill on the target host.
- [ ] Configure repository/environment secrets and observe the optional deployment workflow, if used.

Retry environment: Docker Desktop 4.100.1, Engine 29.9.3 and Compose 5.7.1 on Linux/amd64. Slow official-image downloads were resumed and verified against registry SHA-256 descriptors before loading; local Maven/npm dependency caches were warmed to complete normal container compilation. Docker is running at http://localhost:8088. The original temporary services are also restored at http://127.0.0.1:4200 using their existing database. These environments use separate databases and cookie hosts, and both remain running at the user's request.

## Known scope limits

- No active AI provider, bank sync, FX conversion, automatic recurring transactions, email delivery/verification/recovery, MFA or standalone habit scheduler.
- Debt means current negative credit-card balances; a separate loan/amortization/debt-history engine is not implemented.
- Currencies are reported separately, with two fractional digits in this release. Cross-currency transfers are rejected.
- Progress is an explicitly recorded total with history. Linked resources inform reports without implicitly changing differently-unitized goals. Planned/actual time uses productivity goals with unit `hours` and each goal's own date window.
- Reference catalogs (accounts/categories/goals) are whole-owner lists. Transactions/activities are paginated; progress UI shows the latest 100 snapshots, with all history retained in export.
- Exports are synchronous and not load-tested for very large histories. CSV import is capped at 1,000 rows / 2 MB; analytics at 366 days.
- Auth limits use the connection peer; a proxy creates a conservative shared limit. Add trusted client-IP-aware ingress throttling for a larger audience.
- The manual deployment workflow has no configured host/credentials and has not contacted a VPS.

## Recommended next steps

Configure independent backups/monitoring and observe hosted CI on the repository. Before expanding beyond a small public hobby deployment, add verified email/recovery/MFA, trusted ingress abuse controls, measured load tests, export jobs and catalog limits. Extend debt/habits/AI after deploying the verified core.


## Native Android client — 6 December 2026

A React Native / Expo SDK 58 Android client is available in `mobile/`, with an installable signed release APK in the delivery outputs. It uses the existing hosted accounts and API. Native screens cover Today, Time, Money, Plan, Insights and Profile, including server-persisted timers, exact decimal transactions, budgets, goals, preferences and JSON export. The website remains the CSV import/export interface. No new hosting charges or backend deployment are required. See `mobile/README.md` and `docs/ANDROID.md` for build and validation evidence.
