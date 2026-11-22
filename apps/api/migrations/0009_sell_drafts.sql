CREATE TABLE bridle.sell_drafts (
 environment text NOT NULL,
 id uuid NOT NULL,
 user_id uuid NOT NULL,
 mode text NOT NULL CHECK(mode='mock'),
 revision integer NOT NULL DEFAULT 0 CHECK(revision>=0),
 confirmation_key uuid NOT NULL,
 pair_id text NOT NULL DEFAULT '',
 amount text NOT NULL DEFAULT '',
 bank_account_id uuid,
 quote_id uuid,
 quote_version integer,
 order_id uuid,
 updated_at timestamptz NOT NULL,
 PRIMARY KEY(environment,id),
 UNIQUE(environment,id,user_id),
 FOREIGN KEY(environment,user_id) REFERENCES bridle.auth_users(environment,id),
 FOREIGN KEY(environment,bank_account_id,user_id) REFERENCES bridle.bank_accounts(environment,id,user_id),
 FOREIGN KEY(environment,quote_id,quote_version) REFERENCES bridle.quote_snapshots(environment,id,version),
 FOREIGN KEY(environment,order_id) REFERENCES bridle.orders(environment,id),
 CHECK(environment='mock'),
 CHECK((quote_id IS NULL)=(quote_version IS NULL))
);
CREATE UNIQUE INDEX sell_one_open_draft ON bridle.sell_drafts(environment,user_id) WHERE order_id IS NULL;
CREATE INDEX sell_owner_recent ON bridle.sell_drafts(environment,user_id,updated_at);
CREATE TABLE bridle.sell_quote_links (
 environment text NOT NULL,
 quote_id uuid NOT NULL,
 quote_version integer NOT NULL,
 user_id uuid NOT NULL,
 draft_id uuid NOT NULL,
 draft_revision integer NOT NULL,
 pair_id text NOT NULL,
 price text NOT NULL,
 beneficiary_snapshot jsonb NOT NULL,
 issued_at timestamptz NOT NULL,
 PRIMARY KEY(environment,quote_id,quote_version),
 FOREIGN KEY(environment,quote_id,quote_version) REFERENCES bridle.quote_snapshots(environment,id,version),
 FOREIGN KEY(environment,draft_id,user_id) REFERENCES bridle.sell_drafts(environment,id,user_id),
 CHECK(environment='mock')
);
CREATE TRIGGER immutable_sell_quote_links BEFORE UPDATE OR DELETE ON bridle.sell_quote_links FOR EACH ROW EXECUTE FUNCTION bridle.reject_record_change();
CREATE TABLE bridle.sell_confirmations (
 environment text NOT NULL,
 user_id uuid NOT NULL,
 idempotency_key uuid NOT NULL,
 draft_id uuid NOT NULL,
 draft_revision integer NOT NULL,
 quote_id uuid NOT NULL,
 quote_version integer NOT NULL,
 order_id uuid NOT NULL,
 PRIMARY KEY(environment,user_id,idempotency_key),
 UNIQUE(environment,draft_id),
 FOREIGN KEY(environment,draft_id,user_id) REFERENCES bridle.sell_drafts(environment,id,user_id),
 FOREIGN KEY(environment,order_id) REFERENCES bridle.orders(environment,id),
 CHECK(environment='mock')
);
CREATE TRIGGER immutable_sell_confirmations BEFORE UPDATE OR DELETE ON bridle.sell_confirmations FOR EACH ROW EXECUTE FUNCTION bridle.reject_record_change();

CREATE TABLE bridle.sell_deposit_intents (
 environment text NOT NULL CHECK(environment='mock'),id uuid NOT NULL,user_id uuid NOT NULL,order_id uuid NOT NULL,draft_id uuid NOT NULL,
 mode text NOT NULL CHECK(mode='mock'),status text NOT NULL CHECK(status='prepared'),provider_reference text NOT NULL CHECK(provider_reference LIKE 'fixture:%'),
 asset text NOT NULL,network text NOT NULL,expected jsonb NOT NULL,beneficiary_snapshot jsonb NOT NULL,quote_id uuid NOT NULL,quote_version integer NOT NULL,created_at timestamptz NOT NULL,
 PRIMARY KEY(environment,id),UNIQUE(environment,order_id),UNIQUE(environment,draft_id),UNIQUE(environment,provider_reference),
 FOREIGN KEY(environment,draft_id,user_id) REFERENCES bridle.sell_drafts(environment,id,user_id),
 FOREIGN KEY(environment,order_id) REFERENCES bridle.orders(environment,id),
 FOREIGN KEY(environment,quote_id,quote_version) REFERENCES bridle.quote_snapshots(environment,id,version)
);
CREATE TRIGGER immutable_sell_intents BEFORE UPDATE OR DELETE ON bridle.sell_deposit_intents FOR EACH ROW EXECUTE FUNCTION bridle.reject_record_change();
CREATE FUNCTION bridle.guard_sell_draft() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF (NEW.environment,NEW.id,NEW.user_id,NEW.mode,NEW.confirmation_key) IS DISTINCT FROM (OLD.environment,OLD.id,OLD.user_id,OLD.mode,OLD.confirmation_key)
 OR (OLD.order_id IS NOT NULL AND NEW IS DISTINCT FROM OLD) THEN RAISE EXCEPTION 'Sell draft identity and accepted terms are immutable' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END;
$$;
CREATE TRIGGER immutable_accepted_sell_draft BEFORE UPDATE ON bridle.sell_drafts FOR EACH ROW EXECUTE FUNCTION bridle.guard_sell_draft();
CREATE TRIGGER retain_sell_draft BEFORE DELETE ON bridle.sell_drafts FOR EACH ROW EXECUTE FUNCTION bridle.reject_record_change();
