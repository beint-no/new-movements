-- Self-service recycling: several pairs per submission, AI photo check, ReAI return label,
-- tracking and a discount code that is issued only after the carrier has scanned the parcel.

ALTER TABLE recycling_submissions ADD COLUMN phone TEXT;
ALTER TABLE recycling_submissions ADD COLUMN pair_count INTEGER NOT NULL DEFAULT 1;
ALTER TABLE recycling_submissions ADD COLUMN pairs_json TEXT;
ALTER TABLE recycling_submissions ADD COLUMN access_key_hash TEXT;
ALTER TABLE recycling_submissions ADD COLUMN ai_verdict TEXT;
ALTER TABLE recycling_submissions ADD COLUMN ai_note TEXT;
ALTER TABLE recycling_submissions ADD COLUMN label_request_id TEXT;
ALTER TABLE recycling_submissions ADD COLUMN label_print_code TEXT;
ALTER TABLE recycling_submissions ADD COLUMN return_label_format TEXT;
ALTER TABLE recycling_submissions ADD COLUMN customs_invoice_available INTEGER NOT NULL DEFAULT 0;
ALTER TABLE recycling_submissions ADD COLUMN tracking_status TEXT;
ALTER TABLE recycling_submissions ADD COLUMN tracking_checked_at TEXT;
ALTER TABLE recycling_submissions ADD COLUMN label_error TEXT;
-- The customer's status-page key, so emails sent later (code after scan) can link to the case.
ALTER TABLE recycling_submissions ADD COLUMN access_key TEXT;
ALTER TABLE recycling_submissions ADD COLUMN label_email_sent_at TEXT;
ALTER TABLE recycling_submissions ADD COLUMN code_email_sent_at TEXT;

CREATE TABLE IF NOT EXISTS recycling_photos (
  submission_id TEXT NOT NULL REFERENCES recycling_submissions(id) ON DELETE CASCADE,
  pair_index INTEGER NOT NULL,
  model TEXT NOT NULL,
  photo_mime TEXT NOT NULL,
  photo_bytes BLOB NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (submission_id, pair_index)
);

CREATE INDEX IF NOT EXISTS idx_recycling_submissions_label_open
  ON recycling_submissions (status, tracking_checked_at)
  WHERE status = 'label_issued';
