-- Only opaque ids, public encryption parameters and authenticated ciphertext.
CREATE TABLE IF NOT EXISTS be_quote_messages (
  id TEXT PRIMARY KEY,
  payload TEXT NOT NULL,
  expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS be_quote_expiry ON be_quote_messages(expires);
CREATE TABLE IF NOT EXISTS be_quote_limits (
  bucket TEXT PRIMARY KEY, attempts INTEGER NOT NULL, expires INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS be_quote_settings (
  id INTEGER PRIMARY KEY CHECK(id=1), ready INTEGER NOT NULL DEFAULT 0
);
INSERT OR IGNORE INTO be_quote_settings(id, ready) VALUES (1, 0);
-- Only a verified Web3Forms test can activate the matching encrypted access key.
CREATE TABLE IF NOT EXISTS be_quote_web3forms (
  id INTEGER PRIMARY KEY CHECK(id=1),
  test_id TEXT NOT NULL,
  wrapped TEXT NOT NULL,
  confirmed INTEGER NOT NULL DEFAULT 0
);
