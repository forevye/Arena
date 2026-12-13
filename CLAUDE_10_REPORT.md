# CLAUDE 10 — Teslim Raporu (son sürüm)

Önceki iki `CLAUDE_10_DELIVERY.zip` dosyasının yerine geçer. Onlardan `src/sim/troops.ts` kopyaladıysan sil.

## Dosyalar

**Yeni:** `src/sim/arena.ts`, `raid.ts`, `bots.ts`, `units.ts`, `index.ts` · `tests/sim.test.ts`, `save.test.ts`, `store.test.ts`, `balance-run.ts`

**Değişen:** `shared/types.ts`, `shared/save.ts`, `shared/balance/game_balance.json`, `shared/rules/army.ts`, `cards.ts`, `data.ts`, `farm.ts`, `src/app/store.ts`, `src/sim/types.ts`, `tests/economy.test.ts`, `rules.test.ts`, `run.ts`

## Tamamlanan

- 10 kanonik birlik, `TroopDef` / `TroopId` tipleri, temaya çevrilmiş bina, bölge, bot, görev, başarım ve yetenek adları (K1–K4).
- Kayıt göçü (idempotent, `legacyCards`, `contentRev: 2`) ve K5 kayıt koruması.
- Arena simülasyonu: 10 birliğin yetenekleri, 6 büyü, köprüler, kule/kale, uzatma, botlar.
- Baskın simülasyonu: yol bulma, duvar kırma, kuleler, büyüler, yıldız/yıkım/ganimet, savunma testi.
- `botSide`, `generateOpponents`, `botFarm`.

## API (tek merkez: `src/sim/index.ts`, tipler `src/sim/types.ts`)

```ts
createArenaSim(setup: ArenaSetup): ArenaSim
createRaidSim(setup: RaidSetup): RaidSim
botSide(botId, region, playerLevels | undefined, rng): SideSetup
generateOpponents(save, now, rng): BotFarmSave[]        // kaydı değiştirmez
botFarm(farm: BotFarmSave): { buildings, lootable }
```

- Ekran her karede `step(dt)` çağırır, durumu okur, `drainEvents()` ile ses/efekt üretir. `result()` dolunca `applyBattleResult` çağrılır.
- Baskında tekrar cezası sim dışındadır: `applyBattleResult` öncesi `result.loot = raidLoot(save, foe, result.destruction, now)` yaz ve `save.raid.cooldowns[foe.id]` değerini ayarla.
- Fabrikalar geçersiz kurulumda `Error` atar.
- **Davranış değişikliği:** `normalizeSave` bozuk ya da gelecek sürüm kayıtta `SaveBlockedError` atar; `parseSave` `null` döner.
- Store: `init() → { isNew, blocked }`, `getSaveBlock()`, `getRawBackup()`, `confirmNewSave()`.
- Yeni adlar: `TROOPS`, `isTroop`, `troopDef`, `MAX_TROOPS`, `troopStats`, `ownedTroopIds`. Eski adlar geçici takma ad olarak duruyor.

## Belgelerde açık olmayan ya da farklı yaptığım kararlar

1. Adedi biten birlik kartı, sıradaki kart çekilirken atlanır. Brief "yine döner ama oynanamaz" diyor; harfiyen uygulanınca ölü kartlar eli tıkıyor ve kalan rezerv sahaya çıkamıyordu.
2. Bot kart seviyesi oyuncunun ortalamasını geçmez (GDD: seviyeler yakın olsun).
3. Savunma testinde saldırı otomatiktir; `deploy`/`cast` reddedilir. `outcome` saldıranın sonucudur (`win` = bot en az 1 yıldız aldı); ekran buna göre yazmalı.
4. `yourTowers` = yıkılan kendi kulelerin, `theirTowers` = yıkılan rakip kuleleri (mevcut savaş ekranındaki kullanım).
5. Donma büyüsünün `value: 40` alanının anlamı belirsiz; yalnızca dondurma süresi uygulanır.

## Testler

| Kontrol | Sonuç |
|---|---|
| `tsx tests/run.ts` | 80/80 geçti |
| `tsc -p tsconfig.json` | hatasız |
| `tsc -p tests/tsconfig.json` | 2 hata; ikisi de orijinal projede de var (`farmview.test.ts:148`, `rules.test.ts:222`). `@types/node` proje dışından verildi |
| esbuild paketi + Chromium | Eski biçimli kayıt göç etti, sekmeler ve prototip arena açıldı, kart indirildi; sayfa hatası yok (`/api/health` 404: sunucu yoktu) |
| `npm run build` (vite) | çalıştırılmadı: vite kurulu değil, ağ yok |

## Denge ölçümleri (otomatik oyuncu, insan testi değil)

**Arena** (`tsx tests/balance-run.ts`, 210 maç, başlangıç destesi):

| Bot | Galibiyet | Mağlubiyet | Beraberlik |
|---|---|---|---|
| acemi | %83 | %0 | %17 |
| savunmacı | %7 | %33 | %60 |
| hücumcu | %55 | %0 | %45 |
| dengeli | %12 | %50 | %38 |
| usta | %17 | %43 | %40 |

Brief hedefleri (acemi %65–85, usta %15–35) tutuyor. Beraberlik oranı yüksek: 10 birlik sınırına karşı kuleler dayanıklı.

**Baskın fazla kolay (karar gerekiyor):** başlangıç ordusu, seviye 1 ve büyüsüz bile, güç 1–5 bot hisarlarının hepsinde 3 yıldız aldı (her güçte 20 tohum, ortalama 12–36 sn). Sebep balance verisi: kule hasarı ve bina canı 10 birliğe göre düşük. Sayıları değiştirmedim.

## Yapılmayan / açık

- K6: `cloud.ts` değiştirilmedi (izin gerekiyor). Buluttaki daha eski tarihli, gelecek sürüm bir kayıt yerel kayıtla ezilebilir.
- Gerçek cihazda performans denenmedi.

## Diğer hesaplardan gerekenler

- **Savaş ekranı:** `src/screens/battle` hâlâ kendi prototip mantığını kullanıyor; `src/sim`'e bağlanmalı. Baskın ekranı yok.
- **Çizimler:** `src/art` yeni birlikleri tanımıyor; hepsi ördek benzeri yedek figürle görünüyor.
- **Engelli kayıt ekranı:** `init().blocked` şu an yok sayılıyor. Oyuncu yeni oyun görür ve ilerlemesi kaydedilmez; mesaj, yedek indirme ve `confirmNewSave` onayı gerekli.
- **Metinler:** ekranlarda "Hayvan" yazıları ve `battle/index.ts` içinde sabit `'goat'` duruyor (kod incelemesine göre çökme yaratmıyor).
- **PWA:** birleştirirken `public/sw.js` önbellek sürümü yükseltilmeli.
