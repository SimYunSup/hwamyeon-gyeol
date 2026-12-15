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
CREATE TABLE IF NOT EXISTS admins (digest TEXT PRIMARY KEY, expires INTEGER NOT NULL);
