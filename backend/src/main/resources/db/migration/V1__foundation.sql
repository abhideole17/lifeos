CREATE EXTENSION IF NOT EXISTS btree_gist;
CREATE TABLE users (
 id uuid PRIMARY KEY, email varchar(254) NOT NULL UNIQUE, password_hash varchar(100) NOT NULL,
 name varchar(80) NOT NULL, timezone varchar(64) NOT NULL DEFAULT 'Asia/Kolkata', currency char(3) NOT NULL DEFAULT 'INR',
 theme varchar(10) NOT NULL DEFAULT 'system' CHECK(theme IN ('light','dark','system')),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE auth_sessions (
 token_hash char(64) PRIMARY KEY, user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
 expires_at timestamptz NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX sessions_expiry ON auth_sessions(expires_at);
CREATE TABLE auth_attempts (key_hash char(64) PRIMARY KEY, window_start timestamptz NOT NULL, attempts integer NOT NULL);
CREATE TABLE goals (
 id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE, name varchar(120) NOT NULL,
 description varchar(2000) NOT NULL DEFAULT '', type varchar(20) NOT NULL CHECK(type IN ('PERSONAL','FINANCIAL','PRODUCTIVITY')),
 target numeric(19,2) NOT NULL CHECK(target>0), progress numeric(19,2) NOT NULL DEFAULT 0 CHECK(progress>=0),
 unit varchar(30) NOT NULL, start_date date NOT NULL, target_date date NOT NULL CHECK(target_date>=start_date),
 status varchar(15) NOT NULL DEFAULT 'ACTIVE' CHECK(status IN ('ACTIVE','COMPLETED','ARCHIVED')), UNIQUE(id,user_id)
);
CREATE TABLE goal_progress (
 id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
 goal_id uuid NOT NULL, value numeric(19,2) NOT NULL CHECK(value>=0), note varchar(500) NOT NULL DEFAULT '',
 recorded_at timestamptz NOT NULL DEFAULT now(), FOREIGN KEY(goal_id,user_id) REFERENCES goals(id,user_id) ON DELETE CASCADE
);
CREATE INDEX goal_progress_history ON goal_progress(user_id,goal_id,recorded_at);
CREATE TABLE categories (
 id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE, name varchar(60) NOT NULL,
 kind varchar(10) NOT NULL CHECK(kind IN ('TIME','EXPENSE','INCOME')), color varchar(7) NOT NULL,
 UNIQUE(user_id,kind,name), UNIQUE(id,user_id)
);
CREATE TABLE accounts (
 id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE, name varchar(80) NOT NULL,
 type varchar(20) NOT NULL CHECK(type IN ('CASH','BANK','SAVINGS','CREDIT_CARD','INVESTMENT')),
 currency char(3) NOT NULL, opening_balance numeric(19,2) NOT NULL DEFAULT 0, UNIQUE(id,user_id)
);
CREATE TABLE transactions (
 id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
 type varchar(10) NOT NULL CHECK(type IN ('INCOME','EXPENSE','TRANSFER')), amount numeric(19,2) NOT NULL CHECK(amount>0),
 account_id uuid NOT NULL, destination_id uuid, category_id uuid, goal_id uuid,
 description varchar(160) NOT NULL, notes varchar(2000) NOT NULL DEFAULT '', payment_method varchar(30) NOT NULL,
 date date NOT NULL, request_key uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(account_id,user_id) REFERENCES accounts(id,user_id),
 FOREIGN KEY(destination_id,user_id) REFERENCES accounts(id,user_id),
 FOREIGN KEY(category_id,user_id) REFERENCES categories(id,user_id),
 FOREIGN KEY(goal_id,user_id) REFERENCES goals(id,user_id) ON DELETE SET NULL (goal_id),
 CHECK((type='TRANSFER' AND destination_id IS NOT NULL AND destination_id<>account_id AND category_id IS NULL) OR (type<>'TRANSFER' AND destination_id IS NULL AND category_id IS NOT NULL)),
 UNIQUE(user_id,request_key), UNIQUE(id,user_id)
);
CREATE INDEX transactions_user_date ON transactions(user_id,date DESC,id);
CREATE INDEX transactions_category_date ON transactions(user_id,category_id,date);
CREATE TABLE ledger_entries (
 id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE, transaction_id uuid NOT NULL,
 account_id uuid NOT NULL, amount numeric(19,2) NOT NULL CHECK(amount<>0),
 FOREIGN KEY(transaction_id,user_id) REFERENCES transactions(id,user_id) ON DELETE CASCADE,
 FOREIGN KEY(account_id,user_id) REFERENCES accounts(id,user_id), UNIQUE(transaction_id,account_id)
);
CREATE INDEX ledger_account ON ledger_entries(user_id,account_id);
CREATE TABLE activities (
 id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
 category_id uuid NOT NULL, goal_id uuid, description varchar(160) NOT NULL, notes varchar(2000) NOT NULL DEFAULT '',
 status varchar(12) NOT NULL CHECK(status IN ('RUNNING','PAUSED','COMPLETED')),
 created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(category_id,user_id) REFERENCES categories(id,user_id),
 FOREIGN KEY(goal_id,user_id) REFERENCES goals(id,user_id) ON DELETE SET NULL (goal_id), UNIQUE(id,user_id)
);
CREATE UNIQUE INDEX one_active_timer ON activities(user_id) WHERE status IN ('RUNNING','PAUSED');
CREATE TABLE activity_segments (
 id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE, activity_id uuid NOT NULL,
 started_at timestamptz NOT NULL, ended_at timestamptz,
 CHECK(ended_at IS NULL OR ended_at>started_at),
 FOREIGN KEY(activity_id,user_id) REFERENCES activities(id,user_id) ON DELETE CASCADE,
 EXCLUDE USING gist(user_id WITH =, tstzrange(started_at,ended_at,'[)') WITH &&)
);
CREATE UNIQUE INDEX one_open_segment ON activity_segments(activity_id) WHERE ended_at IS NULL;
CREATE INDEX segments_user_date ON activity_segments(user_id,started_at);
CREATE TABLE budgets (
 id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE, name varchar(100) NOT NULL,
 category_id uuid, amount numeric(19,2) NOT NULL CHECK(amount>0), currency char(3) NOT NULL,
 start_date date NOT NULL, end_date date NOT NULL CHECK(end_date>=start_date),
 FOREIGN KEY(category_id,user_id) REFERENCES categories(id,user_id)
);
CREATE INDEX budgets_user_date ON budgets(user_id,start_date,end_date);
