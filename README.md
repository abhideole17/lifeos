# LIFEOS

A considered home for your time, money and ambitions. LIFEOS is an Angular application backed by a Spring Boot modular monolith and PostgreSQL. Accounts start empty; every dashboard number comes from the API and the database.

Public app: [https://lifeos-kya9.onrender.com](https://lifeos-kya9.onrender.com). Create your own account; there is no default login. Render Free can take a few minutes to wake after inactivity.

## What is implemented

The native Android client is in [`mobile/`](mobile/README.md). It uses React Native/Expo and the same hosted LIFEOS account and API, with native navigation, forms, Android date/time pickers, encrypted session storage and server-persisted timers. See its guide for the installable APK build and validation commands.

- Registration, sign-in/out, BCrypt passwords, expiring opaque cookie sessions, CSRF, rate limiting and user-scoped data access.
- Server-persisted timers with pause/resume/stop, manual activities, corrections, overlap prevention, custom categories, timeline and timezone-aware reports.
- Multiple currency-aware accounts, income, expenses and same-currency transfers using exact decimal ledger entries; filtering, search, pagination and CSV import/export.
- Category and overall budgets, custom inclusive periods, actual utilization, previous-period comparisons and in-app warnings.
- Personal, financial and productivity goals; progress corrections and history; activities and transactions linked to goals.
- Live dashboard and analytics: tracked/untracked time, daily trends, category allocations, savings, income/expenses, credit card debt and recurring spending patterns.
- Responsive layouts, keyboard-accessible native dialogs, light/dark/system themes, preferences, data export and password-confirmed account deletion.
- Flyway, OpenAPI, health/metrics, multi-stage containers, production/development Compose, GitHub Actions and PostgreSQL backup tooling.

## Architecture

```mermaid
flowchart LR
    Browser[Angular standalone UI] --> HTTPS[Caddy / TLS]
    HTTPS --> Nginx[Nginx :8080]
    Nginx --> API[Spring Boot modular monolith]
    API --> Identity[Identity / Profile]
    API --> Time[Time tracking]
    API --> Finance[Accounts / Ledger / Transactions]
    API --> Planning[Budgets / Goals]
    API --> Reports[SQL analytics]
    Identity & Time & Finance & Planning & Reports --> PG[(PostgreSQL)]
```

Frontend: Angular 22.3, strict TypeScript 6.0, standalone components, Signals, lazy routes, Reactive Forms, Tailwind 4 and Apache ECharts 6.1. Backend: Java **21** bytecode target, Spring Boot **4.2.0**, Security, JPA/Hibernate, JDBC aggregate queries, Validation, Actuator, Springdoc 3.2.1 and Flyway. PostgreSQL 18 is used for development and CI.

The project retains the requested JVM/PostgreSQL stack. It targets a VPS/container host; Cloudflare Sites cannot run its Java backend.

## Quick start with Docker

Prerequisites: Docker Engine/Desktop with Compose v2+, Git, and at least 2 vCPU / 2 GB RAM (4 GB recommended).

```sh
cp .env.example .env
# Fill DATABASE_PASSWORD and POSTGRES_ADMIN_PASSWORD with DIFFERENT strong values.
# For a local HTTP trial: FRONTEND_URL=http://localhost:8088 and SECURE_COOKIE=false
docker compose config --quiet
docker compose up --build -d --wait --wait-timeout 240
```

Open [http://localhost:8088](http://localhost:8088), register and create your first account. No default login or seed financial records exist. Only the frontend is published, on loopback. PostgreSQL remains private. `.env` is ignored; never commit it. PostgreSQL 18 persists at `/var/lib/postgresql` in its named volume.

For a public server, keep `SECURE_COOKIE=true`, configure the HTTPS hostname in `FRONTEND_URL`, and follow [deployment instructions](docs/DEPLOYMENT.md). Do not expose port 5432 or the API container to the internet.

## Local development

Prerequisites: Node **24.15+ within 24.x**, Java 21+ and Maven 3.9+. The source compiles to Java 21. A JDK 24 local build is also verified. Use PostgreSQL 18 or the database from Compose.

```sh
docker compose -f compose.yaml -f compose.dev.yaml up --build -d --wait
cd frontend
npm ci
npm start
```

Open [http://localhost:4200](http://localhost:4200). The Angular development proxy sends `/api` to port 8080. The development override exposes database/API ports on **loopback only** and permits insecure cookies only for local HTTP.

To run the backend without Docker, set `DATABASE_URL=jdbc:postgresql://localhost:5432/lifeos`, `DATABASE_USERNAME`, `DATABASE_PASSWORD`, `FRONTEND_URL=http://localhost:4200`, and `SECURE_COOKIE=false`, then run `mvn spring-boot:run` in `backend/`. Create the database and grant its role schema ownership/create privileges first. Flyway creates the schema automatically. The role must be allowed to install the trusted `btree_gist` extension, or an administrator can create it first.

## Tests and validation

```sh
# Uses Testcontainers PostgreSQL 18 by default; requires a running Docker daemon.
cd backend
mvn verify

# Alternatively target an EMPTY, disposable PostgreSQL test database:
export TEST_DATABASE_URL=jdbc:postgresql://localhost:5432/lifeos_test
export TEST_DATABASE_USERNAME=lifeos
export TEST_DATABASE_PASSWORD=your-test-password
mvn verify

cd ../frontend
npm ci
npm test
npm run build
npm run e2e
```

The integration suite truncates its test database. **Never point `TEST_DATABASE_URL` at application or production data.** E2E tests require the web/API/database to be running and create disposable users, deleting them after successful scenarios. The default browser is installed Microsoft Edge. On Linux, run `npx playwright install --with-deps chromium` and `BROWSER_CHANNEL=chromium npm run e2e`. Set `BASE_URL` to test a different isolated deployment.

Deployment smoke test: `BASE_URL=http://localhost:8088 node scripts/smoke.mjs`. This registers a disposable user, checks CSRF/cookies, ledger arithmetic, analytics, timers and OpenAPI, then removes that user. CI runs backend/frontend tests, builds both Docker images, starts Compose, runs the smoke test and browser tests. The separate manual deployment workflow requires a successful CI run for the exact commit and configured production SSH secrets. No production deployment occurs automatically.

Both Docker images, healthy Compose startup, smoke/restart persistence and all three browser workflows have been verified locally. Results, build-cache conditions and remaining target-host checks are recorded in [PROJECT_STATUS.md](PROJECT_STATUS.md) and [VALIDATION.md](docs/VALIDATION.md).

## API

Sign in, then open `/api/docs` for Swagger UI or `/api/openapi` for generated OpenAPI JSON. With the Angular dev server use the API port for Swagger assets; in Docker, Nginx proxies them. Get `/api/auth/csrf` before mutations and send its token as `X-XSRF-TOKEN`; browsers receive the matching `XSRF-TOKEN` cookie. Angular handles the same-origin header automatically. See [API.md](docs/API.md) and the generated [OpenAPI snapshot](docs/openapi.json).

## Project structure

```text
backend/src/main/java/com/lifeos/
  identity/       authentication, sessions, security, rate limits
  profile/        preferences, data export, account deletion
  catalog/        category definitions and default category setup
  time/           activities, interval/timer rules and queries
  finance/        accounts, transactions, decimal ledger, CSV
  planning/       budgets, goals and progress history
  analytics/      SQL reports, clipping and currency isolation
  insights/       optional AI provider interface (disabled)
  common/         validation, pagination, safe API errors
  config/         OpenAPI configuration
backend/src/main/resources/db/migration/
frontend/src/app/
  core/           API, authentication, shared store, form coordination
  features/       lazy route components
  shared/         dialogs, charts, icons and formatting
frontend/e2e/     Playwright workflows
infra/           PostgreSQL role setup, example TLS proxy
scripts/         backup and deployment smoke test
docs/            architecture, schema, API, security, operations
.github/         build/test/container verification workflow
```

## Operating the application

```sh
docker compose logs --tail=100 api
docker compose ps
sh scripts/backup.sh /secure/backup/location
# Stop containers without destroying database storage:
docker compose down
```

Read [backup/restore and updates](docs/DEPLOYMENT.md), [security](docs/SECURITY.md), [schema](docs/DATABASE_SCHEMA.md) and [development](docs/DEVELOPMENT.md). Do not use `docker compose down -v` on persistent data.

## Scope and remaining work

This is a self-hosted implementation, not a claim of audited production certification. See the status document for unverified checks. AI is an explicit extension boundary and has no configured provider. There is no bank synchronization, foreign-exchange conversion, automatic recurring billing, email/password recovery, email delivery, MFA, standalone habit scheduler or loan amortization engine. Debt currently means negative credit-card balances. Progress updates are explicit totals; linked records inform analytics rather than automatically altering a differently-unitized goal. JSON/CSV exports are synchronous and should move to background jobs for very large histories. Initial schema changes require backups and forward migrations.

## Free hosted deployment

For the selected free hosted deployment, see [Render and Neon setup](docs/RENDER.md). The public repository is [abhideole17/lifeos](https://github.com/abhideole17/lifeos). The app is live at [https://lifeos-kya9.onrender.com](https://lifeos-kya9.onrender.com); public smoke and all four browser acceptance tests, including stylesheet rendering, passed on 28 November 2026.

## Windows local launcher

If Docker Desktop is installed per-user and `docker` is missing from the current terminal PATH, run `./scripts/Start-Local.ps1` in PowerShell. It finds both supported installation locations, checks the engine, creates a local HTTP `.env` with random passwords only if none exists, and starts the persistent Compose services. Existing configuration and data volumes are preserved. This launcher is for local use; follow the deployment guide for public HTTPS.

For a disposable Docker test deployment, `VERIFY_RESTART=1` enables an API-container restart during `scripts/smoke.mjs` and checks that authentication, the running timer and account balance survive. Do not enable that mode on a live multi-user deployment during normal use.

Install the [signed Android APK](https://github.com/abhideole17/lifeos/releases/download/android-v1.0.0/LIFEOS-android.apk) on an ARM64 Android 7.0+ phone. Use your existing LIFEOS login. See [Android delivery and checks](docs/ANDROID.md).
