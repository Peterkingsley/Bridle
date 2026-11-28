CREATE TABLE bridle.profile_preferences (
  environment text NOT NULL REFERENCES bridle.environment_binding(environment),
  user_id uuid NOT NULL,
  display_name text NOT NULL CHECK (length(btrim(display_name)) BETWEEN 1 AND 60),
  marketing_notifications boolean NOT NULL DEFAULT true,
  transaction_notifications boolean NOT NULL DEFAULT true,
  product_notifications boolean NOT NULL DEFAULT false,
  appearance text NOT NULL DEFAULT 'system' CHECK (appearance IN ('system','light','dark')),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (environment,user_id),
  FOREIGN KEY (environment,user_id) REFERENCES bridle.auth_users(environment,id)
);
