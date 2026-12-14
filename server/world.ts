// SAHİBİ: HESAP 09. Komşular ve saldırı başlatma. Koruma, kilit ve günlük sınır SUNUCUDA denetlenir.
import type { AttackOk, Neighbor, NeighborsOk } from './api-types';
import { CONFIG, dayKey } from './config';
import { randomId } from './crypto';
import type { D1Database } from './d1';
import { fail, json, readBody } from './http';
import { type AccountRow, attackLimitFor, attacksToday, publicAccount } from './accounts';
import { plotOf } from './plots';

const TARGET_ID_RE = /^[0-9a-f]{32}$/;
const wait = (ms: number): number => Math.max(1, Math.ceil(ms / 1000));

interface NeighborRow {
  id: string; name: string; level: number; trophies: number; protected_until: number; gx: number; gy: number; locked: number | null;
}

export async function handleNeighbors(db: D1Database, url: URL, me: AccountRow, now: number): Promise<Response> {
  const asked = Number(url.searchParams.get('radius') ?? CONFIG.neighbors.defaultRadius);
  const radius = Number.isInteger(asked) ? Math.min(Math.max(asked, 1), CONFIG.neighbors.maxRadius) : CONFIG.neighbors.defaultRadius;
  const plot = await plotOf(db, me.id);
  if (!plot) return fail(503, 'unavailable', 'Arazin henüz hazır değil.');
  const res = await db.prepare(`SELECT a.id, a.name, a.level, a.trophies, a.protected_until, p.gx, p.gy,
      (SELECT 1 FROM attack_locks l WHERE l.target_id = a.id AND l.expires_at > ?1) AS locked
    FROM plots p JOIN accounts a ON a.id = p.account_id
    WHERE p.gx BETWEEN ?2 AND ?3 AND p.gy BETWEEN ?4 AND ?5 AND a.id != ?6
    ORDER BY MAX(ABS(p.gx - ?7), ABS(p.gy - ?8)), a.name_key
    LIMIT ?9`)
    .bind(now, plot.gx - radius, plot.gx + radius, plot.gy - radius, plot.gy + radius, me.id, plot.gx, plot.gy, CONFIG.neighbors.limit)
    .all<NeighborRow>();
  const neighbors: Neighbor[] = (res.results ?? []).map(r => ({
    id: r.id, name: r.name, level: r.level, trophies: r.trophies, gx: r.gx, gy: r.gy,
    distance: Math.max(Math.abs(r.gx - plot.gx), Math.abs(r.gy - plot.gy)),
    protectedUntil: r.protected_until, protectedLeftMs: Math.max(0, r.protected_until - now),
    locked: !!r.locked,
  }));
  const body: NeighborsOk = { ok: true, me: publicAccount(me, plot, now), radius, neighbors, serverNow: now };
  return json(body);
}

export async function handleAttack(db: D1Database, request: Request, me: AccountRow, now: number): Promise<Response> {
  const parsed = await readBody(request, CONFIG.bodyMaxBytes);
  if (!parsed.ok) return parsed.res;
  const targetId = parsed.body.targetId;
  if (typeof targetId !== 'string' || !TARGET_ID_RE.test(targetId)) return fail(400, 'bad_request', 'Geçersiz hedef.');
  if (targetId === me.id) return fail(400, 'self_attack', 'Kendi arazine saldıramazsın.');

  const target = await db.prepare('SELECT id, name, level, trophies, protected_until FROM accounts WHERE id = ?1 LIMIT 1')
    .bind(targetId).first<{ id: string; name: string; level: number; trophies: number; protected_until: number }>();
  if (!target) return fail(404, 'not_found', 'Hedef bulunamadı.');

  const mine = await plotOf(db, me.id);
  const theirs = await plotOf(db, target.id);
  if (!mine || !theirs) return fail(404, 'not_found', 'Hedef bulunamadı.');
  if (Math.max(Math.abs(mine.gx - theirs.gx), Math.abs(mine.gy - theirs.gy)) > CONFIG.neighbors.maxRadius) {
    return fail(403, 'out_of_range', 'Hedef komşu bölgenin dışında.');
  }

  // 1) Koruma — hedef korumadaysa hiçbir koşulda saldırılamaz.
  if (target.protected_until > now) {
    return fail(403, 'target_protected', 'Bu oyuncu yeni başladığı için korumada.', { protectedUntil: target.protected_until, retryAfterSec: wait(target.protected_until - now) });
  }

  // 2) Günlük sınır (ön kontrol: anlaşılır mesaj). Asıl güvence aşağıdaki tek ifadelik koşullu eklemede.
  const limit = attackLimitFor(me, now);
  const used = await attacksToday(db, me.id, now);
  if (used >= limit) return fail(429, 'daily_limit', 'Bugünkü saldırı hakkın bitti.', { attacksLeft: 0 });

  // 3) Aynı hedefe tek saldırı kilidi — tek ifadeyle: kilit yoksa ya da süresi dolduysa alınır.
  const attackId = randomId(12);
  const lockExpiresAt = now + CONFIG.attackLockMs;
  const lock = await db.prepare(`INSERT INTO attack_locks (target_id, attacker_id, attack_id, locked_at, expires_at)
    VALUES (?1, ?2, ?3, ?4, ?5)
    ON CONFLICT(target_id) DO UPDATE SET attacker_id = excluded.attacker_id, attack_id = excluded.attack_id,
      locked_at = excluded.locked_at, expires_at = excluded.expires_at
    WHERE attack_locks.expires_at <= ?4`).bind(target.id, me.id, attackId, now, lockExpiresAt).run();
  if ((lock.meta?.changes ?? 0) !== 1) {
    const cur = await db.prepare('SELECT expires_at FROM attack_locks WHERE target_id = ?1 LIMIT 1').bind(target.id).first<{ expires_at: number }>();
    return fail(409, 'target_locked', 'Bu hedefe şu an başka bir saldırı sürüyor.', { retryAfterSec: wait((cur?.expires_at ?? lockExpiresAt) - now) });
  }

  // 4) Kaydı koşullu ekle: sınır dolduysa hiçbir satır eklenmez (eşzamanlı istekler sınırı aşamaz).
  const ins = await db.prepare(`INSERT INTO attacks (id, attacker_id, target_id, day, started_at, status)
    SELECT ?1, ?2, ?3, ?4, ?5, 'started'
    WHERE (SELECT COUNT(*) FROM attacks WHERE attacker_id = ?2 AND day = ?4) < ?6`)
    .bind(attackId, me.id, target.id, dayKey(now), now, limit).run();
  if ((ins.meta?.changes ?? 0) !== 1) {
    await db.prepare('DELETE FROM attack_locks WHERE target_id = ?1 AND attack_id = ?2').bind(target.id, attackId).run();
    return fail(429, 'daily_limit', 'Bugünkü saldırı hakkın bitti.', { attacksLeft: 0 });
  }

  const usedNow = await attacksToday(db, me.id, now);
  const body: AttackOk = {
    ok: true, attackId, startedAt: now, lockExpiresAt,
    target: { id: target.id, name: target.name, level: target.level, trophies: target.trophies },
    attacksToday: usedNow, attacksLeft: Math.max(0, limit - usedNow), serverNow: now,
  };
  return json(body);
}
