// 10 bireysel hayvan sınırı, ordu ve 8 kartlık deste doğrulamaları
import type { SaveData } from '../types';
import { ANIMALS, CARD_MAP, DECK_SIZE, MAX_ANIMALS, isAnimal } from './data';
import { owns } from './cards';

export type Reserve = Record<string, number>;

export const armyTotal = (reserve: Reserve): number => Object.values(reserve).reduce((a, b) => a + b, 0);

export interface Check { ok: boolean; errors: string[] }

/** Ordu: toplam ≤ 10, sadece sahip olunan hayvanlar, tam sayı ve negatif olmayan adetler. */
export function checkArmy(reserve: Reserve, isOwned: (id: string) => boolean = () => true): Check & { total: number } {
  const errors: string[] = [];
  let total = 0;
  for (const [id, n] of Object.entries(reserve)) {
    const c = CARD_MAP[id];
    if (!c || !isAnimal(c)) { errors.push(`Geçersiz hayvan: ${id}`); continue; }
    if (!Number.isInteger(n) || n < 0) { errors.push(`${c.name}: geçersiz adet`); continue; }
    if (n > 0 && !isOwned(id)) errors.push(`${c.name} kartına sahip değilsin.`);
    total += n;
  }
  if (total > MAX_ANIMALS) errors.push(`Toplam ${MAX_ANIMALS} hayvan sınırı aşıldı (${total}/${MAX_ANIMALS}).`);
  return { ok: errors.length === 0, errors, total };
}

export function addToReserve(reserve: Reserve, id: string, isOwned: (id: string) => boolean = () => true): { ok: boolean; reason?: string } {
  const c = CARD_MAP[id];
  if (!c || !isAnimal(c)) return { ok: false, reason: 'Sadece hayvan kartları orduya eklenir.' };
  if (!isOwned(id)) return { ok: false, reason: `${c.name} kartına sahip değilsin.` };
  if (armyTotal(reserve) >= MAX_ANIMALS) return { ok: false, reason: `Bir savaşta en fazla ${MAX_ANIMALS} hayvan götürebilirsin.` };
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

/** Arena: destedeki her hayvan kartının rezervde en az 1 adedi olmalı; rezervdeki türler destede bulunmalı. */
export function checkDeckArmy(deck: string[], reserve: Reserve): Check & { missing: string[]; extra: string[] } {
  const deckAnimals = deck.filter(id => CARD_MAP[id] && isAnimal(CARD_MAP[id]));
  const missing = deckAnimals.filter(id => !(reserve[id] > 0));
  const extra = Object.keys(reserve).filter(id => reserve[id] > 0 && !deckAnimals.includes(id));
  const errors: string[] = [];
  if (!deckAnimals.length) errors.push('Destede en az bir hayvan kartı olmalı.');
  for (const id of missing) errors.push(`${CARD_MAP[id].name} destede ama ordunda yok.`);
  for (const id of extra) errors.push(`${CARD_MAP[id].name} ordunda var ama destede yok.`);
  return { ok: errors.length === 0, errors, missing, extra };
}

/** Desteye göre makul bir 10'luk dağılım önerir (her deste hayvanına 1, kalanı yuvarlak-robin). */
export function suggestReserve(deck: string[], prefer: Reserve = {}): Reserve {
  const animals = deck.filter(id => CARD_MAP[id] && isAnimal(CARD_MAP[id]));
  const out: Reserve = {};
  if (!animals.length) return out;
  for (const id of animals) out[id] = 1;
  let left = MAX_ANIMALS - animals.length;
  const order = animals.slice().sort((a, b) => (prefer[b] ?? 0) - (prefer[a] ?? 0));
  for (let i = 0; left > 0; i = (i + 1) % order.length) { out[order[i]]++; left--; }
  return out;
}

export function sanitizeReserveToDeck(reserve: Reserve, deck: string[]): Reserve {
  const out: Reserve = {};
  for (const [id, n] of Object.entries(reserve)) if (n > 0 && deck.includes(id)) out[id] = n;
  return out;
}

export const ownedAnimalIds = (save: Pick<SaveData, 'cards'>): string[] => ANIMALS.filter(a => owns(save, a.id)).map(a => a.id);

/**
 * Savaş içi hayvan sayacı. Hayvan ölünce rezerv geri dolmaz; çağırma/çoğaltma da aynı 10'luk tavana dahildir.
 * Hem Arena hem Baskın simülasyonu hayvanı sahaya yalnızca bu sınıf üzerinden çıkarır.
 */
export class ReserveTracker {
  readonly cap: number;
  private remaining: Reserve = {};
  deployed = 0;
  readonly initial: number;
  constructor(reserve: Reserve, cap: number = MAX_ANIMALS) {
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
  /** Rezervden n hayvan çıkarır; izin verilmezse 0 döner. */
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
