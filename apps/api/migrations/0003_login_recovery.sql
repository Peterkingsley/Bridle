ALTER TABLE bridle.auth_users ALTER COLUMN password_hash DROP NOT NULL;
ALTER TABLE bridle.auth_users ADD COLUMN second_factor_enabled boolean NOT NULL DEFAULT false;
ALTER TABLE bridle.auth_users ADD COLUMN credential_version integer NOT NULL DEFAULT 0;

ALTER TABLE bridle.auth_sessions ADD COLUMN revoked_at timestamptz;
ALTER TABLE bridle.auth_sessions ADD COLUMN created_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE bridle.auth_sessions ADD COLUMN last_seen_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE bridle.auth_sessions ADD COLUMN device_label text NOT NULL DEFAULT 'Bridle app';
ALTER TABLE bridle.auth_sessions ADD COLUMN refresh_expires_at timestamptz NOT NULL DEFAULT now();
-- Legacy sessions have no rotating refresh credential. Require a fresh login.
UPDATE bridle.auth_sessions SET revoked_at=now();

CREATE TABLE bridle.auth_refresh_tokens (
  environment text NOT NULL,
  token_hash text NOT NULL CHECK (length(token_hash)=64),
  session_id uuid NOT NULL,
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  PRIMARY KEY(environment,token_hash),
  FOREIGN KEY(environment,session_id) REFERENCES bridle.auth_sessions(environment,id)
);
CREATE INDEX auth_refresh_session ON bridle.auth_refresh_tokens(environment,session_id);

CREATE TABLE bridle.auth_challenges (
  environment text NOT NULL REFERENCES bridle.environment_binding(environment),
  token_hash text NOT NULL CHECK(length(token_hash)=64),
  purpose text NOT NULL CHECK(purpose IN ('password_reset','login_second_factor')),
  email text NOT NULL,
  user_id uuid,
  credential_version integer NOT NULL,
  code_digest text,
  grant_hash text,
  generation integer NOT NULL DEFAULT 1 CHECK(generation>0),
  attempts integer NOT NULL DEFAULT 0 CHECK(attempts BETWEEN 0 AND 5),
  sends integer NOT NULL DEFAULT 1 CHECK(sends BETWEEN 1 AND 5),
  status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','verified','used','revoked')),
  delivery text NOT NULL DEFAULT 'pending' CHECK(delivery IN ('pending','sent','failed')),
  expires_at timestamptz NOT NULL,
  resend_at timestamptz NOT NULL,
  PRIMARY KEY(environment,token_hash),
  FOREIGN KEY(environment,user_id) REFERENCES bridle.auth_users(environment,id),
  CHECK(status<>'pending' OR length(code_digest)=64)
);
CREATE UNIQUE INDEX one_current_auth_challenge ON bridle.auth_challenges(environment,purpose,email)
  WHERE status IN ('pending','verified');
CREATE UNIQUE INDEX reset_grant_hash ON bridle.auth_challenges(environment,grant_hash) WHERE grant_hash IS NOT NULL;

CREATE TABLE bridle.auth_identities (
  environment text NOT NULL,
  provider text NOT NULL CHECK(provider IN ('google','apple')),
  subject text NOT NULL,
  user_id uuid NOT NULL,
  email text NOT NULL,
  private_relay boolean NOT NULL DEFAULT false,
  PRIMARY KEY(environment,provider,subject),
  FOREIGN KEY(environment,user_id) REFERENCES bridle.auth_users(environment,id)
);
CREATE TABLE bridle.auth_identity_requests (
  environment text NOT NULL REFERENCES bridle.environment_binding(environment),
  token_hash text NOT NULL,
  provider text NOT NULL CHECK(provider IN ('google','apple')),
  nonce text NOT NULL,
  state text NOT NULL,
  code_challenge text NOT NULL,
  intent text NOT NULL CHECK(intent IN ('signup','login')),
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  PRIMARY KEY(environment,token_hash)
);
