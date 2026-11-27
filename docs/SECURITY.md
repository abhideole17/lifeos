# Security model

## Authentication and browser boundary

Passwords use BCrypt cost 12. Registration enforces a 12-character minimum and BCrypt's 72-byte UTF-8 limit. Login uses a dummy hash for unknown emails, returns a generic error and applies a PostgreSQL-backed atomic rate limit (30 attempts per source address per 15 minutes). The address is the actual connection peer, never an untrusted frontend user ID or forwarded header. At a reverse proxy this intentionally becomes a conservative shared limit; use a trusted ingress rate-limit policy before serving a large audience.

Sessions are cryptographically random 256-bit opaque tokens, stored only as SHA-256 hashes with a fixed expiry (default 14 days). The cookie is HttpOnly, SameSite=Lax, host-scoped, path `/`, and Secure by default. Logout deletes the database token immediately. Account deletion cascades all sessions. The server never logs raw session values or passwords. Sessions and auth limits are shared across backend replicas.

Spring Security uses stateless request processing and a database principal lookup. Browser mutations require the Spring XSRF cookie and matching `X-XSRF-TOKEN` header. `/auth/csrf` is the bootstrap endpoint. Registration and login are CSRF protected too. CORS permits only the configured frontend origin, credentials and the required methods/headers. Same-origin reverse proxying is the supported production topology.

## Ownership and integrity

All controllers derive identity from Spring Security. A supplied user ID cannot select authorization scope. Services resolve every referenced account/category/goal through the authenticated owner. Updates and deletes find `(id,user_id)` and return 404 for unowned resources. Database composite foreign keys repeat this isolation constraint. The test suite checks both read and write attempts by a second user.

JPA and bound JDBC parameters prevent SQL injection. The few dynamic SQL fragments use fixed application constants or allowlisted sort directions; user data is never concatenated into SQL. Bean Validation, service invariants and database checks form three validation layers. Overlaps, concurrent timers, request-key reuse, duplicate ledger entries and invalid money are constrained transactionally.

User text is rendered through Angular interpolation, never trusted HTML. CSV exports quote via Apache Commons CSV and escape formula-leading free-text cells. Imports are size/row bounded and all-or-nothing. API errors exclude SQL, stack traces and secrets. Hibernate JDBC exception detail logging is disabled because PostgreSQL constraint details can include personal values. Unexpected application errors record a reference and exception type for correlation.

## Deployment boundary

- Keep the production frontend behind trusted HTTPS; `SECURE_COOKIE=true` is required. HSTS is enabled at Nginx and browsers honor it over HTTPS.
- Nginx sends CSP, frame denial, MIME protection, referrer and permissions headers. Inline styles are permitted for Angular/ECharts; inline scripts and remote script sources are disallowed.
- Public Compose publishing binds only the frontend to `127.0.0.1:8088`. Database and API have no host ports. The dev override publishes loopback ports only.
- PostgreSQL bootstrap uses separate administrator/application passwords. The runtime role is not a superuser and cannot create databases/roles. For regulated deployments, separate the Flyway migration identity from runtime DML permissions.
- API/frontend containers run as non-root, drop Linux capabilities, prohibit privilege escalation, and use read-only filesystems with bounded temporary storage. PostgreSQL writes only to its persistent volume.
- Use a secret manager or a mode-0600 environment file. `.env` is ignored; blanks are intentional in the template. Rotate passwords through SQL, not merely by editing `.env` on an existing volume.
- Actuator exposes only health/info/metrics; detailed health information is hidden. Nginx does not route operations endpoints.

## Deletion and export

Export contains owned business records and preferences, never authentication/session tables. Password confirmation and CSRF are required for irreversible account deletion. Export is intended for the owner; downloaded files need the same care as a personal financial record. Backups retain deleted data until their retention period expires; operators must define and honor that period.

## Current limitations and launch checklist

There is no email ownership verification, password recovery, MFA, device/session management screen, or external penetration-test report. This is appropriate for a controlled self-hosted release; public registration should add verified email/recovery and ingress abuse protection. JSON and CSV exports are synchronous and have not been load-tested for large personal histories. AI is not active. No keys are shipped to the client.

Before public launch: run the container smoke and E2E suite, confirm HTTPS/Secure cookies/security headers, review dependencies and image vulnerabilities, restrict operations access, perform a backup/restore drill, test database failure recovery, and review logs/retention. A green local test run does not substitute for those deployment checks.

Nginx access logs use a structured format that omits query strings, client addresses, referrers, cookies and bodies. Keep error logs access-controlled because upstream diagnostics can still contain request URLs; do not put secrets into URLs.
