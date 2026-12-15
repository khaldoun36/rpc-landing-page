-- Orders placed on /checkout (written by worker.ts, read by the private orders page).
CREATE TABLE orders (
  reference      TEXT PRIMARY KEY,                 -- "RPC-7K2QF"
  placed_at      TEXT NOT NULL,                    -- ISO 8601, UTC
  name           TEXT NOT NULL,
  phone          TEXT NOT NULL,                    -- +9715XXXXXXXX
  emirate        TEXT NOT NULL,
  area           TEXT NOT NULL,
  building       TEXT NOT NULL,
  unit           TEXT NOT NULL,
  notes          TEXT NOT NULL DEFAULT '',
  product        TEXT NOT NULL,                    -- "Drop 001 (House Blend · 250g)"
  quantity       INTEGER NOT NULL DEFAULT 1,
  total          INTEGER NOT NULL,                 -- fils (1/100 AED)
  payment_status TEXT NOT NULL DEFAULT 'pending',  -- the site can't hear back from Ziina, so nothing updates this yet
  email_status   TEXT NOT NULL DEFAULT 'pending'   -- "sent: <id>" or "failed: <code>" for the notification email
);

CREATE INDEX orders_placed_at ON orders (placed_at DESC);
