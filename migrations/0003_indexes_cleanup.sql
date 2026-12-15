-- 0003: temizlik ve raporlama için indeksler. YALNIZCA EKLEME (CREATE INDEX IF NOT EXISTS): canlı veritabanında güvenle çalışır,
-- tekrar çalışsa zarar vermez. Süresi dolan satırların günlük temizliği (server/maintenance.ts) bu indeksleri kullanır.
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions (expires_at);
CREATE INDEX IF NOT EXISTS idx_login_attempts_window ON login_attempts (window_start);
CREATE INDEX IF NOT EXISTS idx_attack_locks_expires ON attack_locks (expires_at);
CREATE INDEX IF NOT EXISTS idx_attacks_started ON attacks (started_at);
CREATE INDEX IF NOT EXISTS idx_player_saves_updated ON player_saves (updated_at);
CREATE INDEX IF NOT EXISTS idx_accounts_last_login ON accounts (last_login_at);
