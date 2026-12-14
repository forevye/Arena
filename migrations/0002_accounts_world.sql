-- 0002: hesap, oturum, giriş sınırı, arazi koordinatı, koruma, saldırı kaydı ve saldırı kilidi.
-- YALNIZCA EKLEME: canlı veritabanında çalışır. DROP / DELETE / UPDATE / ALTER yok; tekrar çalışsa zarar vermez.

CREATE TABLE IF NOT EXISTS accounts (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  name_key TEXT NOT NULL UNIQUE,
  pass_hash TEXT NOT NULL,
  player_id TEXT,
  level INTEGER NOT NULL DEFAULT 1,
  trophies INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  protected_until INTEGER NOT NULL,
  last_login_at INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_accounts_player ON accounts (player_id);

CREATE TABLE IF NOT EXISTS plots (
  account_id TEXT PRIMARY KEY NOT NULL,
  gx INTEGER NOT NULL,
  gy INTEGER NOT NULL,
  UNIQUE (gx, gy)
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY NOT NULL,
  account_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_account ON sessions (account_id);

CREATE TABLE IF NOT EXISTS login_attempts (
  key TEXT PRIMARY KEY NOT NULL,
  fails INTEGER NOT NULL,
  window_start INTEGER NOT NULL,
  locked_until INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS attacks (
  id TEXT PRIMARY KEY NOT NULL,
  attacker_id TEXT NOT NULL,
  target_id TEXT NOT NULL,
  day TEXT NOT NULL,
  started_at INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'started'
);
CREATE INDEX IF NOT EXISTS idx_attacks_attacker_day ON attacks (attacker_id, day);
CREATE INDEX IF NOT EXISTS idx_attacks_target ON attacks (target_id);

CREATE TABLE IF NOT EXISTS attack_locks (
  target_id TEXT PRIMARY KEY NOT NULL,
  attacker_id TEXT NOT NULL,
  attack_id TEXT NOT NULL,
  locked_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
