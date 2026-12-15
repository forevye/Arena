// 10 bireysel birlik sınırı, ordu ve 8 kartlık deste doğrulamaları
import type { SaveData } from '../types';
import { TROOPS, CARD_MAP, DECK_SIZE, MAX_TROOPS, isTroop } from './data';
import { owns } from './cards';

export type Reserve = Record<string, number>;

export const armyTotal = (reserve: Reserve): number => Object.values(reserve).reduce((a, b) => a + b, 0);

export interface Check { ok: boolean; errors: string[] }

/** Ordu: toplam ≤ 10, sadece sahip olunan birlikler, tam sayı ve negatif olmayan adetler. */
export function checkArmy(reserve: Reserve, isOwned: (id: string) => boolean = () => true): Check & { total: number } {
  const errors: string[] = [];
  let total = 0;
  for (const [id, n] of Object.entries(reserve)) {
    const c = CARD_MAP[id];
    if (!c || !isTroop(c)) { errors.push(`Geçersiz birlik: ${id}`); continue; }
    if (!Number.isInteger(n) || n < 0) { errors.push(`${c.name}: geçersiz adet`); continue; }
    if (n > 0 && !isOwned(id)) errors.push(`${c.name} kartına sahip değilsin.`);
    total += n;
  }
  if (total > MAX_TROOPS) errors.push(`Toplam ${MAX_TROOPS} birlik sınırı aşıldı (${total}/${MAX_TROOPS}).`);
  return { ok: errors.length === 0, errors, total };
}

export function addToReserve(reserve: Reserve, id: string, isOwned: (id: string) => boolean = () => true): { ok: boolean; reason?: string } {
  const c = CARD_MAP[id];
  if (!c || !isTroop(c)) return { ok: false, reason: 'Yalnızca birlik kartları orduya eklenir.' };
  if (!isOwned(id)) return { ok: false, reason: `${c.name} kartına sahip değilsin.` };
  if (armyTotal(reserve) >= MAX_TROOPS) return { ok: false, reason: `Bir savaşta en fazla ${MAX_TROOPS} birlik götürebilirsin.` };
  reserve[id] = (reserve[id] ?? 0) + 1;
  return { ok: true };
}
export function removeFromReserve(reserve: Reserve, id: string): boolean {
  if (!reserve[id]) return false;
  reserve[id]--;
  if (reserve[id] <= 0) delete reserve[id];
  return true;
}

/** Arena destesi: en çok 8 benzersiz kart, hepsi sahip olunan kartlar. Oynamak için tam 8 gerekir. */
export function checkDeck(deck: string[], isOwned: (id: string) => boolean = () => true, requireFull = false): Check {
  const errors: string[] = [];
  if (deck.length > DECK_SIZE) errors.push(`Deste en fazla ${DECK_SIZE} kart olabilir.`);
  if (requireFull && deck.length < DECK_SIZE) errors.push(`Destede ${DECK_SIZE} kart olmalı (${deck.length}/${DECK_SIZE}).`);
  if (new Set(deck).size !== deck.length) errors.push('Aynı kart destede iki kez bulunamaz.');
  for (const id of deck) {
    if (!CARD_MAP[id]) errors.push(`Geçersiz kart: ${id}`);
    else if (!isOwned(id)) errors.push(`${CARD_MAP[id].name} kartına sahip değilsin.`);
  }
  return { ok: errors.length === 0, errors };
}

/** Arena: destedeki her birlik kartının rezervde en az 1 adedi olmalı; rezervdeki türler destede bulunmalı. */
export function checkDeckArmy(deck: string[], reserve: Reserve): Check & { missing: string[]; extra: string[] } {
  const deckTroops = deck.filter(id => CARD_MAP[id] && isTroop(CARD_MAP[id]));
  const missing = deckTroops.filter(id => !(reserve[id] > 0));
  const extra = Object.keys(reserve).filter(id => reserve[id] > 0 && !deckTroops.includes(id));
  const errors: string[] = [];
  if (!deckTroops.length) errors.push('Destede en az bir birlik kartı olmalı.');
  for (const id of missing) errors.push(`${CARD_MAP[id].name} destede ama ordunda yok.`);
  for (const id of extra) errors.push(`${CARD_MAP[id].name} ordunda var ama destede yok.`);
  return { ok: errors.length === 0, errors, missing, extra };
}

/** Desteye göre makul bir 10'luk dağılım önerir (her deste birliğine 1, kalanı yuvarlak-robin). */
export function suggestReserve(deck: string[], prefer: Reserve = {}): Reserve {
  const troops = deck.filter(id => CARD_MAP[id] && isTroop(CARD_MAP[id]));
  const out: Reserve = {};
  if (!troops.length) return out;
  for (const id of troops) out[id] = 1;
  let left = MAX_TROOPS - troops.length;
  const order = troops.slice().sort((a, b) => (prefer[b] ?? 0) - (prefer[a] ?? 0));
  for (let i = 0; left > 0; i = (i + 1) % order.length) { out[order[i]]++; left--; }
  return out;
}

export function sanitizeReserveToDeck(reserve: Reserve, deck: string[]): Reserve {
  const out: Reserve = {};
  for (const [id, n] of Object.entries(reserve)) if (n > 0 && deck.includes(id)) out[id] = n;
  return out;
}

export const ownedTroopIds = (save: Pick<SaveData, 'cards'>): string[] => TROOPS.filter(a => owns(save, a.id)).map(a => a.id);
/** @deprecated `ownedTroopIds` kullanın. */
export const ownedAnimalIds = ownedTroopIds;

/**
 * Savaş içi birlik sayacı. Birlik ölünce rezerv geri dolmaz; çağırma/çoğaltma da aynı 10'luk tavana dahildir.
 * Hem Arena hem Baskın simülasyonu birliği sahaya yalnızca bu sınıf üzerinden çıkarır.
 */
export class ReserveTracker {
  readonly cap: number;
  private remaining: Reserve = {};
  deployed = 0;
  readonly initial: number;
  constructor(reserve: Reserve, cap: number = MAX_TROOPS) {
    this.cap = cap;
    let total = 0;
    for (const [id, n] of Object.entries(reserve)) {
      const take = Math.max(0, Math.floor(n));
      if (take <= 0) continue;
      const room = cap - total;
      if (room <= 0) break;
      const t = Math.min(take, room);
      this.remaining[id] = t; total += t;
    }
    this.initial = total;
  }
  left(id: string): number { return this.remaining[id] ?? 0; }
  leftTotal(): number { return Object.values(this.remaining).reduce((a, b) => a + b, 0); }
  canSpawn(id: string, n = 1): boolean { return n > 0 && this.left(id) >= n && this.deployed + n <= this.cap; }
  /** Rezervden n birlik çıkarır; izin verilmezse 0 döner. */
  spawn(id: string, n = 1): number {
    if (!this.canSpawn(id, n)) return 0;
    this.remaining[id] -= n; this.deployed += n;
    return n;
  }
  /** Çağırma/çoğaltma: sınırı aşacaksa gerçekleşmez (kısmi çağırma da yok). */
  summon(n: number): number {
    if (n <= 0 || this.deployed + n > this.cap) return 0;
    this.deployed += n;
    return n;
  }
  snapshot(): Reserve { return { ...this.remaining }; }
}


/** Garnizon, ordunun içinden ayrılan savunma birliğidir; saldırı ordusunda aynı asker ikinci kez kullanılamaz. */
export const MAX_GARRISON = 6;
export function garrisonTotal(garrison: Reserve = {}): number { return armyTotal(garrison); }
export function setGarrisonCount(save: SaveData, id: string, count: number): { ok: boolean; reason?: string } {
  const card = CARD_MAP[id];
  if (!card || !isTroop(card)) return { ok: false, reason: 'Garnizona yalnızca birlik kartı koyabilirsin.' };
  if (!owns(save, id)) return { ok: false, reason: 'Bu birlik kartına sahip değilsin.' };
  if (!Number.isInteger(count) || count < 0) return { ok: false, reason: 'Geçersiz birlik sayısı.' };
  const available = save.army.reserve[id] ?? 0;
  if (count > available) return { ok: false, reason: `Orduda yalnızca ${available} ${card.name} var.` };
  const current = save.army.garrison ?? {};
  const others = armyTotal(Object.fromEntries(Object.entries(current).filter(([key]) => key !== id)));
  if (others + count > MAX_GARRISON) return { ok: false, reason: `Garnizonda en fazla ${MAX_GARRISON} birlik olabilir.` };
  const next = { ...current };
  if (count) next[id] = count; else delete next[id];
  save.army.garrison = next;
  return { ok: true };
}
/** Baskına götürülebilecek birlikler: garnizona atanmış olanlar çıkarılır. */
export function attackReserve(save: SaveData): Reserve {
  const out: Reserve = {};
  for (const [id, n] of Object.entries(save.army.reserve)) {
    const left = Math.max(0, n - (save.army.garrison?.[id] ?? 0));
    if (left) out[id] = left;
  }
  return out;
}
