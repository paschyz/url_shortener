-- Migration number: 0001 	 Initial schema

CREATE TABLE links (
  code        TEXT PRIMARY KEY,
  url         TEXT NOT NULL,
  visitor_id  TEXT NOT NULL,
  created_at  INTEGER NOT NULL -- milliseconds since epoch
);

CREATE INDEX idx_links_visitor ON links (visitor_id, created_at DESC);
