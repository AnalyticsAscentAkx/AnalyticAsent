-- Where signups, enquiries and the cookie-free counts are kept: Cloudflare D1 "afterlabel" (Western Europe).
-- Apply with: npx wrangler d1 migrations apply afterlabel --remote
-- No IP address, user agent or visitor id is stored anywhere here.

CREATE TABLE IF NOT EXISTS waitlist (
  id INTEGER PRIMARY KEY,
  received_at TEXT NOT NULL,
  email TEXT NOT NULL,
  store TEXT NOT NULL DEFAULT '',
  parcels TEXT NOT NULL DEFAULT '',
  carrier TEXT NOT NULL DEFAULT '',
  plan TEXT NOT NULL,
  offer TEXT NOT NULL DEFAULT '',
  -- The five summary figures from the visitor's own report, as JSON, or NULL.
  stats TEXT,
  page TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS enquiries (
  id INTEGER PRIMARY KEY,
  received_at TEXT NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  company TEXT NOT NULL DEFAULT '',
  topic TEXT NOT NULL DEFAULT '',
  message TEXT NOT NULL
);

-- One row per counted event: the UTC day, the event, and the plan and carrier where the event has them.
CREATE TABLE IF NOT EXISTS counts (
  id INTEGER PRIMARY KEY,
  day TEXT NOT NULL,
  event TEXT NOT NULL,
  plan TEXT NOT NULL DEFAULT '',
  carrier TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS counts_day_event ON counts (day, event);
