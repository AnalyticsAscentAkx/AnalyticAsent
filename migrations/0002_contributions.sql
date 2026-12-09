-- Opt-in Afterlabel contributions: the charge lines of a report the visitor chose to send, one row per request
-- (a large report arrives as several chunks sharing contribution_id). Apply with:
--   npx wrangler d1 migrations apply afterlabel --remote
-- lines_json holds only the allowlisted fields; tracking numbers, references and invoice numbers are one-way codes
-- made with a salt the browser never sends. No IP address, user agent or visitor id is stored.

CREATE TABLE IF NOT EXISTS contributions (
  id INTEGER PRIMARY KEY,
  contribution_id TEXT NOT NULL,
  received_at TEXT NOT NULL,
  chunk INTEGER NOT NULL,
  source TEXT NOT NULL,
  consent_version TEXT NOT NULL,
  -- The afterlabel engine commit the site was built with, or ''.
  engine TEXT NOT NULL DEFAULT '',
  line_count INTEGER NOT NULL,
  lines_json TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS contributions_received ON contributions (received_at);
