ALTER TABLE bridle.environment_binding ADD UNIQUE (environment);

CREATE TABLE bridle.monetary_units (
  environment text NOT NULL REFERENCES bridle.environment_binding (environment),
  id text NOT NULL CHECK (id ~ '^[A-Za-z0-9:_-]{1,80}$'),
  scale integer NOT NULL CHECK (scale BETWEEN 0 AND 30),
  PRIMARY KEY (environment, id)
);

CREATE FUNCTION bridle.reject_record_change() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION '% records are immutable', TG_TABLE_NAME USING ERRCODE = '23514';
END;
$$;

CREATE TRIGGER immutable_monetary_units BEFORE UPDATE OR DELETE ON bridle.monetary_units
FOR EACH ROW EXECUTE FUNCTION bridle.reject_record_change();

CREATE FUNCTION bridle.valid_money(environment_id text, amount jsonb) RETURNS boolean
LANGUAGE sql STABLE AS $$
  SELECT COALESCE(
    jsonb_typeof(amount->'minorUnits') = 'string'
    AND amount->>'minorUnits' ~ '^(0|[1-9][0-9]{0,77})$'
    AND jsonb_typeof(amount#>'{unit,scale}') = 'number'
    AND EXISTS (
      SELECT 1 FROM bridle.monetary_units u
      WHERE u.environment = environment_id AND u.id = amount#>>'{unit,id}'
        AND u.scale::text = amount#>>'{unit,scale}'
    ), false
  );
$$;

CREATE TABLE bridle.quote_snapshots (
  environment text NOT NULL REFERENCES bridle.environment_binding (environment),
  id uuid NOT NULL,
  version integer NOT NULL CHECK (version > 0),
  user_id text NOT NULL CHECK (btrim(user_id) <> ''),
  side text NOT NULL CHECK (side IN ('buy', 'sell')),
  correlation_id uuid NOT NULL,
  fee_schedule_version text NOT NULL CHECK (btrim(fee_schedule_version) <> ''),
  principal jsonb NOT NULL,
  gross_proceeds jsonb NOT NULL,
  fees jsonb NOT NULL CHECK (jsonb_typeof(fees) = 'array'),
  spread jsonb NOT NULL,
  net_proceeds jsonb NOT NULL,
  provider text,
  provider_quote_id text,
  expires_at timestamptz NOT NULL,
  PRIMARY KEY (environment, id, version),
  UNIQUE (environment, id, version, user_id, side, correlation_id),
  CHECK ((provider IS NULL AND provider_quote_id IS NULL)
      OR (COALESCE(btrim(provider), '') <> '' AND COALESCE(btrim(provider_quote_id), '') <> '')),
  CHECK (bridle.valid_money(environment, principal) AND principal->>'minorUnits' <> '0'),
  CHECK (bridle.valid_money(environment, gross_proceeds) AND gross_proceeds->>'minorUnits' <> '0'),
  CHECK (bridle.valid_money(environment, spread)),
  CHECK (bridle.valid_money(environment, net_proceeds) AND net_proceeds->>'minorUnits' <> '0')
);

CREATE FUNCTION bridle.validate_quote() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  fee jsonb;
  deductions numeric;
BEGIN
  IF NOT bridle.valid_money(NEW.environment, NEW.gross_proceeds)
      OR NOT bridle.valid_money(NEW.environment, NEW.net_proceeds)
      OR NOT bridle.valid_money(NEW.environment, NEW.spread)
      OR jsonb_typeof(NEW.fees) <> 'array' THEN
    RAISE EXCEPTION 'Invalid quote amounts' USING ERRCODE = '23514';
  END IF;
  IF NEW.principal#>>'{unit,id}' = NEW.gross_proceeds#>>'{unit,id}'
      OR NEW.net_proceeds->'unit' <> NEW.gross_proceeds->'unit'
      OR NEW.spread->'unit' <> NEW.gross_proceeds->'unit' THEN
    RAISE EXCEPTION 'Invalid quote units' USING ERRCODE = '23514';
  END IF;
  deductions := (NEW.spread->>'minorUnits')::numeric;
  FOR fee IN SELECT value FROM jsonb_array_elements(NEW.fees) LOOP
    IF NOT bridle.valid_money(NEW.environment, fee) OR fee->'unit' <> NEW.gross_proceeds->'unit' THEN
      RAISE EXCEPTION 'Invalid quote fee' USING ERRCODE = '23514';
    END IF;
    deductions := deductions + (fee->>'minorUnits')::numeric;
  END LOOP;
  IF (NEW.gross_proceeds->>'minorUnits')::numeric - deductions <> (NEW.net_proceeds->>'minorUnits')::numeric THEN
    RAISE EXCEPTION 'Quote proceeds do not reconcile' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER validate_quote BEFORE INSERT ON bridle.quote_snapshots
FOR EACH ROW EXECUTE FUNCTION bridle.validate_quote();
CREATE TRIGGER immutable_quotes BEFORE UPDATE OR DELETE ON bridle.quote_snapshots
FOR EACH ROW EXECUTE FUNCTION bridle.reject_record_change();

CREATE TABLE bridle.orders (
  environment text NOT NULL REFERENCES bridle.environment_binding (environment),
  id uuid NOT NULL,
  user_id text NOT NULL,
  side text NOT NULL CHECK (side IN ('buy', 'sell')),
  correlation_id uuid NOT NULL,
  quote_id uuid NOT NULL,
  quote_version integer NOT NULL,
  status text NOT NULL DEFAULT 'draft',
  revision integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  cause text NOT NULL CHECK (btrim(cause) <> ''),
  PRIMARY KEY (environment, id),
  UNIQUE (environment, quote_id),
  UNIQUE (environment, id, correlation_id),
  FOREIGN KEY (environment, quote_id, quote_version, user_id, side, correlation_id)
    REFERENCES bridle.quote_snapshots (environment, id, version, user_id, side, correlation_id)
);

CREATE TABLE bridle.order_audit (
  environment text NOT NULL,
  order_id uuid NOT NULL,
  correlation_id uuid NOT NULL,
  revision integer NOT NULL,
  previous_status text,
  status text NOT NULL,
  cause text NOT NULL,
  recorded_at timestamptz NOT NULL,
  PRIMARY KEY (environment, order_id, revision),
  FOREIGN KEY (environment, order_id, correlation_id) REFERENCES bridle.orders (environment, id, correlation_id)
);

CREATE FUNCTION bridle.guard_order() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.status <> 'draft' OR NEW.revision <> 0 THEN
      RAISE EXCEPTION 'Orders start as drafts' USING ERRCODE = '23514';
    END IF;
  ELSE
    IF (NEW.environment, NEW.id, NEW.user_id, NEW.side, NEW.correlation_id, NEW.quote_id, NEW.quote_version)
        IS DISTINCT FROM (OLD.environment, OLD.id, OLD.user_id, OLD.side, OLD.correlation_id, OLD.quote_id, OLD.quote_version)
        OR NEW.revision <> OLD.revision + 1 THEN
      RAISE EXCEPTION 'Order identity or revision changed unexpectedly' USING ERRCODE = '23514';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM (VALUES
        ('buy', 'draft', 'awaiting_fiat'), ('buy', 'awaiting_fiat', 'fiat_confirmed'),
        ('buy', 'fiat_confirmed', 'crypto_delivery'), ('buy', 'crypto_delivery', 'completed'),
        ('sell', 'draft', 'awaiting_crypto'), ('sell', 'awaiting_crypto', 'crypto_confirmed'),
        ('sell', 'crypto_confirmed', 'converting'), ('sell', 'converting', 'fiat_payout'),
        ('sell', 'fiat_payout', 'completed'),
        ('both', 'draft', 'expired'), ('both', 'awaiting_fiat', 'expired'), ('both', 'awaiting_crypto', 'expired'),
        ('both', 'expired', 'under_review'), ('both', 'awaiting_fiat', 'under_review'),
        ('both', 'awaiting_crypto', 'under_review'), ('both', 'fiat_confirmed', 'under_review'),
        ('both', 'crypto_confirmed', 'under_review'), ('both', 'converting', 'under_review'),
        ('both', 'crypto_delivery', 'under_review'), ('both', 'fiat_payout', 'under_review'),
        ('both', 'draft', 'failed'), ('both', 'under_review', 'failed'),
        ('buy', 'under_review', 'fiat_confirmed'), ('buy', 'under_review', 'crypto_delivery'),
        ('sell', 'under_review', 'crypto_confirmed'), ('sell', 'under_review', 'converting'),
        ('sell', 'under_review', 'fiat_payout')
      ) AS allowed(side, source, destination)
      WHERE allowed.side IN ('both', NEW.side) AND source = OLD.status AND destination = NEW.status
    ) THEN
      RAISE EXCEPTION 'Invalid order transition' USING ERRCODE = '23514';
    END IF;
    IF OLD.status = 'draft' AND NEW.status IN ('awaiting_fiat', 'awaiting_crypto') AND NOT EXISTS (
      SELECT 1 FROM bridle.quote_snapshots q WHERE q.environment = NEW.environment
        AND q.id = NEW.quote_id AND q.version = NEW.quote_version AND q.expires_at > clock_timestamp()
    ) THEN
      RAISE EXCEPTION 'Order quote expired' USING ERRCODE = '23514';
    END IF;
  END IF;
  NEW.updated_at := clock_timestamp();
  RETURN NEW;
END;
$$;

CREATE FUNCTION bridle.audit_order() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO bridle.order_audit VALUES (
    NEW.environment, NEW.id, NEW.correlation_id, NEW.revision,
    CASE WHEN TG_OP = 'UPDATE' THEN OLD.status END, NEW.status, NEW.cause, NEW.updated_at
  );
  RETURN NEW;
END;
$$;

CREATE TRIGGER guard_order BEFORE INSERT OR UPDATE ON bridle.orders
FOR EACH ROW EXECUTE FUNCTION bridle.guard_order();
CREATE TRIGGER audit_order AFTER INSERT OR UPDATE ON bridle.orders
FOR EACH ROW EXECUTE FUNCTION bridle.audit_order();
CREATE TRIGGER retain_orders BEFORE DELETE ON bridle.orders
FOR EACH ROW EXECUTE FUNCTION bridle.reject_record_change();
CREATE TRIGGER immutable_order_audit BEFORE UPDATE OR DELETE ON bridle.order_audit
FOR EACH ROW EXECUTE FUNCTION bridle.reject_record_change();
CREATE INDEX orders_by_owner ON bridle.orders (environment, user_id, id);

-- Each journal entry and its complete posting set are written as one immutable row.
CREATE TABLE bridle.journal_entries (
  environment text NOT NULL,
  id uuid NOT NULL,
  order_id uuid NOT NULL,
  correlation_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('principal', 'fee', 'spread', 'settlement', 'hold', 'release', 'conversion', 'compensation')),
  postings jsonb NOT NULL CHECK (jsonb_typeof(postings) = 'array'),
  conversion_id uuid,
  reverses_entry_id uuid,
  recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (environment, id),
  UNIQUE (environment, order_id, id),
  UNIQUE (environment, reverses_entry_id),
  UNIQUE (environment, conversion_id),
  FOREIGN KEY (environment, order_id, correlation_id) REFERENCES bridle.orders (environment, id, correlation_id),
  FOREIGN KEY (environment, order_id, reverses_entry_id) REFERENCES bridle.journal_entries (environment, order_id, id),
  CHECK ((kind = 'conversion') = (conversion_id IS NOT NULL)),
  CHECK ((kind = 'compensation') = (reverses_entry_id IS NOT NULL)),
  CHECK (id IS DISTINCT FROM reverses_entry_id)
);

CREATE FUNCTION bridle.validate_journal_entry() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  original jsonb;
  unit_count integer;
BEGIN
  IF jsonb_typeof(NEW.postings) <> 'array' OR jsonb_array_length(NEW.postings) < 2 OR EXISTS (
    SELECT 1 FROM jsonb_array_elements(NEW.postings) AS posting
    WHERE NOT COALESCE(
      jsonb_typeof(posting->'accountId') = 'string' AND btrim(posting->>'accountId') <> ''
      AND posting->>'direction' IN ('debit', 'credit')
      AND bridle.valid_money(NEW.environment, posting->'amount')
      AND posting#>>'{amount,minorUnits}' <> '0', false)
  ) THEN
    RAISE EXCEPTION 'Invalid journal postings' USING ERRCODE = '23514';
  END IF;
  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(NEW.postings) AS posting
    GROUP BY posting#>>'{amount,unit,id}'
    HAVING count(DISTINCT posting->>'accountId') < 2 OR
      sum((posting#>>'{amount,minorUnits}')::numeric *
        CASE posting->>'direction' WHEN 'debit' THEN 1 ELSE -1 END) <> 0
  ) THEN
    RAISE EXCEPTION 'Journal postings must balance within each monetary unit across accounts' USING ERRCODE = '23514';
  END IF;
  SELECT count(DISTINCT posting#>>'{amount,unit,id}') INTO unit_count
    FROM jsonb_array_elements(NEW.postings) AS posting;
  IF (NEW.kind = 'conversion' AND unit_count <> 2)
      OR (NEW.kind NOT IN ('conversion', 'compensation') AND unit_count <> 1) THEN
    RAISE EXCEPTION 'Invalid journal units for entry kind' USING ERRCODE = '23514';
  END IF;
  IF NEW.kind = 'compensation' THEN
    SELECT j.postings INTO original FROM bridle.journal_entries j WHERE
      j.environment = NEW.environment AND j.order_id = NEW.order_id
      AND j.id = NEW.reverses_entry_id AND j.kind <> 'compensation';
    IF original IS NULL OR jsonb_array_length(original) <> jsonb_array_length(NEW.postings) OR EXISTS (
      SELECT posting->>'accountId', posting->'amount',
        CASE posting->>'direction' WHEN 'debit' THEN 'credit' ELSE 'debit' END
      FROM jsonb_array_elements(original) AS posting
      EXCEPT ALL
      SELECT posting->>'accountId', posting->'amount', posting->>'direction'
      FROM jsonb_array_elements(NEW.postings) AS posting
    ) THEN
      RAISE EXCEPTION 'Compensation must reverse the original postings' USING ERRCODE = '23514';
    END IF;
  END IF;
  NEW.recorded_at := clock_timestamp();
  RETURN NEW;
END;
$$;

CREATE TRIGGER validate_journal BEFORE INSERT ON bridle.journal_entries
FOR EACH ROW EXECUTE FUNCTION bridle.validate_journal_entry();
CREATE TRIGGER immutable_journal BEFORE UPDATE OR DELETE ON bridle.journal_entries
FOR EACH ROW EXECUTE FUNCTION bridle.reject_record_change();
