ALTER TABLE bridle.auth_challenges DROP CONSTRAINT auth_challenges_purpose_check;
ALTER TABLE bridle.auth_challenges ADD CONSTRAINT auth_challenges_purpose_check
  CHECK (purpose IN ('password_reset','login_second_factor','security_change'));
