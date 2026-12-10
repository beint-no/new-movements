-- Initial schema for New Movements recycling programme & internal admin workflows.
-- Applied via `npm run db:migrate:local` / `npm run db:migrate:remote`.

CREATE TABLE IF NOT EXISTS recycling_submissions (
  id TEXT PRIMARY KEY,
  reference TEXT UNIQUE NOT NULL,
  status TEXT NOT NULL DEFAULT 'submitted' CHECK (
    status IN (
      'submitted',
      'photo_verified',
      'photo_rejected',
      'label_issued',
      'shipped',
      'received',
      'completed',
      'expired',
      'cancelled'
    )
  ),
  model TEXT NOT NULL,
  size TEXT,
  locale TEXT NOT NULL DEFAULT 'en',
  customer_name TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  address_line1 TEXT NOT NULL,
  address_line2 TEXT,
  postal_code TEXT NOT NULL,
  city TEXT NOT NULL,
  country_code TEXT NOT NULL,
  photo_mime TEXT,
  photo_bytes BLOB,
  photo_verified INTEGER NOT NULL DEFAULT 0 CHECK (photo_verified IN (0, 1)),
  photo_verification_note TEXT,
  discount_code TEXT UNIQUE,
  reai_discount_id TEXT,
  discount_percentage INTEGER,
  discount_expires_at TEXT,
  discount_disabled_at TEXT,
  reai_order_id INTEGER,
  reai_shipment_id INTEGER,
  carrier TEXT,
  tracking_number TEXT,
  label_url TEXT,
  scan_deadline_at TEXT,
  parcel_scanned_at TEXT,
  staff_notes TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_recycling_submissions_status_created
  ON recycling_submissions (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_recycling_submissions_email
  ON recycling_submissions (customer_email);

CREATE INDEX IF NOT EXISTS idx_recycling_submissions_overdue_scan
  ON recycling_submissions (scan_deadline_at)
  WHERE parcel_scanned_at IS NULL AND discount_disabled_at IS NULL;

CREATE TABLE IF NOT EXISTS recycling_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  submission_id TEXT NOT NULL REFERENCES recycling_submissions(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  actor TEXT NOT NULL,
  payload_json TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_recycling_events_submission_created
  ON recycling_events (submission_id, created_at DESC);
