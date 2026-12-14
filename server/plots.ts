// SAHİBİ: HESAP 09. Arazi koordinatları: yeni oyuncu mevcutların YANINA, kare sarmal sırasıyla yerleşir.
import { CONFIG } from './config';
import { type D1Database, isUniqueViolation } from './d1';

/**
 * k. hücre: 0 → (0,0); sonra 1. halka (8 hücre), 2. halka (16 hücre)… Ardışık hücreler hep komşudur
 * (Chebyshev uzaklığı ≤ 1), yani sıradaki arazi daima öncekilere bitişik olur. y aşağı doğru artar.
 */
export function spiralCell(k: number): [number, number] {
  if (k <= 0) return [0, 0];
  const r = Math.ceil((Math.sqrt(k + 1) - 1) / 2);
  const t = k - (2 * r - 1) ** 2; // 0 … 8r-1
  if (t < 2 * r) return [r, -r + 1 + t];
  if (t < 4 * r) return [r - 1 - (t - 2 * r), r];
  if (t < 6 * r) return [-r, r - 1 - (t - 4 * r)];
  return [-r + 1 + (t - 6 * r), -r];
}

export const plotOf = (db: D1Database, accountId: string): Promise<{ gx: number; gy: number } | null> =>
  db.prepare('SELECT gx, gy FROM plots WHERE account_id = ?1 LIMIT 1').bind(accountId).first<{ gx: number; gy: number }>();

/**
 * Sıradaki boş hücreyi alır. Çakışma kararı veritabanının UNIQUE(gx, gy) kuralındadır; iki kayıt aynı anda
 * aynı hücreyi seçerse kaybeden bir sonrakini dener. (D1'de etkileşimli işlem yok; bu yüzden "oku-sonra-yaz" yok.)
 */
export async function allocatePlot(db: D1Database, accountId: string): Promise<{ gx: number; gy: number }> {
  const count = await db.prepare('SELECT COUNT(*) AS n FROM plots').first<{ n: number }>();
  const start = count?.n ?? 0;
  for (let i = 0; i < CONFIG.plotMaxTries; i++) {
    const [gx, gy] = spiralCell(start + i);
    try {
      await db.prepare('INSERT INTO plots (account_id, gx, gy) VALUES (?1, ?2, ?3)').bind(accountId, gx, gy).run();
      return { gx, gy };
    } catch (e) { if (!isUniqueViolation(e)) throw e; }
  }
  throw new Error('plot allocation failed');
}
