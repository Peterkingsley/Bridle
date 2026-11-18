CREATE TABLE bridle.auth_users (
  environment text NOT NULL REFERENCES bridle.environment_binding(environment),
  id uuid NOT NULL,
  email text NOT NULL CHECK (email = lower(btrim(email)) AND length(email) <= 254),
  full_name text NOT NULL CHECK (length(btrim(full_name)) BETWEEN 1 AND 100),
  password_hash text NOT NULL CHECK (password_hash LIKE '$argon2id$%'),
  email_verified_at timestamptz NOT NULL,
  kyc_status text NOT NULL DEFAULT 'unverified' CHECK (kyc_status IN ('unverified','pending','verified','rejected')),
  PRIMARY KEY (environment,id),
  UNIQUE (environment,email)
);

CREATE TABLE bridle.signup_challenges (
  environment text NOT NULL REFERENCES bridle.environment_binding(environment),
  token_hash text NOT NULL CHECK (length(token_hash) = 64),
  email text NOT NULL,
  full_name text NOT NULL,
  password_hash text,
  code_digest text,
  generation integer NOT NULL DEFAULT 1 CHECK (generation > 0),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 5),
  sends integer NOT NULL DEFAULT 1 CHECK (sends BETWEEN 1 AND 5),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','revoked','used')),
  delivery text NOT NULL DEFAULT 'pending' CHECK (delivery IN ('pending','sent','failed')),
  expires_at timestamptz NOT NULL,
  resend_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (environment,token_hash),
  CHECK (status <> 'pending' OR (password_hash LIKE '$argon2id$%' AND length(code_digest) = 64))
);
CREATE UNIQUE INDEX one_pending_signup ON bridle.signup_challenges(environment,email) WHERE status = 'pending';

CREATE TABLE bridle.auth_sessions (
  environment text NOT NULL,
  id uuid NOT NULL,
  token_hash text NOT NULL CHECK (length(token_hash) = 64),
  user_id uuid NOT NULL,
  expires_at timestamptz NOT NULL,
  PRIMARY KEY (environment,id),
  UNIQUE (environment,token_hash),
  FOREIGN KEY (environment,user_id) REFERENCES bridle.auth_users(environment,id)
);

CREATE TABLE bridle.auth_rate_limits (
  environment text NOT NULL REFERENCES bridle.environment_binding(environment),
  bucket text NOT NULL,
  window_start bigint NOT NULL,
  attempts integer NOT NULL CHECK (attempts > 0),
  PRIMARY KEY (environment,bucket,window_start)
);
