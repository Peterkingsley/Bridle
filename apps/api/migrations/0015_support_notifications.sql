CREATE TABLE bridle.support_requests (
  environment text NOT NULL REFERENCES bridle.environment_binding(environment),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  topic text NOT NULL CHECK (topic IN ('trade','account','verification','bank','security','other')),
  message text NOT NULL CHECK (length(btrim(message)) BETWEEN 1 AND 2000),
  order_id uuid,
  idempotency_key text NOT NULL CHECK (length(idempotency_key) BETWEEN 16 AND 128),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','closed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (environment,id),
  UNIQUE (environment,user_id,idempotency_key),
  FOREIGN KEY (environment,user_id) REFERENCES bridle.auth_users(environment,id),
  FOREIGN KEY (environment,order_id) REFERENCES bridle.orders(environment,id)
);
CREATE INDEX support_requests_owner_created_idx ON bridle.support_requests(environment,user_id,created_at DESC);

CREATE TABLE bridle.notification_events (
  environment text NOT NULL REFERENCES bridle.environment_binding(environment),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  category text NOT NULL CHECK (category IN ('transaction','product','marketing','security')),
  event_key text NOT NULL CHECK (length(event_key) BETWEEN 1 AND 160),
  title text NOT NULL CHECK (length(title) BETWEEN 1 AND 120),
  body text NOT NULL CHECK (length(body) BETWEEN 1 AND 500),
  deep_link text,
  state text NOT NULL DEFAULT 'pending' CHECK (state IN ('pending','suppressed','mock_delivered','failed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (environment,id),
  UNIQUE (environment,user_id,event_key),
  FOREIGN KEY (environment,user_id) REFERENCES bridle.auth_users(environment,id)
);
CREATE INDEX notification_events_owner_created_idx ON bridle.notification_events(environment,user_id,created_at DESC);
