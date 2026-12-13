// Klan / profil / ayarlar ekranlarının saf mantık testleri (DOM yok).
// Çalıştırma:  npx tsx tests/social.test.ts      (tests/run.ts içine `import './social.test';` eklenirse `npm test` ile de çalışır)
// Testler hem eski hayvan verisiyle hem de kanonik birlik verisiyle (göç sonrası) geçecek şekilde yazılmıştır.
import test from 'node:test';
import assert from 'node:assert/strict';
import type { CardDef, SaveData } from '../shared/types';
import { B, CARD_MAP, SPELLS } from '../shared/rules/data';
import { claimDaily, claimQuest, dailyStatus } from '../shared/rules/progress';
import { newSave, normalizeSave } from '../shared/save';
import {
  BACKUP_MAX_CHARS, CANON_TROOPS, DEFAULT_AVATAR, NAME_MAX, achievementRows, avatarOptions, backupFileName, emblemIndexFor, inspectBackupText,
  isCanonTroop, levelProgress, resolveAvatarId, sanitizeName, statRows, troopName, winRate,
} from '../src/screens/profile/model';
import {
  CHAT_COOLDOWN_MS, CHAT_KEEP, CHAT_MAX_LEN, RANKS, REQUEST_TTL_MS, SAMPLE_MEMBERS, cancelRequest, clearChat, hallStatus, isRequestable, rankDef,
  requestInfo, requestableCards, rewardsPending, sampleClanStats, sanitizeChat, sendChat, setRequest,
} from '../src/screens/clan/model';

const NOW = Date.UTC(2026, 11, 9, 12, 0, 0);
const CANON = ['dreadguard', 'veilarcher', 'sigil_mage', 'miregoblin', 'oathknight', 'bonecaller', 'plaguealchemist', 'shadeassassin', 'obsidiangolem', 'hellbrute'];
const fresh = (): SaveData => newSave(NOW, 12345);
const spellId = (): string => SPELLS[0].id;

/* ───────────── Kanon / avatar ───────────── */

test('kanon: avatar kaynağı tam olarak 10 kanonik birlik ve sırası belgeyle aynı', () => {
  assert.deepEqual(CANON_TROOPS.map(t => t.id), CANON);
  assert.equal(DEFAULT_AVATAR, 'dreadguard');
  for (const t of CANON_TROOPS) assert.ok(isCanonTroop(t.id) && t.name.length > 0);
});

test('resolveAvatarId: kanonik kalır; eski hayvan/boş/bilinmeyen → dreadguard', () => {
  for (const id of CANON) assert.equal(resolveAvatarId(id), id);
  for (const legacy of ['pig', 'goat', 'chicken', 'sheep', 'duck', 'cow', 'zebra', 'horse', 'fox', 'bear', '', 'nope']) assert.equal(resolveAvatarId(legacy), 'dreadguard');
  assert.equal(resolveAvatarId(null), 'dreadguard');
  assert.equal(resolveAvatarId(undefined), 'dreadguard');
});

test('avatarOptions: unavailable / locked / owned / selected durumları', () => {
  const save = fresh();
  const fake = (id: string): CardDef => ({ id, name: 'Ad-' + id } as unknown as CardDef);
  const cards: Record<string, CardDef | undefined> = { dreadguard: fake('dreadguard'), veilarcher: fake('veilarcher'), sigil_mage: fake('sigil_mage') };
  save.profile.avatar = 'veilarcher';
  save.cards = { dreadguard: { lv: 1, n: 0 }, veilarcher: { lv: 2, n: 0 } };
  const o = Object.fromEntries(avatarOptions(save, cards).map(x => [x.id, x]));
  assert.equal(avatarOptions(save, cards).length, 10);
  assert.equal(o.dreadguard.state, 'owned');
  assert.equal(o.veilarcher.state, 'selected');
  assert.equal(o.sigil_mage.state, 'locked');      // kart verisi var ama sahip değil
  assert.equal(o.hellbrute.state, 'unavailable');  // kart verisinde yok → kayıt kabul etmez
  assert.equal(o.veilarcher.name, 'Ad-veilarcher');
  assert.equal(o.hellbrute.name, 'Cehennem Celladı'); // veri yoksa kanon adı
});

test('avatarOptions: eski hayvan avatarı kayıtta olsa bile seçili sayılan birim kanoniktir', () => {
  const save = fresh(); save.profile.avatar = 'pig';
  for (const o of avatarOptions(save)) assert.ok(isCanonTroop(o.id));
  assert.equal(troopName('dreadguard', {}), 'Kara Muhafız');
});

test('arma: oyuncu etiketinden kararlı ve aralık içinde', () => {
  const tag = fresh().profile.tag;
  assert.equal(emblemIndexFor(tag, 12), emblemIndexFor(tag, 12));
  for (const t of ['CF-AAAAAA', 'CF-ZZZZZZ', tag, '']) { const i = emblemIndexFor(t, 12); assert.ok(Number.isInteger(i) && i >= 0 && i < 12); }
  assert.equal(emblemIndexFor('x', 0), 0);
});

/* ───────────── Ad denetimi ───────────── */

test('sanitizeName: kırpar, boşlukları sadeleştirir, Türkçe harfleri korur', () => {
  assert.deepEqual(sanitizeName('  Gölge   Avcısı  '), { ok: true, value: 'Gölge Avcısı' });
  assert.deepEqual(sanitizeName('ĞÜŞİÖÇ ğüşıöç'), { ok: true, value: 'ĞÜŞİÖÇ ğüşıöç' });
  assert.deepEqual(sanitizeName("O'Hara-3.x_y"), { ok: true, value: "O'Hara-3.x_y" });
});

test('sanitizeName: HTML, emoji, kontrol karakteri ve sıfır genişlikli karakterleri temizler', () => {
  assert.deepEqual(sanitizeName('<Şövalye> 😀 !!'), { ok: true, value: 'Şövalye' });
  assert.deepEqual(sanitizeName('a\u0000b\u200Bc\nd'), { ok: true, value: 'abcd' });
  const r = sanitizeName('<script>alert(1)</script>');
  assert.ok(r.ok && !/[<>/()]/.test(r.value));
});

test('sanitizeName: boş ve yalnızca işaretten oluşan adlar reddedilir', () => {
  for (const bad of ['', '   ', '😀😀', '<>', '...', '---', '_ _']) assert.equal(sanitizeName(bad).ok, false, JSON.stringify(bad));
});

test('sanitizeName: en çok 16 birim; sonuç kayıt temizleyicisinden (normalizeSave) aynen geçer', () => {
  const r = sanitizeName('A'.repeat(40));
  assert.ok(r.ok && r.value.length === NAME_MAX);
  for (const raw of ['Gölge Avcısı', 'Şövalye', 'Z'.repeat(20), 'İ'.repeat(17), 'Bir İki Üç Dört Beş Altı']) {
    const v = sanitizeName(raw); assert.ok(v.ok);
    const s = fresh(); s.profile.name = v.value;
    assert.equal(normalizeSave(JSON.parse(JSON.stringify(s)), NOW).profile.name, v.value, raw);
  }
});

/* ───────────── Seviye / istatistik / başarım ───────────── */

test('levelProgress ve winRate', () => {
  const s = fresh();
  assert.deepEqual({ ...levelProgress(s), need: 0 }, { level: 1, xp: 0, need: 0, frac: 0, max: false });
  s.profile.level = B.maxPlayerLevel; assert.equal(levelProgress(s).max, true); assert.equal(levelProgress(s).frac, 1);
  assert.equal(winRate(s.stats), 0);
  s.stats.battles = 10; s.stats.wins = 6; assert.equal(winRate(s.stats), 0.6);
  s.stats.wins = 99; assert.equal(winRate(s.stats), 1);
});

test('statRows: ilk üç kutu savaş/zafer/oran; tüm değerler sonlu sayı', () => {
  const s = fresh(); s.stats.battles = 4; s.stats.wins = 3;
  const rows = statRows(s);
  assert.deepEqual(rows.slice(0, 3).map(r => r.id), ['battles', 'wins', 'rate']);
  assert.equal(rows[2].value, 0.75); assert.equal(rows[2].kind, 'pct');
  for (const r of rows) assert.ok(Number.isFinite(r.value) && r.label.length > 0);
});

test('achievementRows: ilerleme hedefe sabitlenir, tamamlanma kayıttan okunur', () => {
  const s = fresh(); const a = B.achievements[0];
  s.achievements[a.id] = true;
  const rows = achievementRows(s);
  assert.equal(rows.length, B.achievements.length);
  assert.equal(rows[0].done, true);
  for (const r of rows) { assert.ok(r.value <= r.goal && r.frac >= 0 && r.frac <= 1); }
});

/* ───────────── Yedek denetimi ───────────── */

test('inspectBackupText: geçersiz girdiler', () => {
  const reason = (t: string): string => { const r = inspectBackupText(t); assert.equal(r.ok, false); return r.ok ? '' : r.reason; };
  assert.equal(reason(''), 'Boş metin.');
  assert.equal(reason('   \n'), 'Boş metin.');
  assert.equal(reason('{bozuk'), 'Geçerli bir kayıt değil.');
  assert.equal(reason('[]'), 'Geçerli bir kayıt değil.');
  assert.equal(reason('null'), 'Geçerli bir kayıt değil.');
  assert.equal(reason('"metin"'), 'Geçerli bir kayıt değil.');
  assert.equal(reason('{"v":1}'), 'Bu kayıt sürümü desteklenmiyor.');
  assert.equal(reason('x'.repeat(BACKUP_MAX_CHARS + 1)), 'Kayıt çok büyük.');
});

test('inspectBackupText: geçerli kayıt özetlenir; eksik/bozuk alanlar güvenli varsayılana düşer', () => {
  const s = fresh(); s.profile.name = 'Gölge'; s.profile.level = 7; s.res.trophies = 340;
  assert.deepEqual(inspectBackupText(JSON.stringify(s)), { ok: true, summary: { name: 'Gölge', level: 7, trophies: 340 } });
  assert.deepEqual(inspectBackupText('{"v":2}'), { ok: true, summary: { name: 'Adsız oyuncu', level: 1, trophies: 0 } });
  const odd = inspectBackupText(JSON.stringify({ v: 2, profile: { name: 'N'.repeat(50), level: -5 }, res: { trophies: 'x' } }));
  assert.ok(odd.ok && odd.summary.name.length === NAME_MAX && odd.summary.level === 1 && odd.summary.trophies === 0);
});

test('inspectBackupText: dışa aktarılan gerçek kayıt geri okunur ve normalizeSave ile uyumludur', () => {
  const s = fresh();
  const text = JSON.stringify(s);
  assert.equal(inspectBackupText(text).ok, true);
  assert.equal(normalizeSave(JSON.parse(text), NOW).profile.tag, s.profile.tag);
});

test('backupFileName: yerel tarihle, .json uzantılı', () => {
  assert.equal(backupFileName(new Date(2026, 11, 5, 12, 0, 0).getTime()), 'arena-kayit-yedegi-2026-12-05.json');
  assert.match(backupFileName(Date.now()), /^arena-kayit-yedegi-\d{4}-\d{2}-\d{2}\.json$/);
});

/* ───────────── Klan: rütbeler, örnek veri, salon ───────────── */

test('klan: dört rütbe sırayla; bilinmeyen rütbe en alta düşer', () => {
  assert.deepEqual(RANKS.map(r => r.id), ['leader', 'deputy', 'elder', 'member']);
  assert.equal(rankDef('leader').label, 'Lider');
  assert.equal(rankDef('zzz' as never).id, 'member');
});

test('klan: örnek üyeler yalnızca kanonik birlik portresi kullanır, kimlikler benzersiz', () => {
  assert.equal(new Set(SAMPLE_MEMBERS.map(m => m.id)).size, SAMPLE_MEMBERS.length);
  for (const m of SAMPLE_MEMBERS) { assert.ok(isCanonTroop(m.troop), m.troop); assert.ok(RANKS.some(r => r.id === m.rank)); assert.ok(m.trophies >= 0); }
  const st = sampleClanStats();
  assert.equal(st.members, SAMPLE_MEMBERS.length);
  assert.equal(st.trophies, SAMPLE_MEMBERS.reduce((a, m) => a + m.trophies, 0));
});

test('hallStatus: bina yok / inşa ediliyor / hazır', () => {
  const s = fresh();
  s.farm.buildings = s.farm.buildings.filter(b => b.kind !== 'clanhouse');
  assert.deepEqual(hallStatus(s), { state: 'none', level: 0 });
  s.farm.buildings.push({ id: 'b-x', kind: 'clanhouse', x: 0, y: 0, level: 0, upgrading: { toLevel: 1, endsAt: NOW + 1000, startedAt: NOW } });
  assert.deepEqual(hallStatus(s), { state: 'building', level: 0 });
  s.farm.buildings[s.farm.buildings.length - 1] = { id: 'b-x', kind: 'clanhouse', x: 0, y: 0, level: 2, upgrading: null };
  assert.deepEqual(hallStatus(s), { state: 'ready', level: 2 });
});

/* ───────────── Klan: kart isteği (yerel) ───────────── */

test('isRequestable: büyü evet; eski hayvan kimliği ve bilinmeyen kimlik hayır', () => {
  assert.equal(isRequestable(spellId()), true);
  assert.equal(isRequestable('goat'), false);
  assert.equal(isRequestable('yok-boyle-kart'), false);
  for (const id of CANON) assert.equal(isRequestable(id), !!CARD_MAP[id], id); // kart verisinde varsa istenebilir
});

test('requestableCards: yalnızca sahip olunan, istenebilir kartlar', () => {
  const s = fresh();
  const sp = spellId();
  s.cards[sp] = { lv: 1, n: 0 };
  assert.ok(requestableCards(s).includes(sp));
  s.cards[sp] = { lv: 0, n: 0 };
  assert.ok(!requestableCards(s).includes(sp));
  for (const id of requestableCards(s)) assert.ok(isRequestable(id));
});

test('kart isteği: kaydet → süre → dolunca yenisi → iptal', () => {
  const s = fresh(); const sp = spellId(); s.cards[sp] = { lv: 3, n: 0 };
  assert.deepEqual(requestInfo(s, NOW), { state: 'none' });
  assert.deepEqual(setRequest(s, sp, NOW), { ok: true });
  assert.deepEqual(requestInfo(s, NOW + 1000), { state: 'active', id: sp, endsAt: NOW + REQUEST_TTL_MS });
  assert.equal(setRequest(s, sp, NOW + 1000).ok, false, 'açık istek varken ikincisi reddedilir');
  assert.deepEqual(requestInfo(s, NOW + REQUEST_TTL_MS), { state: 'expired', id: sp });
  assert.equal(setRequest(s, sp, NOW + REQUEST_TTL_MS + 5).ok, true, 'süre dolunca yeni istek olur');
  cancelRequest(s);
  assert.deepEqual(requestInfo(s, NOW), { state: 'none' });
  assert.equal(s.clan.requestCard, null); assert.equal(s.clan.requestAt, 0);
});

test('kart isteği: sahip olunmayan veya geçersiz kart reddedilir; eski hayvan isteği "yok" sayılır', () => {
  const s = fresh(); const sp = spellId(); s.cards[sp] = { lv: 0, n: 0 };
  assert.equal(setRequest(s, sp, NOW).ok, false);
  assert.equal(setRequest(s, 'goat', NOW).ok, false);
  assert.equal(setRequest(s, 'yok', NOW).ok, false);
  assert.equal(s.clan.requestCard, null);
  s.clan.requestCard = 'goat'; s.clan.requestAt = NOW; // eski kayıttan kalan hayvan isteği
  assert.deepEqual(requestInfo(s, NOW), { state: 'none' });
});

test('kart isteği: requestAt=0 olan eski istek süresi dolmuş sayılır', () => {
  const s = fresh(); const sp = spellId(); s.clan.requestCard = sp; s.clan.requestAt = 0;
  assert.equal(requestInfo(s, NOW).state, 'expired');
});

/* ───────────── Klan: yerel sohbet notları ───────────── */

test('sanitizeChat: kontrol/sıfır genişlikli karakterleri ve fazla boşluğu temizler', () => {
  assert.equal(sanitizeChat('  merhaba \n\t  dünya\u200B! '), 'merhaba dünya !');
  assert.equal(sanitizeChat('<b>x</b>'), '<b>x</b>'); // HTML metin olarak kalır; ekran textContent kullanır
  assert.equal(sanitizeChat('\u0000\u0007'), '');
});

test('sendChat: başarılı gönderim, kayıt biçimi ve normalizeSave uyumu', () => {
  const s = fresh();
  const r = sendChat(s, '  Selam klan  ', NOW);
  assert.ok(r.ok && r.msg);
  assert.deepEqual(r.msg, { id: r.msg.id, t: NOW, text: 'Selam klan', mine: true });
  assert.ok(r.msg.id.length <= 20);
  assert.equal(s.clan.chat.length, 1);
  assert.deepEqual(normalizeSave(JSON.parse(JSON.stringify(s)), NOW).clan.chat[0].text, 'Selam klan');
});

test('sendChat: boş, çok uzun ve çok hızlı mesajlar reddedilir', () => {
  const s = fresh();
  assert.equal(sendChat(s, '   ', NOW).ok, false);
  assert.equal(sendChat(s, 'x'.repeat(CHAT_MAX_LEN + 1), NOW).ok, false);
  assert.equal(sendChat(s, 'x'.repeat(CHAT_MAX_LEN), NOW).ok, true);
  assert.equal(sendChat(s, 'hemen', NOW + CHAT_COOLDOWN_MS - 1).ok, false);
  assert.equal(sendChat(s, 'bekledim', NOW + CHAT_COOLDOWN_MS).ok, true);
  assert.equal(s.clan.chat.length, 2);
});

test('sendChat: yalnızca son 50 mesaj tutulur; kimlikler benzersiz', () => {
  const s = fresh();
  for (let i = 0; i < 60; i++) assert.equal(sendChat(s, 'mesaj ' + i, NOW + i * CHAT_COOLDOWN_MS).ok, true);
  assert.equal(s.clan.chat.length, CHAT_KEEP);
  assert.equal(s.clan.chat[0].text, 'mesaj 10');
  assert.equal(s.clan.chat[CHAT_KEEP - 1].text, 'mesaj 59');
  assert.equal(new Set(s.clan.chat.map(m => m.id)).size, CHAT_KEEP);
  clearChat(s); assert.deepEqual(s.clan.chat, []);
});

/* ───────────── Ödül / görev bekleyenleri ───────────── */

test('rewardsPending: günlük giriş, hazır sandık ve tamamlanan görevler sayılır', () => {
  const s = fresh();
  assert.ok(dailyStatus(s, NOW).canClaim);
  const p0 = rewardsPending(s, NOW);
  assert.equal(p0.daily, 1);
  assert.equal(p0.freeChest, 0);                       // ücretsiz sandık 15 dk sonra
  assert.equal(p0.chests, s.chests.filter(Boolean).length); // başlangıç sandıkları hazır
  assert.equal(p0.quests, 0);
  assert.equal(p0.total, p0.daily + p0.freeChest + p0.chests + p0.quests);
  assert.equal(rewardsPending(s, NOW + 16 * 60_000).freeChest, 1);
  assert.equal(claimDaily(s, NOW).ok, true);
  assert.equal(rewardsPending(s, NOW).daily, 0);
  const q = s.quests.list[0]; const def = B.quests.find(x => x.id === q.id)!;
  q.progress = def.goal;
  assert.equal(rewardsPending(s, NOW).quests, 1);
  assert.equal(claimQuest(s, q.id, NOW).ok, true);
  assert.equal(rewardsPending(s, NOW).quests, 0);
});
