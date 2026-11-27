# API contract

All paths below are under `/api`. Responses use explicit DTOs. Errors use RFC Problem Details with `status`, `detail`, and optional `fields`. Expected failures: 400 invalid input, 401 unauthenticated, 403 CSRF failure, 404 missing/unowned record, 409 invariant/idempotency conflict, 429 auth throttling, 503 unavailable storage. Unexpected failures expose a correlation reference without stack traces or secrets.

## Authentication

1. `GET /auth/csrf` sets `XSRF-TOKEN` and returns `{token}`.
2. `POST /auth/register` with `{name,email,password}` or `POST /auth/login` with `{email,password}`, sending `X-XSRF-TOKEN` from step 1.
3. Preserve `LIFEOS_SESSION` (HttpOnly, SameSite=Lax, Secure in production) and the XSRF cookie; send `X-XSRF-TOKEN` for every mutation.
4. `GET /auth/me` returns the current profile. `POST /auth/logout` revokes the current session server-side and expires its cookie.

Registration requires 12–72 characters and no more than 72 UTF-8 bytes for BCrypt. Emails normalize to lowercase. No frontend-supplied user ID determines authorization. Session tokens are random 256-bit values; only hashes are persisted.

## Endpoints

| Methods | Resource | Contract |
|---|---|---|
| GET, POST | `/categories` | Owned category list; create `{name,kind,color}` |
| GET, POST | `/accounts` | List with derived balances; create `{name,type,currency,openingBalance}` |
| PUT, DELETE | `/accounts/{id}` | Correct account / delete an unreferenced account |
| GET, POST | `/transactions` | Paged list / create transaction |
| PUT, DELETE | `/transactions/{id}` | Correct transaction and ledger / delete both |
| GET, POST | `/transactions/csv` | Date-bounded export / atomic text/csv import, max 1,000 rows and 2 MB |
| GET, POST | `/activities` | Paged timeline / create completed manual interval |
| GET | `/activities/active` | Current RUNNING/PAUSED timer, or an empty response when none |
| POST | `/activities/start` | Start `{description,categoryId,goalId?,notes?}` |
| POST | `/activities/{id}/{pause,resume,stop}` | Transactional timer transition |
| PUT, DELETE | `/activities/{id}` | Correct completed activity / delete completed activity |
| GET, POST | `/budgets` | Date-overlapping budgets with actual/prior spending / create budget |
| PUT, DELETE | `/budgets/{id}` | Update / delete budget |
| GET, POST | `/goals` | Goals / create goal |
| PUT, DELETE | `/goals/{id}` | Update / delete goal |
| POST | `/goals/{id}/progress` | `{value,note?}` absolute total; automatically completes/reopens goal |
| GET | `/goals/{id}/history` | Latest 100 absolute progress snapshots |
| GET | `/analytics` | Date-range report, optional `currency` (defaults to profile) |
| PUT, DELETE | `/profile` | Preferences / password-confirmed account deletion |
| GET | `/profile/export` | Complete owned JSON data, excluding passwords and sessions |
| GET | `/openapi`, `/docs` | Authenticated OpenAPI and Swagger UI |

Collection filters: `from=YYYY-MM-DD&to=YYYY-MM-DD` inclusive, required for transactions, activities, budgets and analytics. Transaction filters: `type`, `category` UUID, `q`, `sort=newest|oldest`, `page` (zero-based), `size` (1–100). Activity filters: category, page and size. Paged responses: `{items,total,page,size}`. Reference collections (categories/accounts/goals) are intentionally fetched together for quick-entry selectors. Analytics accepts at most 366 days; other date ranges at most five years.

### Transaction request

```json
{
  "type": "EXPENSE",
  "amount": "250.25",
  "accountId": "<owned-account-uuid>",
  "categoryId": "<owned-expense-category-uuid>",
  "destinationId": null,
  "goalId": null,
  "description": "Lunch with a friend",
  "notes": "",
  "paymentMethod": "UPI",
  "date": "2026-11-27",
  "requestKey": "<stable-client-generated-uuid>"
}
```

Amounts accept decimal strings, and decimal response values are strings as well. Never construct persisted amounts with floating-point arithmetic. INCOME requires an INCOME category; TRANSFER requires a distinct destination in the same currency and a null category. Retain `requestKey` across retries. The same key/content returns the existing record; changed content with the same key is rejected. Different keys intentionally represent separate transactions even when other fields match.

Manual activities add `startedAt` and `endedAt` as ISO-8601 instants. They must end in the past and cannot overlap any existing segment. Metadata-only updates omit both interval values and preserve every original pause segment. Explicit interval corrections replace the original segments with one replacement interval; the UI confirms this change. Active timers must be stopped before editing/deleting.

### Budget / goal requests

Budget: `{name,categoryId?,amount,currency,startDate,endDate}`. Goal: `{name,description,type,target,unit,startDate,targetDate,status}` with types PERSONAL/FINANCIAL/PRODUCTIVITY and statuses ACTIVE/COMPLETED/ARCHIVED. Progress is updated separately so history remains meaningful.

## CSV

Export a CSV to get the exact header: `type,amount,accountId,destinationId,categoryId,goalId,description,notes,paymentMethod,date,requestKey`. IDs must belong to the signed-in user. Empty request keys receive new IDs; exported request keys make ordinary export/reimport idempotent. Formula-leading free text is prefixed with an apostrophe to prevent spreadsheet formula execution. Import is all-or-nothing. Exports include an additional `escapedFields` metadata column so import removes exactly those safety apostrophes and preserves the original text for idempotent reimport. Older files without that metadata remain accepted.

## Health

`/actuator/health` and readiness/liveness probes are public and omit details. Other Actuator endpoints require authentication. Nginx does not publish the Actuator path; inspect health from inside the API container or a protected operations network.
