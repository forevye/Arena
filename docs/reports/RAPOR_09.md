# RAPOR 09 — Sunucu: hesap ve koruma

## Dosya listesi (hepsi yeni; yalnızca `server/index.ts` mevcut dosyanın değişmiş hali)
- `migrations/0002_accounts_world.sql` — yalnızca ekleme (DROP/DELETE/UPDATE/ALTER yok, `IF NOT EXISTS`). `0001` dokunulmadı.
- `server/index.ts` — DEĞİŞTİ. `/api/health` ve `/api/save` kodu aynen; yönlendirme `handle(request, env, now)` oldu (varsayılan export hâlâ `{ fetch }`), hesap/dünya uçları eklendi. `Env` tipi `server/d1.ts`'te tanımlı, `index.ts`'ten yeniden dışa aktarılır (eski testler `import type { Env } from '../server/index'` ile çalışır).
- `server/d1.ts`, `config.ts`, `api-types.ts`, `http.ts`, `crypto.ts`, `ratelimit.ts`, `plots.ts`, `accounts.ts`, `world.ts`
- `src/net/client.ts`, `src/net/index.ts` — istemci fonksiyonları (ekrana BAĞLI DEĞİL)
- `tests/server.test.ts` (22 test)

## Ne yaptım
**Hesap:** ad + parola. Parola PBKDF2-SHA256 (Web Crypto), hesap başına 16 bayt tuz, 100.000 yineleme (Workers üst sınırı), `pbkdf2-sha256$yineleme$tuz$özet` biçiminde; yineleme sayısı kayıtta durur, ileride artırılırsa eski hesaplar bozulmaz. Oturum belirteci 32 rastgele bayt; veritabanında yalnızca SHA-256 özeti. Oturum 30 gün, hesap başına en çok 5. Ad: 3–20, harf/rakam/`_`/`-` (Türkçe harf serbest), büyük-küçük harf duyarsız tekil, `bot…` adları yasak. Parola 8–128, adla aynı olamaz.
**Giriş denemesi sınırı:** ad başına 5 yanlış/15 dk → 15 dk kilit; IP başına 20 yanlış/15 dk → kilit; kilitliyken doğru parola bile denenmez (429 + `Retry-After`). Başarılı giriş ad sayacını sıfırlar. Olmayan ad ve yanlış parola aynı 401 mesajını verir, olmayan ad için de aynı PBKDF2 süresi harcanır. Kayıt: IP başına saatte 10. Sayaç anahtarları özetlenir (ham ad/IP saklanmaz).
**D1 tabloları:** `accounts`, `plots` (UNIQUE gx,gy), `sessions`, `login_attempts`, `attacks`, `attack_locks`.
**Arazi:** kare sarmal sırasıyla (0,0)'dan dışa; ardışık hücreler hep komşu. Çakışmayı veritabanının UNIQUE kuralı çözer, kaybeden sıradaki hücreyi dener (D1'de etkileşimli işlem yok).
**Koruma:** `protected_until = kayıt anı (SUNUCU saati) + PROTECTION_MS (3 gün)`. İstemci saati hiçbir yerde kullanılmaz.
**Saldırı:** korumadaki hedefe saldırı 403. Aynı hedefe tek saldırı kilidi tek SQL ifadesiyle alınır (kilit yok ya da süresi dolmuşsa); kilit 10 dk sürer. Günlük sınır tek ifadelik koşullu `INSERT … WHERE COUNT < sınır` ile de korunur (eşzamanlı istekler aşamaz); reddedilen saldırı kilit/kayıt bırakmaz.

## Uçlar
| Uç | Yöntem | Not |
|---|---|---|
| `/api/account/register` | POST | `{name, password, playerId?}` → 201 `{session, account}` |
| `/api/account/login` | POST | `{name, password}` |
| `/api/account/logout` | POST | belirteci siler |
| `/api/account/me` | GET | hesap + bugünkü saldırı sayısı/sınırı + `serverNow` |
| `/api/account/stats` | PUT | `{level, trophies}` — istemci bildirimi, DOĞRULANMAZ |
| `/api/world/neighbors` | GET | `?radius=1..6` (varsayılan 3), koruma ve kilit bayrakları |
| `/api/world/attack` | POST | `{targetId}` |

Kimlik: `Authorization: Bearer <belirteç>` (çerez yok → CSRF yok). Hatalar `{ok:false, error:'Türkçe', code}`.

## Test
- `tsc --noEmit -p tsconfig.json`: **hatasız**.
- `tsc --noEmit -p tests/tsconfig.json`: **kendi dosyalarımda hata yok**; 2 hata `tests/farmview.test.ts:148` ve `tests/rules.test.ts:222` (benim dosyalarım değil, dokunmadım). Burada `@types/node` 26.x vardı; `assert.ok(x, mesaj)` mesaj tipi `string | undefined` olduğu için şikayet ediyor. Sizdeki `^22` sürümde çıkmayabilir, çalıştırıp görmedim.
- `tsx tests/run.ts`: **152/152 geçti** (benim eklediklerim dahil değil; `run.ts`'e eklemedim).
- `tsx --test tests/server.test.ts`: **22/22 geçti**. `tests/worker.test.ts` (eski) 3/3 geçti.
- "Sahte D1": Node'un `node:sqlite` modülü (gerçek SQLite) + gerçek migration dosyaları. Kapsam: çift kayıt (büyük/küçük harf dahil), yanlış parola, giriş kilidi ve süre dolunca açılma, korumalı hedef (sınır anı dahil), kilit (eşzamanlı iki istekten biri geçer, süre dolunca açılır), günlük sınır (korumalı 3, korumasız 10, UTC gün yenilenmesi), arazi yerleşimi, oturum süresi/çıkış, D1 yok/hata, `src/net` istemcisi uçtan uca.
- `node:sqlite` Node ≥22.5 ister (proje `>=22.12`) ve "ExperimentalWarning" yazdırır; zararsız.
- **Çalıştırmadıklarım:** gerçek Cloudflare D1, `wrangler dev`, `vite build`, canlı Workers. SQLite ile D1'in aynı SQL'i aynı davranışla çalıştıracağını varsayıyorum (kullandığım her şey standart SQLite); D1'de `meta.changes`'in dolu geldiğine güveniyorum (kilit ve sınır buna bağlı).

## Bu turda OLMAYANLAR / açık söylüyorum
- **Savaş sonucu sunucuda doğrulanmıyor.** `attack` yalnızca saldırıyı başlatır ve kilitler; sonucu bildirme/ödül/kupa değişimi yok. Kilit bu yüzden 10 dk sonra kendiliğinden düşer. Saldırı kaydı `status='started'` kalır.
- Hedefin çiftlik verisi (savaşılacak harita) sunucudan dönmüyor; sadece ad/seviye/kupa.
- Seviye/kupa istemcinin bildirdiği değerdir; doğrulanmaz, yalnızca komşu listesinde görünür.
- Ekrana hiçbir şey bağlanmadı; `src/net` kullanılmıyor.
- Parola sıfırlama, ad değiştirme, hesap silme, e-posta yok. Aynı IP/ad için kilit, kurbanın girişini 15 dk engelleyebilir (bilinen ödünleşim).
- Türkçe `İ/ı` büyük-küçük harf: ad tekilliği `NFKC + toLowerCase` ile; "Işık" ile "ışık" aynı sayılmaz (farklı iki hesap olabilir).
- **PBKDF2 CPU riski (doğrulamadım):** 100.000 yineleme ücretsiz Workers planının CPU sınırına takılabilir. Takılırsa `server/config.ts` içindeki `pbkdf2Iterations` düşürülür; eski kayıtlı özetler kendi yineleme sayısıyla doğrulanır.

## Varsayımlar (sözleşmede yoktu, onaylayın)
1. `PROTECTED_DAILY_ATTACKS` (3) = **hâlâ korumadaki oyuncunun** günlük saldırı sınırı. Koruması bitenin sınırı `CONFIG.dailyAttacks = 10` (benim varsayımım).
2. Saldırmak saldırganın kendi korumasını bozmaz.
3. Günün sınırı sunucunun UTC günüdür.
4. Yalnızca 6 kare yarıçapındaki komşulara saldırılır (`out_of_range`).
5. Aynı hedefe aynı saldırgandan tekrar saldırı için ayrı bekleme yok (yalnızca kilit + günlük sınır).

## İstekler (başkasının dosyası; ben değiştirmedim)
- **Sözleşme (`v3.ts`):** `WorldPlot.kind` yalnızca `'me' | 'bot' | 'empty'`; gerçek komşu için `'player'` gerekecek (sonraki tur). Ayrıca `WorldState.attacksToday/lastAttackAt` istemci tarafı; sunucu kendi sayacını tutuyor, ikisi uzlaştırılmalı.
- **Hesap 05 (`shared/world`) / ekran:** `protectionLeftMs` sunucudaki `protectedUntil` değerinden hesaplanmalı; `src/net` `protectionLeftMs()` sunucu saat farkını hesaba katar.
- **Hesap 10 (birleştirme):** `tests/server.test.ts` `run.ts`'e eklensin. Yayın sırası: yeni dalda `npm run db:migrate` (0002 canlı D1'e tablo ekler, mevcut veriye dokunmaz), sonra `main`.
- `wrangler.toml` değişiklik gerektirmiyor.
