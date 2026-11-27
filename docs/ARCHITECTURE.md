# Architecture

LIFEOS uses a modular monolith. Domain packages contain their controllers, application services, repositories, entities and explicit response records. JPA entities never become API response bodies. Transactional services own invariants; controllers obtain the authenticated principal and delegate.

## Boundaries and data flow

Identity owns users and opaque session hashes. The security filter resolves an expiring token on every request; no sticky sessions are needed. Catalog owns user-specific category definitions. Time owns activities and their segments. Finance owns accounts, transactions and derived ledger entries. Planning owns budgets and goals. Reporting reads these relations through parameterized SQL, without materializing every transaction/activity in Java.

Angular components render state and collect user input. `Api` centralizes HTTP, `Auth` owns identity, `Store` coordinates report/data refreshes, and `Editor` coordinates Reactive Forms and mutations. The server remains authoritative for money arithmetic, relationships, timer transitions and overlaps. Decimal JSON/input strings and integer-based display preserve large values and cents at the browser boundary; chart coordinates and percentage widths use approximate visual numbers. Expired protected requests return to sign-in; a new workspace clears prior-account state and invalidates stale list requests. Decimal JSON/input strings and integer-based display preserve large values and cents at the browser boundary; chart coordinates and percentage widths use approximate visual numbers. Expired protected requests return to sign-in; a new workspace clears prior-account state and invalidates stale list requests. Feature routes and ECharts load lazily. Dashboard values are never seeded or hardcoded.

## Concurrency

- Timer commands and manual corrections lock the owning user row. A partial unique index allows one RUNNING/PAUSED timer per user. A PostgreSQL exclusion constraint rejects overlapping half-open timestamp ranges, including open running intervals.
- Pausing closes the current interval; resuming creates another. Paused gaps are never counted as tracked time. Closing a tab does not change the timer. STOP closes only an open interval and changes status transactionally.
- Transaction writes lock the owning user row. Updating a transaction replaces its ledger entries within one transaction. Account balances are opening balances plus the sum of signed entries, so there is no mutable cached balance to lose under concurrent updates.
- `(user_id, request_key)` provides idempotency. Identical retries return the original transaction; reusing a key for different content produces 409. CSV import runs in one transaction and rolls back all rows on failure.
- Goal progress writes lock the user and append an absolute-value history record. Decreasing progress is a supported correction.

Per-user locks serialize a single person's writes, not unrelated users. This is a deliberate tradeoff for a personal tracking workload. If write throughput grows, replace the broad lock with stable per-account lock ordering while preserving the database constraints.

## Accounting and time

Amounts are PostgreSQL `numeric(19,2)` and Java `BigDecimal`. Income has one positive entry, expenses one negative entry, and transfers two equal/opposite entries. Transfers do not count toward income, expenses or budgets. Account currencies cannot change after ledger entries exist. Reports select one ISO currency and never silently sum different currencies.

UTC instants are stored as `timestamptz`. Reports convert inclusive local dates into half-open instant boundaries using the profile's IANA timezone. Each segment is clipped to those boundaries and to the present, correctly handling midnight and DST. Timeline text and manual date/time inputs explicitly use the device timezone. Daily reports are restricted to 366 days; other collection ranges to five years.

## Scaling and operations

Backend nodes are stateless. PostgreSQL stores sessions, auth limits, timers and every business record. Hikari pools are configurable per instance; budget the sum of all instance pools below the database limit. Transactions and activity lists are paginated and indexed. Reports use repeatable-read snapshots for internal consistency. Referential integrity includes composite user/resource keys as a second line of authorization defense.

No Redis, message broker or microservices are needed for this workload. Exports are synchronous in this release; introduce durable job records and external object storage before supporting very large exports or provider-generated AI reports. No important data belongs on container filesystems.

The optional `InsightProvider` accepts an already-authorized aggregate report. There is no active AI provider, frontend API key, or model-dependent core functionality. Future adapters must label suggestions and implement explicit consent, timeouts and redaction.
