-- Module 13: the conversion result is not a settlement result.  This keeps
-- the saved beneficiary and exact fiat amount immutable once a fixture payout
-- is submitted, and records every later provider outcome as an event.
ALTER TABLE bridle.received_intents
  ADD COLUMN payout_reference text,
  ADD COLUMN payout_status text CHECK(payout_status IN ('queued','submitted','pending','completed','failed','returned','under_review','unknown')),
  ADD COLUMN payout_submitted_at timestamptz;

CREATE TABLE bridle.received_payouts (
  environment text NOT NULL CHECK(environment='mock'),
  intent_id uuid NOT NULL,
  provider_reference text NOT NULL,
  beneficiary jsonb NOT NULL,
  amount jsonb NOT NULL,
  submitted_at timestamptz NOT NULL,
  PRIMARY KEY(environment,intent_id),
  UNIQUE(environment,provider_reference),
  FOREIGN KEY(environment,intent_id)
    REFERENCES bridle.received_conversions(environment,intent_id)
);
CREATE TRIGGER immutable_received_payouts
  BEFORE UPDATE OR DELETE ON bridle.received_payouts
  FOR EACH ROW EXECUTE FUNCTION bridle.reject_record_change();

CREATE OR REPLACE FUNCTION bridle.guard_received_intent() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF (NEW.environment,NEW.id,NEW.user_id,NEW.side,NEW.idempotency_key,NEW.setup_hash,NEW.setup,NEW.pair_snapshot,NEW.bank_snapshot,NEW.created_at,NEW.expires_at)
 IS DISTINCT FROM (OLD.environment,OLD.id,OLD.user_id,OLD.side,OLD.idempotency_key,OLD.setup_hash,OLD.setup,OLD.pair_snapshot,OLD.bank_snapshot,OLD.created_at,OLD.expires_at)
 THEN RAISE EXCEPTION 'Received intent setup is immutable' USING ERRCODE='23514'; END IF;
 IF OLD.conversion_reference IS NOT NULL AND (NEW.conversion_reference,NEW.conversion_accepted_at)
 IS DISTINCT FROM (OLD.conversion_reference,OLD.conversion_accepted_at)
 THEN RAISE EXCEPTION 'Confirmed conversion is immutable' USING ERRCODE='23514'; END IF;
 IF OLD.payout_reference IS NOT NULL AND (NEW.payout_reference,NEW.payout_submitted_at)
 IS DISTINCT FROM (OLD.payout_reference,OLD.payout_submitted_at)
 THEN RAISE EXCEPTION 'Submitted payout is immutable' USING ERRCODE='23514'; END IF;
 IF OLD.state='completed' AND (NEW.state,NEW.completed_at,NEW.delivery_reference,NEW.payout_status)
 IS DISTINCT FROM (OLD.state,OLD.completed_at,OLD.delivery_reference,OLD.payout_status)
 THEN RAISE EXCEPTION 'Confirmed delivery is immutable' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END;$$;
