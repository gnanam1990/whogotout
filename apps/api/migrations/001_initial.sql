CREATE TABLE IF NOT EXISTS cases (
  case_id text PRIMARY KEY,
  payload_hash text NOT NULL,
  idempotency_key text,
  mint text NOT NULL,
  source_time timestamptz NOT NULL,
  source_url text,
  verification_type text NOT NULL,
  status text NOT NULL,
  coverage_notes jsonb NOT NULL,
  report_ids jsonb NOT NULL,
  created_at timestamptz NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS cases_idempotency_key_unique
  ON cases (idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE TABLE IF NOT EXISTS reports (
  report_id text PRIMARY KEY,
  case_id text NOT NULL REFERENCES cases(case_id),
  report_json jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS corrections (
  correction_id text PRIMARY KEY,
  report_id text NOT NULL REFERENCES reports(report_id),
  reason text NOT NULL,
  evidence_reference text NOT NULL,
  status text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
