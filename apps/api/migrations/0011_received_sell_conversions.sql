-- Module 12: separate the confirmed crypto deposit from the mock conversion
-- and payout stages. These rows are append-only fixture evidence; no provider
-- credentials or real settlement rails are enabled by this migration.
ALTER TABLE bridle.received_intents
  ADD COLUMN conversion_reference text,
  ADD COLUMN conversion_accepted_at timestamptz;

CREATE TABLE bridle.received_conversion_jobs (
  environment text NOT NULL CHECK(environment='mock'),
  intent_id uuid NOT NULL,
  prepared_at timestamptz NOT NULL,
  PRIMARY KEY(environment,intent_id),
  FOREIGN KEY(environment,intent_id)
    REFERENCES bridle.received_confirmations(environment,intent_id)
);

CREATE TABLE bridle.received_conversions (
  environment text NOT NULL CHECK(environment='mock'),
  intent_id uuid NOT NULL,
  execution_reference text NOT NULL,
  accepted_at timestamptz NOT NULL,
  final_terms jsonb NOT NULL,
  PRIMARY KEY(environment,intent_id),
  UNIQUE(environment,execution_reference),
  FOREIGN KEY(environment,intent_id)
    REFERENCES bridle.received_confirmations(environment,intent_id)
);

CREATE TRIGGER immutable_received_conversion_jobs
  BEFORE UPDATE OR DELETE ON bridle.received_conversion_jobs
  FOR EACH ROW EXECUTE FUNCTION bridle.reject_record_change();
CREATE TRIGGER immutable_received_conversions
  BEFORE UPDATE OR DELETE ON bridle.received_conversions
  FOR EACH ROW EXECUTE FUNCTION bridle.reject_record_change();

CREATE OR REPLACE FUNCTION bridle.guard_received_intent() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF (NEW.environment,NEW.id,NEW.user_id,NEW.side,NEW.idempotency_key,NEW.setup_hash,NEW.setup,NEW.pair_snapshot,NEW.bank_snapshot,NEW.created_at,NEW.expires_at)
 IS DISTINCT FROM (OLD.environment,OLD.id,OLD.user_id,OLD.side,OLD.idempotency_key,OLD.setup_hash,OLD.setup,OLD.pair_snapshot,OLD.bank_snapshot,OLD.created_at,OLD.expires_at)
 THEN RAISE EXCEPTION 'Received intent setup is immutable' USING ERRCODE='23514'; END IF;
 IF OLD.conversion_reference IS NOT NULL AND (NEW.conversion_reference,NEW.conversion_accepted_at)
 IS DISTINCT FROM (OLD.conversion_reference,OLD.conversion_accepted_at)
 THEN RAISE EXCEPTION 'Confirmed conversion is immutable' USING ERRCODE='23514'; END IF;
 IF OLD.state='completed' AND (NEW.state,NEW.completed_at,NEW.delivery_reference) IS DISTINCT FROM (OLD.state,OLD.completed_at,OLD.delivery_reference)
 THEN RAISE EXCEPTION 'Confirmed delivery is immutable' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END;$$;
