# Development guide

## Toolchain and configuration

Use Node 24.15+ (24.x), Java 21+, Maven 3.9+, PostgreSQL 18 and Docker/Compose for container validation. `frontend/.nvmrc` pins the Node version; `package-lock.json` pins frontend dependencies. Maven's Spring Boot parent manages compatible JVM dependencies. The Java compiler targets release 21. The latest compatible stable releases available from the npm/Maven registries at implementation time were selected rather than prereleases.

Copy `.env.example` for Compose; native Maven does not load a dotenv file automatically. Export the variables in your shell or IDE. Required native variables are `DATABASE_URL`, `DATABASE_USERNAME`, `DATABASE_PASSWORD`; configure `FRONTEND_URL` and `SECURE_COOKIE=false` for a local HTTP development server. Environment secrets never belong in source or the Angular bundle.

The backend database must be created before startup. Flyway installs `btree_gist` and all tables; Hibernate validates them. The official Compose bootstrap creates a non-superuser application role and preinstalls the extension as administrator. Restarting on an existing volume doesn't rerun bootstrap.

## Development loops

Backend: `cd backend && mvn spring-boot:run`. Frontend: `cd frontend && npm ci && npm start`. The frontend serves port 4200 and proxies API requests to 8080. The UI has no fake/local-storage fallback, so a working API/database are required. Empty accounts are the expected initial state.

Feature code belongs to its domain package. Keep controllers thin and response DTOs explicit. Cross-domain references must be resolved against the principal's owner ID. All financial writes run transactionally and must regenerate signed ledger entries. All timer mutations/manual corrections take the owner lock and preserve the segment constraints. Use decimal strings at client boundaries and `BigDecimal`/`numeric` on the server.

Prefer short database aggregate queries for reports rather than fetching an entire user's history. Date boundaries come from an IANA timezone; never assume a day has exactly 86,400 elapsed seconds. Non-overlapping segments are half-open `[start,end)`; adjacent intervals must remain legal.

## Tests

- `backend: mvn verify`: pure validation unit tests and real PostgreSQL API/service/repository integration tests. Uses Testcontainers by default. No H2 compatibility mode masks PostgreSQL behavior.
- For an installed PostgreSQL, set `TEST_DATABASE_URL`, `TEST_DATABASE_USERNAME`, `TEST_DATABASE_PASSWORD` to a **disposable, empty test database**. Each test truncates users and dependent records.
- `frontend: npm test`: Angular-supported Vitest component/service/form/error tests.
- `frontend: npm run build`: strict TypeScript/template compilation and production bundle budgets.
- `frontend: npm run e2e`: installed Edge by default. For Linux CI, install Playwright Chromium and set `BROWSER_CHANNEL=chromium`. Set `BASE_URL` for a running test deployment. E2E checks registration/login, account creation, income/expense, manual time/timer persistence, budgets, goal progress, live analytics, isolation and mobile navigation.
- `node scripts/smoke.mjs`: HTTP deployment checks including real cookie/CSRF behavior.

The concurrent tests submit simultaneous timer and transaction requests through Spring transactional proxies. The API tests cover partial unique/exclusion constraints, exact decimals, transfer exclusion, idempotent retries, transaction edits/deletes, invalid values, cross-currency rejection, cross-user writes/reads, budget totals, progress history, CSV rollback, account deletion and authenticated OpenAPI. No external AI services are called.

To reproduce failures, inspect `backend/target/surefire-reports` and `frontend/playwright-report`. Artifacts may contain disposable test request payloads and screenshots; they are ignored and should not be treated as public user data. Avoid retaining production traces.

## Adding a feature

1. Define service invariants and principal-scoped API DTOs.
2. Add a forward Flyway migration with foreign keys, checks and measured indexes.
3. Implement transactional application logic and bounded read queries.
4. Add strict client models, API/store orchestration and accessible forms.
5. Test the invariant and cross-user boundary, then the real user workflow.
6. Run the relevant builds and update schema/API/security/status docs.

No real secrets, database volumes, package caches, generated builds or personal records should be committed. AI providers must remain optional; add adapters only behind `InsightProvider`, with authorized input, configured timeouts and clearly labeled suggestions.

## Known performance boundaries

Reference lists (accounts/categories/goals) are currently whole-owner lists, while history-heavy transactions/activities are paginated. Progress history shows the latest 100 entries; full export includes older rows. Very large catalogs/exports need quotas, pagination or background jobs before a high-volume public launch. CSV import is limited to 1,000 rows/2 MB. Analytics is limited to 366 days. No load-test capacity number is claimed.
