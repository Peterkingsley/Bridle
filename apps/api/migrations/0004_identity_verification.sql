ALTER TABLE bridle.auth_users DROP CONSTRAINT auth_users_kyc_status_check;
ALTER TABLE bridle.auth_users ADD CONSTRAINT auth_users_kyc_status_check
  CHECK (kyc_status IN ('unverified','started','pending','verified','needs_action','rejected','unavailable'));
ALTER TABLE bridle.auth_users ADD COLUMN active_kyc_session_id uuid;

-- Metadata only: no ID numbers, document images, selfies or provider result payloads.
CREATE TABLE bridle.kyc_sessions (
  environment text NOT NULL,
  id uuid NOT NULL,
  user_id uuid NOT NULL,
  provider text NOT NULL CHECK (provider='smile_id'),
  mode text NOT NULL CHECK (mode='mock'),
  provider_reference text NOT NULL,
  state text NOT NULL CHECK (state IN ('started','pending','verified','needs_action','rejected','unverified')),
  last_sequence integer NOT NULL DEFAULT 0 CHECK (last_sequence>=0),
  expires_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  closed_at timestamptz,
  PRIMARY KEY (environment,id),
  UNIQUE (environment,id,user_id),
  UNIQUE (environment,provider_reference),
  FOREIGN KEY (environment,user_id) REFERENCES bridle.auth_users(environment,id)
);
ALTER TABLE bridle.auth_users ADD CONSTRAINT owned_active_kyc_session
  FOREIGN KEY (environment,active_kyc_session_id,id) REFERENCES bridle.kyc_sessions(environment,id,user_id);

CREATE TABLE bridle.kyc_events (
  environment text NOT NULL,
  event_id uuid NOT NULL,
  session_id uuid NOT NULL,
  sequence integer NOT NULL CHECK (sequence>0),
  state text NOT NULL CHECK (state IN ('pending','verified','needs_action','rejected')),
  applied boolean NOT NULL,
  received_at timestamptz NOT NULL,
  PRIMARY KEY (environment,event_id),
  FOREIGN KEY (environment,session_id) REFERENCES bridle.kyc_sessions(environment,id)
);
CREATE TRIGGER immutable_kyc_events BEFORE UPDATE OR DELETE ON bridle.kyc_events
FOR EACH ROW EXECUTE FUNCTION bridle.reject_record_change();
