// Kart koleksiyonu / deste / ordu ekranının SAF mantığı: DOM yok, store yok, Math.random yok.
// Kural kaynağı her zaman shared/rules'tur; burası yalnızca ekran akışını (hangi işlem hangi kuralı çağırır,
// işlem sonrası deste-ordu tutarlılığı, kullanıcıya görünecek Türkçe açıklamalar) toplar.
// Geçerlilik KARARI shared doğrulayıcılarındandır (checkDeck/checkArmy/checkDeckArmy); buradaki metinler yalnızca açıklar.
import type { CardDef, Rarity, SaveData, SpellCardDef } from '../../../shared/types';
import { B, CARDS, CARD_MAP, DECK_SIZE, RARITY_ORDER } from '../../../shared/rules/data';
import { addToReserve, armyTotal, checkArmy, checkDeck, checkDeckArmy, removeFromReserve, suggestReserve } from '../../../shared/rules/army';
import { copiesNeeded, levelOf, owns, regionIndex, spellValue, upgradeCard, upgradeCheck } from '../../../shared/rules/cards';
import { checkAchievements, questEvent } from '../../../shared/rules/progress';
import { repairDeckAndArmy } from '../../../shared/save';
import { CHEST_TEXT, SPELL_POWER, unlockText } from './copy';
import { MAX_TROOPS, isTroop, troopStats } from './troop-api';

/* ───────────── Koleksiyon satırları, filtre, sıralama ───────────── */

export interface CardRow {
  id: string; def: CardDef; troop: boolean;
  level: number;            // 0: sahip değil
  copies: number;           // bir sonraki seviye için biriken kopya
  owned: boolean;
  inDeck: boolean;
  reserve: number;          // ordudaki adet (yalnız birlik)
  inRaid: boolean;          // baskın büyü yuvasında (yalnız büyü)
  need: number | null;      // sonraki seviye için gereken kopya (maksimumda null)
  maxed: boolean;
  upgradable: boolean;      // upgradeCheck.ok
  lock: string | null;      // sahip değilse nasıl açılacağı
  order: number;            // keşif sırası (kayıttaki anahtar sırası)
}

export function collectionRows(save: SaveData): CardRow[] {
  const order = new Map(Object.keys(save.cards).map((id, i) => [id, i] as const));
  const region = regionIndex(save.res.bestTrophies);
  return CARDS.map((def): CardRow => {
    const st = save.cards[def.id];
    const level = st && st.lv >= 1 ? st.lv : 0;
    const owned = level >= 1;
    const need = owned ? copiesNeeded(def, level) : null;
    return {
      id: def.id, def, troop: isTroop(def),
      level, copies: owned && st ? st.n : 0, owned,
      inDeck: save.deck.includes(def.id),
      reserve: save.army.reserve[def.id] ?? 0,
      inRaid: save.raidSpells.includes(def.id),
      need, maxed: owned && need === null,
      upgradable: owned && upgradeCheck(save, def.id).ok,
      lock: owned ? null : (def.unlockRegion > region ? unlockText(def.unlockRegion) : CHEST_TEXT),
      order: order.get(def.id) ?? -1,
    };
  });
}

export type KindFilter = 'all' | 'troop' | 'spell';
export type SortKey = 'level' | 'rarity' | 'name' | 'new' | 'cost';
export interface ViewState { kind: KindFilter; rarity: Rarity | null; upgradable: boolean; query: string; sort: SortKey }
export const DEFAULT_VIEW: Readonly<ViewState> = { kind: 'all', rarity: null, upgradable: false, query: '', sort: 'level' };
export const SORT_KEYS: readonly SortKey[] = ['level', 'rarity', 'name', 'new', 'cost'];

/** Aramada Türkçe/ASCII farkını yok sayar: "kara muhafiz" = "Kara Muhafız". ICU'ya bağlı değildir. */
export function foldTr(s: string): string {
  return s.replace(/İ/g, 'i').replace(/I/g, 'ı').toLowerCase()
    .replace(/[ıîì]/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/[üûù]/g, 'u')
    .replace(/ö/g, 'o').replace(/ç/g, 'c').replace(/[âäà]/g, 'a').trim();
}

const rarityRank = (r: Rarity): number => RARITY_ORDER.indexOf(r);
const byName = (a: CardRow, b: CardRow): number => a.def.name.localeCompare(b.def.name, 'tr');

export function filterRows(rows: readonly CardRow[], v: ViewState): CardRow[] {
  const tokens = foldTr(v.query).split(/\s+/).filter(Boolean);
  return rows.filter(r => {
    if (v.kind === 'troop' && !r.troop) return false;
    if (v.kind === 'spell' && r.troop) return false;
    if (v.rarity && r.def.rarity !== v.rarity) return false;
    if (v.upgradable && !r.upgradable) return false;
    if (tokens.length) {
      const hay = foldTr(`${r.def.name} ${r.def.role} ${isTroop(r.def) ? r.def.ability.name : ''}`);
      if (!tokens.every(t => hay.includes(t))) return false;
    }
    return true;
  });
}

/** Sahip olunmayanlar her zaman sona gider; gruplar kendi içinde anahtara göre sıralanır. */
export function sortRows(rows: readonly CardRow[], key: SortKey): CardRow[] {
  const tie = (a: CardRow, b: CardRow): number => rarityRank(b.def.rarity) - rarityRank(a.def.rarity) || byName(a, b);
  const cmp: Record<SortKey, (a: CardRow, b: CardRow) => number> = {
    level: (a, b) => b.level - a.level || tie(a, b),
    rarity: (a, b) => rarityRank(b.def.rarity) - rarityRank(a.def.rarity) || b.level - a.level || byName(a, b),
    name: byName,
    new: (a, b) => b.order - a.order || tie(a, b),
    cost: (a, b) => a.def.cost - b.def.cost || tie(a, b),
  };
  return rows.slice().sort((a, b) => Number(b.owned) - Number(a.owned) || cmp[key](a, b));
}

export const visibleRows = (rows: readonly CardRow[], v: ViewState): CardRow[] => sortRows(filterRows(rows, v), v.sort);

export interface Summary {
  owned: number; total: number; troopsOwned: number; troopsTotal: number; spellsOwned: number; spellsTotal: number;
  upgradable: number; deckCount: number; deckSize: number; armyTotal: number; maxTroops: number; raidSpells: number; raidSlots: number;
}
export function summarize(save: SaveData, rows: readonly CardRow[] = collectionRows(save)): Summary {
  const owned = rows.filter(r => r.owned);
  return {
    owned: owned.length, total: rows.length,
    troopsOwned: owned.filter(r => r.troop).length, troopsTotal: rows.filter(r => r.troop).length,
    spellsOwned: owned.filter(r => !r.troop).length, spellsTotal: rows.filter(r => !r.troop).length,
    upgradable: rows.filter(r => r.upgradable).length,
    deckCount: save.deck.length, deckSize: DECK_SIZE,
    armyTotal: armyTotal(save.army.reserve), maxTroops: MAX_TROOPS,
    raidSpells: save.raidSpells.length, raidSlots: B.raid.spellSlots,
  };
}

/** Ekranın yeniden çizilmesini gerektiren kayıt parçalarının parmak izi: değişmediyse çizim atlanır. */
export const saveSig = (s: SaveData): string =>
  JSON.stringify([s.cards, s.deck, s.army.reserve, s.raidSpells, s.res.gold, s.res.gems, s.res.essence, s.res.bestTrophies, s.settings.reducedMotion]);

/* ───────────── Deste / ordu doğrulama raporu ───────────── */

export interface Issue { code: string; text: string }
export interface DeckReport {
  deckOk: boolean; armyOk: boolean; ok: boolean;
  count: number; size: number; troops: number; spells: number; avgCost: number;
  total: number; cap: number; free: number;
  issues: Issue[];   // engelleyiciler (Arena'ya girişi bozar)
  hints: Issue[];    // bilgilendirme
}

export const troopCount = (deck: readonly string[]): number => deck.filter(id => CARD_MAP[id] && isTroop(CARD_MAP[id])).length;
export function avgCost(deck: readonly string[]): number {
  const costs = deck.filter(id => CARD_MAP[id]).map(id => CARD_MAP[id].cost);
  return costs.length ? costs.reduce((a, b) => a + b, 0) / costs.length : 0;
}

export function deckReport(save: SaveData): DeckReport {
  const isOwned = (id: string): boolean => owns(save, id);
  const { deck } = save;
  const reserve = save.army.reserve;
  const nm = (id: string): string => CARD_MAP[id]?.name ?? 'Bilinmeyen kart';
  const issues: Issue[] = [];
  const hints: Issue[] = [];
  const troops = troopCount(deck);
  const total = armyTotal(reserve);

  if (deck.length > DECK_SIZE) issues.push({ code: 'deck-over', text: `Deste en fazla ${DECK_SIZE} kart taşır (${deck.length}/${DECK_SIZE}).` });
  if (deck.length < DECK_SIZE) issues.push({ code: 'deck-short', text: `Deste eksik: ${deck.length}/${DECK_SIZE}. Savaşa girmek için ${DECK_SIZE - deck.length} kart daha ekle.` });
  if (new Set(deck).size !== deck.length) issues.push({ code: 'deck-dup', text: 'Aynı kart destede iki kez bulunamaz.' });
  for (const id of deck) {
    if (!CARD_MAP[id]) issues.push({ code: 'deck-bad', text: 'Destede tanınmayan bir kart var.' });
    else if (!isOwned(id)) issues.push({ code: 'deck-unowned', text: `${nm(id)} koleksiyonunda yok.` });
  }
  if (!troops) issues.push({ code: 'no-troop', text: 'Destede en az bir birlik kartı olmalı.' });

  const armyIssues: Issue[] = [];
  const dA = checkDeckArmy(deck, reserve);
  for (const id of dA.missing) armyIssues.push({ code: 'troop-missing', text: `${nm(id)} destede ama ordunda yok. Orduya en az 1 ekle.` });
  for (const id of dA.extra) armyIssues.push({ code: 'troop-extra', text: `${nm(id)} ordunda var ama destede yok.` });
  if (total > MAX_TROOPS) armyIssues.push({ code: 'army-over', text: `Ordu sınırı aşıldı: ${total}/${MAX_TROOPS}. Bir savaşta en fazla ${MAX_TROOPS} birlik taşırsın.` });
  for (const [id, n] of Object.entries(reserve)) {
    if (!(n > 0)) continue;
    if (!CARD_MAP[id] || !isTroop(CARD_MAP[id])) armyIssues.push({ code: 'army-bad', text: 'Ordunda birlik olmayan bir kart var.' });
    else if (!isOwned(id)) armyIssues.push({ code: 'army-unowned', text: `${nm(id)} koleksiyonunda yok.` });
  }

  // Karar shared doğrulayıcılarındandır.
  const deckOk = checkDeck(deck, isOwned, true).ok && troops > 0;
  const armyOk = checkArmy(reserve, isOwned).ok && dA.missing.length === 0 && dA.extra.length === 0;
  const all = [...issues, ...armyIssues];
  // Açıklayamadığımız bir ret olursa sessiz kalma: genel bir uyarı ver.
  if ((!deckOk || !armyOk) && !all.length) all.push({ code: 'generic', text: 'Deste ya da ordu geçerli değil. Otomatik düzenle ile onarabilirsin.' });

  if (troops && armyOk && total < MAX_TROOPS) hints.push({ code: 'army-free', text: `${MAX_TROOPS - total} birlik hakkın boşta (${total}/${MAX_TROOPS}). Hepsini kullanmak güçlüdür.` });
  return {
    deckOk, armyOk, ok: deckOk && armyOk,
    count: deck.length, size: DECK_SIZE, troops, spells: deck.length - troops, avgCost: avgCost(deck),
    total, cap: MAX_TROOPS, free: Math.max(0, MAX_TROOPS - total),
    issues: all, hints,
  };
}

/** Ordunun toplam canı ve saniye başı hasar tahmini (seviyeler dahil). */
export function armyTotals(save: SaveData): { hp: number; dps: number } {
  let hp = 0, dps = 0;
  for (const [id, n] of Object.entries(save.army.reserve)) {
    const def = CARD_MAP[id];
    if (!def || !isTroop(def) || !(n > 0)) continue;
    const st = troopStats(def, Math.max(1, levelOf(save, id)));
    hp += n * st.hp; dps += n * st.dmg / def.atkInterval;
  }
  return { hp, dps };
}

/* ───────────── İşlemler (kaydı doğrudan değiştirir; update() içinde çağır) ───────────── */

export type OpResult = { ok: true; msg: string } | { ok: false; code: string; msg: string };
const fail = (code: string, msg: string): OpResult => ({ ok: false, code, msg });
const good = (msg: string): OpResult => ({ ok: true, msg });

/** Her işlemden sonra: ordu yalnızca destedeki birliklerden oluşur, her deste birliğinden ≥1 vardır, toplam ≤ tavan. */
function mend(save: SaveData): void {
  const r = save.army.reserve;
  if (!troopCount(save.deck)) return;
  const dA = checkDeckArmy(save.deck, r);
  if (dA.missing.length || dA.extra.length || armyTotal(r) > MAX_TROOPS) save.army.reserve = suggestReserve(save.deck, r);
}

/** Desteye yeni giren birliğe ordudan yer açar: `inherit` kadar (en az 1); tavan doluysa en kalabalık yığından 1 alır. */
function seat(save: SaveData, id: string, inherit: number): void {
  const r = save.army.reserve;
  const isOwned = (x: string): boolean => owns(save, x);
  for (let want = Math.max(1, inherit); want > 0 && armyTotal(r) < MAX_TROOPS; want--) addToReserve(r, id, isOwned);
  if (!(r[id] > 0)) {
    const donor = Object.keys(r).filter(k => k !== id && r[k] > 1).sort((a, b) => r[b] - r[a])[0];
    if (donor) { removeFromReserve(r, donor); addToReserve(r, id, isOwned); }
  }
}

export function deckAdd(save: SaveData, id: string): OpResult {
  const def = CARD_MAP[id];
  if (!def) return fail('unknown', 'Bu kart tanınmıyor.');
  if (!owns(save, id)) return fail('unowned', `${def.name} henüz koleksiyonunda yok.`);
  if (save.deck.includes(id)) return fail('dup', `${def.name} zaten destede.`);
  if (save.deck.length >= DECK_SIZE) return fail('full', `Deste dolu (${DECK_SIZE}/${DECK_SIZE}). Eklemek için destedeki bir kartla değiştir.`);
  save.deck.push(id);
  if (isTroop(def)) seat(save, id, 0);
  mend(save);
  return good(`${def.name} desteye eklendi (${save.deck.length}/${DECK_SIZE}).`);
}

export function deckRemove(save: SaveData, id: string): OpResult {
  const def = CARD_MAP[id];
  const i = save.deck.indexOf(id);
  if (!def || i < 0) return fail('absent', 'Bu kart destede değil.');
  if (isTroop(def) && troopCount(save.deck) <= 1) return fail('last-troop', 'Destede en az bir birlik kartı kalmalı.');
  save.deck.splice(i, 1);
  if (isTroop(def)) delete save.army.reserve[id];
  mend(save);
  return good(`${def.name} desteden çıkarıldı (${save.deck.length}/${DECK_SIZE}).`);
}

/** Desteden `outId` yerine `inId`'yi koyar; yuva sırası korunur. Birlik → birlik değişiminde ordu adedi devralınır. */
export function deckReplace(save: SaveData, outId: string, inId: string): OpResult {
  const o = CARD_MAP[outId], n = CARD_MAP[inId];
  if (!o || !n) return fail('unknown', 'Bu kart tanınmıyor.');
  const i = save.deck.indexOf(outId);
  if (i < 0) return fail('absent', `${o.name} destede değil.`);
  if (outId === inId) return fail('noop', `${n.name} zaten bu yuvada.`);
  if (!owns(save, inId)) return fail('unowned', `${n.name} henüz koleksiyonunda yok.`);
  if (save.deck.includes(inId)) return fail('dup', `${n.name} zaten destede.`);
  if (isTroop(o) && !isTroop(n) && troopCount(save.deck) <= 1) return fail('last-troop', 'Destede en az bir birlik kartı kalmalı.');
  save.deck[i] = inId;
  const freed = isTroop(o) ? save.army.reserve[outId] ?? 0 : 0;
  if (isTroop(o)) delete save.army.reserve[outId];
  if (isTroop(n)) seat(save, inId, freed);
  mend(save);
  return good(`${n.name}, ${o.name} yerine desteye girdi.`);
}

/** Eksik desteyi shared'in onarım mantığıyla (başlangıç destesi, sonra sahip olunanlar) tamamlar. */
export function deckAuto(save: SaveData): OpResult {
  const before = save.deck.length;
  repairDeckAndArmy(save);
  const n = save.deck.length;
  if (n > before) return good(`Deste tamamlandı (${n}/${DECK_SIZE}).`);
  return fail('nothing', n >= DECK_SIZE ? 'Deste zaten dolu.' : `Tamamlamak için yeterli kartın yok (${n}/${DECK_SIZE}).`);
}

export function reserveStep(save: SaveData, id: string, delta: 1 | -1): OpResult {
  const def = CARD_MAP[id];
  if (!def || !isTroop(def)) return fail('not-troop', 'Orduya yalnızca birlik kartları eklenir.');
  if (!save.deck.includes(id)) return fail('not-in-deck', `${def.name} destede değil. Önce desteye ekle.`);
  const r = save.army.reserve;
  const have = r[id] ?? 0;
  if (delta > 0) {
    const total = armyTotal(r);
    if (total >= MAX_TROOPS) return fail('cap', `Ordu dolu: bir savaşta en fazla ${MAX_TROOPS} birlik taşırsın (${total}/${MAX_TROOPS}). Önce başka bir birliğin adedini azalt.`);
    if (!addToReserve(r, id, x => owns(save, x)).ok) return fail('rule', 'Ordu değiştirilemedi.');
    return good(`${def.name}: ${have + 1} (toplam ${total + 1}/${MAX_TROOPS}).`);
  }
  if (have <= 1) return fail('min', `${def.name}: destedeki her birlikten ordunda en az 1 tane olmalı. Tamamen çıkarmak için desteden çıkar.`);
  removeFromReserve(r, id);
  return good(`${def.name}: ${have - 1} (toplam ${armyTotal(r)}/${MAX_TROOPS}).`);
}

export function reserveAuto(save: SaveData): OpResult {
  if (!troopCount(save.deck)) return fail('no-troop', 'Destede birlik kartı yok.');
  save.army.reserve = suggestReserve(save.deck, save.army.reserve);
  return good(`Ordu dağıtıldı: ${armyTotal(save.army.reserve)}/${MAX_TROOPS}.`);
}

/** Baskın büyü yuvası: sahip olunan büyü, tekrarsız, en çok `B.raid.spellSlots`. */
export function raidSpellToggle(save: SaveData, id: string): OpResult {
  const def = CARD_MAP[id];
  if (!def || isTroop(def)) return fail('not-spell', 'Baskın yuvalarına yalnızca büyüler konur.');
  const i = save.raidSpells.indexOf(id);
  if (i >= 0) { save.raidSpells.splice(i, 1); return good(`${def.name} baskın yuvasından çıkarıldı.`); }
  if (!owns(save, id)) return fail('unowned', `${def.name} henüz koleksiyonunda yok.`);
  const slots = B.raid.spellSlots;
  if (save.raidSpells.length >= slots) return fail('slots', `Baskın büyü yuvaları dolu (${slots}/${slots}). Önce birini çıkar.`);
  save.raidSpells.push(id);
  return good(`${def.name} baskın yuvasına eklendi (${save.raidSpells.length}/${slots}).`);
}

/* ───────────── Yükseltme ───────────── */

/** Büyünün ana değeri (etiket, sayı, birim). Hız büyüsü oran olarak saklanır; yüzde gösterilir. */
export interface SpellPower { label: string; value: number; unit: string }
export function spellPower(def: SpellCardDef, level: number): SpellPower {
  const p = SPELL_POWER[def.spell.fx];
  return { label: p.label, unit: p.unit, value: Math.round(spellValue(def, level) * (def.spell.fx === 'haste' ? 100 : 1) * 100) / 100 };
}

export interface StatDiff { label: string; from: number; to: number; unit: string }
export interface UpgradeView {
  id: string; owned: boolean; level: number; toLevel: number; maxed: boolean;
  need: number; have: number; gold: number; essence: number; haveGold: number; haveEssence: number;
  copiesOk: boolean; goldOk: boolean; essenceOk: boolean; ready: boolean;
  diffs: StatDiff[];
  /** Neden yükseltilemediği (kullanıcıya gösterilir); hazırsa boş. */
  blockers: string[];
}

export function upgradeView(save: SaveData, id: string): UpgradeView {
  const def = CARD_MAP[id];
  const chk = upgradeCheck(save, id);
  const level = levelOf(save, id);
  const owned = level >= 1;
  const v: UpgradeView = {
    id, owned, level, toLevel: chk.toLevel, maxed: chk.maxed,
    need: chk.need, have: chk.have, gold: chk.gold, essence: chk.essence, haveGold: save.res.gold, haveEssence: save.res.essence,
    copiesOk: chk.have >= chk.need, goldOk: save.res.gold >= chk.gold, essenceOk: save.res.essence >= chk.essence,
    ready: chk.ok, diffs: [], blockers: [],
  };
  if (!def || !owned) { v.blockers.push('Bu karta sahip değilsin.'); return v; }
  if (chk.maxed) { v.blockers.push('Kart en yüksek seviyede.'); return v; }
  if (isTroop(def)) {
    const a = troopStats(def, level), b = troopStats(def, level + 1);
    v.diffs.push({ label: 'Can', from: a.hp, to: b.hp, unit: '' }, { label: 'Hasar', from: a.dmg, to: b.dmg, unit: '' });
  } else {
    const a = spellPower(def, level), b = spellPower(def, level + 1);
    if (a.value !== b.value) v.diffs.push({ label: a.label, from: a.value, to: b.value, unit: a.unit });
  }
  if (!v.copiesOk) v.blockers.push(`${v.need - v.have} kopya daha gerekli (${v.have}/${v.need}).`);
  if (!v.goldOk) v.blockers.push(`${v.gold - v.haveGold} altın daha gerekli.`);
  if (!v.essenceOk) v.blockers.push(`${v.essence - v.haveEssence} büyü özü daha gerekli.`);
  return v;
}

export type UpgradeOutcome =
  | { ok: true; toLevel: number; achievements: { name: string; gems: number }[] }
  | { ok: false; msg: string };

/** shared upgradeCard + görev olayı + başarı denetimi. Başarısızlıkta kayıt değişmez. */
export function doUpgrade(save: SaveData, id: string): UpgradeOutcome {
  const view = upgradeView(save, id);
  if (!view.ready) return { ok: false, msg: view.blockers[0] ?? 'Kart yükseltilemedi.' };
  const res = upgradeCard(save, id);
  if (!res.ok) return { ok: false, msg: view.blockers[0] ?? 'Kart yükseltilemedi.' };
  questEvent(save, 'cardUpgrade');
  const gained = checkAchievements(save).map(a => ({ name: a.name, gems: a.gems }));
  return { ok: true, toLevel: res.toLevel, achievements: gained };
}
