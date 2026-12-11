CREATE TABLE IF NOT EXISTS player_saves (
  player_id TEXT PRIMARY KEY NOT NULL,
  save_json TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
