-- Approved 19 November 2026. Metadata only; no identity artifacts.
ALTER TABLE bridle.kyc_sessions ADD COLUMN issued_at timestamptz;
UPDATE bridle.kyc_sessions SET issued_at=updated_at;
ALTER TABLE bridle.kyc_sessions ALTER COLUMN issued_at SET NOT NULL;
ALTER TABLE bridle.kyc_sessions ADD COLUMN submitted_at timestamptz;
-- Older fixture rows did not record submission times. Do not invent them.
CREATE INDEX kyc_issued_window ON bridle.kyc_sessions(environment,user_id,issued_at);
CREATE INDEX kyc_submitted_window ON bridle.kyc_sessions(environment,user_id,submitted_at) WHERE submitted_at IS NOT NULL;

CREATE FUNCTION bridle.preserve_kyc_attempt_times() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.issued_at IS DISTINCT FROM OLD.issued_at OR
    (OLD.submitted_at IS NOT NULL AND NEW.submitted_at IS DISTINCT FROM OLD.submitted_at) THEN
    RAISE EXCEPTION 'Verification attempt times cannot be rewritten' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER preserve_kyc_attempt_times BEFORE UPDATE ON bridle.kyc_sessions
FOR EACH ROW EXECUTE FUNCTION bridle.preserve_kyc_attempt_times();
