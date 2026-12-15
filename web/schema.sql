CREATE TABLE IF NOT EXISTS requests (
 id TEXT PRIMARY KEY,
 url TEXT NOT NULL,
 host TEXT NOT NULL,
 note TEXT NOT NULL,
 state TEXT NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','running','failed','ready','published','rejected')),
 created INTEGER NOT NULL DEFAULT (unixepoch()),
 updated INTEGER NOT NULL DEFAULT (unixepoch()),
 report TEXT
);
CREATE INDEX IF NOT EXISTS by_state ON requests(state,updated DESC);
CREATE TABLE IF NOT EXISTS discord_delivery (
 request_id TEXT PRIMARY KEY REFERENCES requests(id) ON DELETE CASCADE,
 attempts INTEGER NOT NULL DEFAULT 0,
 due INTEGER DEFAULT (unixepoch()),
 result TEXT
);
CREATE INDEX IF NOT EXISTS discord_due ON discord_delivery(due) WHERE due IS NOT NULL;
CREATE TABLE IF NOT EXISTS admins (digest TEXT PRIMARY KEY, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS feedback (
 seq INTEGER PRIMARY KEY,
 screen TEXT NOT NULL,
 view TEXT NOT NULL,
 kind TEXT NOT NULL,
 note TEXT NOT NULL,
 created INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS feedback_created ON feedback(created);
