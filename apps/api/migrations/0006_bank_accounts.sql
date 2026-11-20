CREATE TABLE bridle.bank_lookup_attempts (
  environment text NOT NULL,
  id uuid NOT NULL,
  user_id uuid NOT NULL,
  issued_at timestamptz NOT NULL,
  PRIMARY KEY(environment,id),
  FOREIGN KEY(environment,user_id) REFERENCES bridle.auth_users(environment,id)
);
CREATE INDEX bank_lookup_attempts_owner ON bridle.bank_lookup_attempts(environment,user_id,issued_at);

-- Provider resolution is transient. No full account number or identity document is stored.
CREATE TABLE bridle.bank_lookups (
  environment text NOT NULL,
  id uuid NOT NULL,
  user_id uuid NOT NULL,
  mode text NOT NULL CHECK(mode='mock'),
  provider text NOT NULL CHECK(provider='fixture'),
  provider_reference text NOT NULL CHECK(provider_reference LIKE 'fixture:%'),
  bank_id text NOT NULL,
  bank_name text NOT NULL,
  country text NOT NULL CHECK(country ~ '^[A-Z]{2}$'),
  currency text NOT NULL CHECK(currency ~ '^[A-Z]{3}$'),
  account_name text NOT NULL CHECK(length(account_name) BETWEEN 1 AND 100),
  last_four text NOT NULL CHECK(last_four ~ '^[0-9]{4}$'),
  expires_at timestamptz NOT NULL,
  PRIMARY KEY(environment,id),
  UNIQUE(environment,id,user_id),
  FOREIGN KEY(environment,user_id) REFERENCES bridle.auth_users(environment,id),
  CHECK(environment='mock')
);
CREATE TABLE bridle.bank_accounts (
  environment text NOT NULL,
  id uuid NOT NULL,
  user_id uuid NOT NULL,
  lookup_id uuid NOT NULL,
  mode text NOT NULL CHECK(mode='mock'),
  provider text NOT NULL CHECK(provider='fixture'),
  provider_reference text NOT NULL CHECK(provider_reference LIKE 'fixture:%'),
  bank_id text NOT NULL,
  bank_name text NOT NULL,
  country text NOT NULL CHECK(country ~ '^[A-Z]{2}$'),
  currency text NOT NULL CHECK(currency ~ '^[A-Z]{3}$'),
  account_name text NOT NULL CHECK(length(account_name) BETWEEN 1 AND 100),
  last_four text NOT NULL CHECK(last_four ~ '^[0-9]{4}$'),
  status text NOT NULL CHECK(status='verified'),
  is_default boolean NOT NULL,
  created_at timestamptz NOT NULL,
  PRIMARY KEY(environment,id),
  UNIQUE(environment,user_id,provider,provider_reference),
  UNIQUE(environment,lookup_id),
  FOREIGN KEY(environment,user_id) REFERENCES bridle.auth_users(environment,id),
  FOREIGN KEY(environment,lookup_id,user_id) REFERENCES bridle.bank_lookups(environment,id,user_id),
  CHECK(environment='mock')
);
CREATE UNIQUE INDEX bank_account_default ON bridle.bank_accounts(environment,user_id) WHERE is_default;
