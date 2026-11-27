# Database schema

Flyway `V1__foundation.sql` is the source of truth. Hibernate validates it at startup and never mutates it automatically. All UUIDs are generated server-side. Monetary columns have two fractional digits. Transaction dates and budget/goal dates are local calendar dates; timer/session timestamps are UTC instants.

| Table | Purpose / important constraints |
|---|---|
| `users` | Normalized unique email, BCrypt hash, IANA timezone, ISO currency, theme |
| `auth_sessions` | SHA-256 token hash, owner, expiry; no raw token stored |
| `auth_attempts` | Hashed rate-limit key, fixed window and atomic counter |
| `categories` | TIME/INCOME/EXPENSE; unique owner/kind/name |
| `accounts` | Type, currency, exact opening balance |
| `transactions` | Positive amount, type, account, destination/category, optional goal, date, idempotency key |
| `ledger_entries` | Signed amount per transaction/account, unique pair; cascades on transaction deletion |
| `activities` | Description, category, optional goal, RUNNING/PAUSED/COMPLETED |
| `activity_segments` | Half-open start/end intervals, nullable running end, owner-level exclusion constraint |
| `budgets` | Amount, currency, optional expense category and inclusive start/end |
| `goals` | Type, positive target, nonnegative recorded progress, unit, dates, status |
| `goal_progress` | Append-only progress snapshots and notes |

```mermaid
erDiagram
    users ||--o{ auth_sessions : owns
    users ||--o{ categories : owns
    users ||--o{ accounts : owns
    users ||--o{ goals : owns
    accounts ||--o{ transactions : source
    accounts ||--o{ ledger_entries : contains
    transactions ||--|{ ledger_entries : generates
    categories ||--o{ transactions : classifies
    categories ||--o{ activities : classifies
    categories ||--o{ budgets : scopes
    activities ||--|{ activity_segments : measures
    goals ||--o{ goal_progress : records
    goals o|--o{ activities : links
    goals o|--o{ transactions : links
```

Every business resource has `user_id`. Composite foreign keys `(resource_id,user_id)` prevent cross-user associations even if application validation regresses. An account cannot be removed while transactions or ledger entries reference it. Removing a goal clears optional links while preserving activities and transactions. Deleting a user cascades the entire owned data graph.

## Indexes and invariants

- Transaction list: `(user_id,date DESC,id)`; budget aggregation: `(user_id,category_id,date)`.
- Ledger balance: `(user_id,account_id)`; session expiry index for cleanup.
- Timer unique partial index on `activities(user_id)` for RUNNING/PAUSED.
- Segment GiST exclusion: equal user and overlapping `tstzrange(started_at,ended_at,'[)')` cannot coexist. Adjacent intervals are allowed. `btree_gist` is installed by initialization/migration.
- One open segment per activity. Paused activity duration is the sum of closed intervals, not elapsed wall time.
- Transfer destination must differ from source. Transfers have no income/expense category; non-transfers require one and have no destination.
- Request keys are unique per user. SQL constraints reject nonpositive amounts, inverted date ranges and invalid statuses.

Balances are derived, never hand-updated. SQL reports filter by owner and currency. Opening balances are not income; editing one is an explicit correction. Exports include all underlying segment/progress history, including older history beyond the UI's recent window.

## Migration policy

Once deployed, never edit an applied migration. Add `V2__...sql`, test against an empty database and a copy of the previous version, take a backup, then deploy. PostgreSQL is not exposed publicly in production. The initializer creates a separate non-superuser application role; schema creation permissions support Flyway. For stricter environments, provision a migration owner and grant the runtime role only required DML after migration.
