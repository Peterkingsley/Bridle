ALTER TABLE bridle.bank_accounts ADD UNIQUE(environment,id,user_id);
CREATE TABLE bridle.buy_drafts (
 environment text NOT NULL,
 id uuid NOT NULL,
 user_id uuid NOT NULL,
 mode text NOT NULL CHECK(mode='mock'),
 revision integer NOT NULL DEFAULT 0 CHECK(revision>=0),
 confirmation_key uuid NOT NULL,
 pair_id text NOT NULL DEFAULT '',
 amount text NOT NULL DEFAULT '',
 address text NOT NULL DEFAULT '' CHECK(address='' OR address LIKE 'TEST-ONLY:%'),
 destination_tag text NOT NULL DEFAULT '',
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
CREATE UNIQUE INDEX buy_one_open_draft ON bridle.buy_drafts(environment,user_id) WHERE order_id IS NULL;
CREATE INDEX buy_owner_recent ON bridle.buy_drafts(environment,user_id,updated_at);
CREATE TABLE bridle.buy_quote_links (
 environment text NOT NULL,
 quote_id uuid NOT NULL,
 quote_version integer NOT NULL,
 user_id uuid NOT NULL,
 draft_id uuid NOT NULL,
 draft_revision integer NOT NULL,
 pair_id text NOT NULL,
 price text NOT NULL,
 issued_at timestamptz NOT NULL,
 PRIMARY KEY(environment,quote_id,quote_version),
 FOREIGN KEY(environment,quote_id,quote_version) REFERENCES bridle.quote_snapshots(environment,id,version),
 FOREIGN KEY(environment,draft_id,user_id) REFERENCES bridle.buy_drafts(environment,id,user_id),
 CHECK(environment='mock')
);
CREATE TRIGGER immutable_buy_quote_links BEFORE UPDATE OR DELETE ON bridle.buy_quote_links FOR EACH ROW EXECUTE FUNCTION bridle.reject_record_change();
CREATE TABLE bridle.buy_confirmations (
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
 FOREIGN KEY(environment,draft_id,user_id) REFERENCES bridle.buy_drafts(environment,id,user_id),
 FOREIGN KEY(environment,order_id) REFERENCES bridle.orders(environment,id),
 CHECK(environment='mock')
);
CREATE TRIGGER immutable_buy_confirmations BEFORE UPDATE OR DELETE ON bridle.buy_confirmations FOR EACH ROW EXECUTE FUNCTION bridle.reject_record_change();
