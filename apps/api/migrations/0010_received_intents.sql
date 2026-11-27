-- Amountless fixture intents. No real settlement or provider adapter is enabled.
CREATE TABLE bridle.received_intents (
 environment text NOT NULL CHECK(environment='mock'),id uuid NOT NULL,user_id uuid NOT NULL,
 side text NOT NULL CHECK(side IN ('buy','sell')),revision integer NOT NULL DEFAULT 0 CHECK(revision>=0),idempotency_key uuid NOT NULL,setup_hash text NOT NULL,
 setup jsonb NOT NULL,pair_snapshot jsonb NOT NULL,bank_snapshot jsonb NOT NULL,
 state text NOT NULL CHECK(state IN ('waiting','detected','processing','completed','expired','under_review','failed','delivery_unknown')),
 reason text,receipt_reference text,detected_amount text,created_at timestamptz NOT NULL,expires_at timestamptz NOT NULL,
 completed_at timestamptz,delivery_reference text,
 PRIMARY KEY(environment,id),UNIQUE(environment,user_id,idempotency_key),
 FOREIGN KEY(environment,user_id) REFERENCES bridle.auth_users(environment,id)
);
CREATE INDEX received_owner_recent ON bridle.received_intents(environment,user_id,side,created_at DESC);
CREATE INDEX received_owner_history ON bridle.received_intents(environment,user_id,created_at DESC,id DESC);
CREATE UNIQUE INDEX received_receipt_once ON bridle.received_intents(environment,receipt_reference) WHERE receipt_reference IS NOT NULL;
CREATE TABLE bridle.received_confirmations (
 environment text NOT NULL CHECK(environment='mock'),intent_id uuid NOT NULL,receipt_reference text NOT NULL,terms jsonb NOT NULL,
 PRIMARY KEY(environment,intent_id),UNIQUE(environment,receipt_reference),
 FOREIGN KEY(environment,intent_id) REFERENCES bridle.received_intents(environment,id)
);
CREATE TABLE bridle.received_events (
 environment text NOT NULL CHECK(environment='mock'),event_id uuid NOT NULL,intent_id uuid NOT NULL,payload_hash text NOT NULL,payload jsonb NOT NULL,received_at timestamptz NOT NULL,
 PRIMARY KEY(environment,event_id),FOREIGN KEY(environment,intent_id) REFERENCES bridle.received_intents(environment,id)
);
CREATE TABLE bridle.received_delivery_jobs (
 environment text NOT NULL CHECK(environment='mock'),intent_id uuid NOT NULL,prepared_at timestamptz NOT NULL,
 PRIMARY KEY(environment,intent_id),FOREIGN KEY(environment,intent_id) REFERENCES bridle.received_confirmations(environment,intent_id)
);
CREATE TRIGGER immutable_received_confirmations BEFORE UPDATE OR DELETE ON bridle.received_confirmations FOR EACH ROW EXECUTE FUNCTION bridle.reject_record_change();
CREATE TRIGGER immutable_received_events BEFORE UPDATE OR DELETE ON bridle.received_events FOR EACH ROW EXECUTE FUNCTION bridle.reject_record_change();
CREATE TRIGGER immutable_received_jobs BEFORE UPDATE OR DELETE ON bridle.received_delivery_jobs FOR EACH ROW EXECUTE FUNCTION bridle.reject_record_change();
CREATE FUNCTION bridle.guard_received_intent() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF (NEW.environment,NEW.id,NEW.user_id,NEW.side,NEW.idempotency_key,NEW.setup_hash,NEW.setup,NEW.pair_snapshot,NEW.bank_snapshot,NEW.created_at,NEW.expires_at)
 IS DISTINCT FROM (OLD.environment,OLD.id,OLD.user_id,OLD.side,OLD.idempotency_key,OLD.setup_hash,OLD.setup,OLD.pair_snapshot,OLD.bank_snapshot,OLD.created_at,OLD.expires_at)
 THEN RAISE EXCEPTION 'Received intent setup is immutable' USING ERRCODE='23514'; END IF;
 IF OLD.state='completed' AND (NEW.state,NEW.completed_at,NEW.delivery_reference) IS DISTINCT FROM (OLD.state,OLD.completed_at,OLD.delivery_reference)
 THEN RAISE EXCEPTION 'Confirmed delivery is immutable' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END;$$;
CREATE TRIGGER immutable_received_setup BEFORE UPDATE ON bridle.received_intents FOR EACH ROW EXECUTE FUNCTION bridle.guard_received_intent();
CREATE TRIGGER retain_received_intent BEFORE DELETE ON bridle.received_intents FOR EACH ROW EXECUTE FUNCTION bridle.reject_record_change();
