CREATE TABLE bridle.buy_funding (
 environment text NOT NULL,
 order_id uuid NOT NULL,
 mode text NOT NULL CHECK(mode='mock'),
 instructions jsonb NOT NULL CHECK(instructions->>'mode'='mock' AND instructions->>'accountNumber' LIKE 'TEST-ONLY-%'),
 reported_at timestamptz,
 exception text,
 collection_reference text,
 collection_entry_id uuid,
 delivery_entry_id uuid,
 receipt jsonb,
 reconciled_at timestamptz,
 PRIMARY KEY(environment,order_id),
 FOREIGN KEY(environment,order_id) REFERENCES bridle.orders(environment,id),
 UNIQUE(environment,collection_reference),
 CHECK(environment='mock')
);
CREATE FUNCTION bridle.guard_buy_funding() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NEW.environment IS DISTINCT FROM OLD.environment OR NEW.order_id IS DISTINCT FROM OLD.order_id
   OR NEW.instructions IS DISTINCT FROM OLD.instructions
   OR (OLD.receipt IS NOT NULL AND NEW.receipt IS DISTINCT FROM OLD.receipt)
   OR (OLD.collection_reference IS NOT NULL AND NEW.collection_reference IS DISTINCT FROM OLD.collection_reference)
   OR (OLD.collection_entry_id IS NOT NULL AND NEW.collection_entry_id IS DISTINCT FROM OLD.collection_entry_id)
   OR (OLD.delivery_entry_id IS NOT NULL AND NEW.delivery_entry_id IS DISTINCT FROM OLD.delivery_entry_id) THEN
  RAISE EXCEPTION 'Funding evidence cannot be rewritten' USING ERRCODE='23514';
 END IF;
 RETURN NEW;
END;
$$;
CREATE TRIGGER retain_buy_funding_evidence BEFORE UPDATE ON bridle.buy_funding FOR EACH ROW EXECUTE FUNCTION bridle.guard_buy_funding();
CREATE TRIGGER retain_buy_funding BEFORE DELETE ON bridle.buy_funding FOR EACH ROW EXECUTE FUNCTION bridle.reject_record_change();
CREATE TABLE bridle.funding_inbox (
 environment text NOT NULL REFERENCES bridle.environment_binding(environment),
 event_id uuid NOT NULL,
 payload_hash text NOT NULL,
 payload jsonb NOT NULL,
 source text NOT NULL CHECK(source IN ('webhook','reconciliation')),
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','deferred','processed','ignored','review')),
 attempts integer NOT NULL DEFAULT 0,
 retry_at timestamptz NOT NULL,
 received_at timestamptz NOT NULL,
 PRIMARY KEY(environment,event_id),CHECK(environment='mock')
);
CREATE FUNCTION bridle.guard_funding_event() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF (NEW.environment,NEW.event_id,NEW.payload_hash,NEW.payload,NEW.source,NEW.received_at) IS DISTINCT FROM (OLD.environment,OLD.event_id,OLD.payload_hash,OLD.payload,OLD.source,OLD.received_at) THEN
  RAISE EXCEPTION 'Funding event identity cannot change' USING ERRCODE='23514';
 END IF;RETURN NEW;
END;
$$;
CREATE TRIGGER immutable_funding_event BEFORE UPDATE ON bridle.funding_inbox FOR EACH ROW EXECUTE FUNCTION bridle.guard_funding_event();
CREATE TRIGGER retain_funding_event BEFORE DELETE ON bridle.funding_inbox FOR EACH ROW EXECUTE FUNCTION bridle.reject_record_change();
CREATE TABLE bridle.funding_outbox (
 environment text NOT NULL,
 id uuid NOT NULL,
 order_id uuid NOT NULL,
 kind text NOT NULL,
 cause text NOT NULL,
 recorded_at timestamptz NOT NULL,
 PRIMARY KEY(environment,id),UNIQUE(environment,order_id,kind,cause),
 FOREIGN KEY(environment,order_id) REFERENCES bridle.orders(environment,id),CHECK(environment='mock')
);
CREATE TRIGGER immutable_funding_outbox BEFORE UPDATE OR DELETE ON bridle.funding_outbox FOR EACH ROW EXECUTE FUNCTION bridle.reject_record_change();
CREATE TABLE bridle.delivery_jobs (
 environment text NOT NULL,
 id uuid NOT NULL,
 order_id uuid NOT NULL,
 command jsonb NOT NULL,
 command_hash text NOT NULL,
 state text NOT NULL DEFAULT 'ready' CHECK(state IN ('ready','dispatching','unknown','submitted','completed','failed','review')),
 attempts integer NOT NULL DEFAULT 0,
 checks integer NOT NULL DEFAULT 0,
 claim_token uuid,
 lease_until timestamptz,
 provider_reference text,
 reconciled_at timestamptz,
 PRIMARY KEY(environment,id),UNIQUE(environment,order_id),UNIQUE(environment,provider_reference),
 FOREIGN KEY(environment,order_id) REFERENCES bridle.orders(environment,id),CHECK(environment='mock')
);
CREATE FUNCTION bridle.guard_delivery_command() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF (NEW.environment,NEW.id,NEW.order_id,NEW.command,NEW.command_hash) IS DISTINCT FROM (OLD.environment,OLD.id,OLD.order_id,OLD.command,OLD.command_hash)
  OR (OLD.provider_reference IS NOT NULL AND NEW.provider_reference IS DISTINCT FROM OLD.provider_reference) THEN
  RAISE EXCEPTION 'Delivery command identity cannot change' USING ERRCODE='23514';
 END IF;RETURN NEW;
END;
$$;
CREATE TRIGGER immutable_delivery_command BEFORE UPDATE ON bridle.delivery_jobs FOR EACH ROW EXECUTE FUNCTION bridle.guard_delivery_command();
CREATE TRIGGER retain_delivery_job BEFORE DELETE ON bridle.delivery_jobs FOR EACH ROW EXECUTE FUNCTION bridle.reject_record_change();
-- Private deterministic provider records simulate external idempotency and authenticated lookup.
CREATE TABLE bridle.fixture_collection_records (
 environment text NOT NULL CHECK(environment='mock'),instruction_id uuid NOT NULL,event jsonb NOT NULL,
 PRIMARY KEY(environment,instruction_id)
);
CREATE TABLE bridle.fixture_delivery_records (
 environment text NOT NULL CHECK(environment='mock'),command_id uuid NOT NULL,command_hash text NOT NULL,
 provider_reference text NOT NULL,event jsonb,PRIMARY KEY(environment,command_id),UNIQUE(environment,provider_reference)
);
CREATE INDEX pending_funding_events ON bridle.funding_inbox(environment,status,retry_at);
CREATE INDEX pending_delivery_jobs ON bridle.delivery_jobs(environment,state,lease_until);
