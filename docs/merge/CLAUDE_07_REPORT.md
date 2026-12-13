# REPORT — Claude 07 · SAVAŞ MERKEZİ, ÖDÜLLER VE GÖREVLER

Teslim: `CLAUDE_07_DELIVERY.zip` (yalnızca kendi değişikliklerim; orijinal klasör yolları korunmuştur). Zip'i proje kök klasörüne (`Arena-main/`) açın; ana projeyi yeniden paketlemedim, birleştirme sizdedir.

## 0. Özet

- Savaş sekmesi Dark Fantasy **Savaş Merkezi**'ne dönüştürüldü: bölge + kupa + ilerleme, **Karanlık Arena**, **Hisar Baskını**, **Savunma Denemesi**, bot rakip listesi, rakip hisar önizlemesi, sandıklar, günlük ödül, günlük görevler, başarımlar ve **zafer / yenilgi / beraberlik** sonuç ekranı.
- Ödül/ekonomi kuralı yazılmadı; hepsi mevcut `shared/rules` fonksiyonlarını çağırır. Botlar her yerde açık **BOT** etiketiyle gösterilir.
- **ÖNEMLİ — oynanabilirlik:** `src/screens/battle/index.ts` içindeki eski, satır içi prototip savaş **kaldırıldı** (savaş sahnesi benim alanım değil; 11 numaralı hesabın başlatıcısına devredilir). `shell.open('startArena' | 'startRaid' | 'startDefense')` kayıtlı değilse düğmeler "Savaş sahnesi henüz hazır değil." der ve hiçbir şey uydurmaz. **Bu teslim tek başına birleştirilirse arena/baskın oynanamaz;** 11'in `src/app/battle-launch.ts` teslimi ile birlikte çalışır (bkz. §8, §9).

## 1. Başlamadan önce yapılan doğrulama

Görev metni gereği önce gerçek projede dosya/imza/brief doğrulaması yapıldı.

| Kontrol | Sonuç |
|---|---|
| `src/screens/battle/index.ts` | VAR (276 satır; içinde savaş sahnesi prototipi vardı) |
| `src/styles/battle.css` | VAR, boş taslak; `main.css` içinde zaten import ediliyor → "sahip olunan CSS" budur |
| `shared/rules/progress.ts` imzaları | `applyBattleResult(save,r,rng,now)`, `openChest(save,index,rng,now,useGems)`, `claimDaily`, `claimQuest`, `claimFreeChest`, `dailyStatus`, `chestReady/RemainingSec/SkipGems`, `freeChestReady`, `raidLoot(save,farm,destructionPct,now)` — hepsi doğrulandı ve kullanıldı |
| `shared/rules/army.ts` | `checkDeck`, `checkArmy`, `checkDeckArmy`, `armyTotal` doğrulandı |
| `src/sim/types.ts` | VAR (sözleşme tipleri) |
| `src/sim/index.ts` (`generateOpponents`, `botFarm`) | **YOK** (10'un teslimi) |
| `src/app/battle-launch.ts`, `src/battle/**` | **YOK** (11'in teslimi) |
| `shell.registerOpener('deck'/'army')` | Kayıtlı değil (6'nın alanı) |

Sahiplik alanı görev metnindeki ile aynı çıktı; durmayı gerektiren bir fark yok. Yukarıdaki eksikler "bağımlılık" olarak raporlanmıştır, sahte API/kalıcı mock yazılmamıştır.

## 2. Değiştirilen / eklenen dosyalar (16 + bu rapor)

| Dosya | Durum | Ne için |
|---|---|---|
| `src/screens/battle/index.ts` | DEĞİŞTİ | Savaş Merkezi sekmesi + pencere kayıtları (`registerOpener`) |
| `src/styles/battle.css` | DEĞİŞTİ | Merkez ekranının (çekirdek) Dark Fantasy CSS'i, `bt-` önekli |
| `src/screens/battle/pop.css` | YENİ | Pencere / sandık açılışı / sonuç CSS'i (ilk kullanımda yüklenir) |
| `src/screens/battle/pure-core.ts` | YENİ | DOM'suz görünüm modelleri (merkez): bölge, hazırlık, sandık, günlük, görev, başarım, `Lock` |
| `src/screens/battle/pure-more.ts` | YENİ | DOM'suz modeller (tembel): sandık olasılıkları, rakipler, sonuç modeli, `SeenSet` |
| `src/screens/battle/pure.ts` | YENİ | İki modülü birleştiren barrel (testler için tek giriş) |
| `src/screens/battle/lore.ts` | YENİ | Ara katman: veri eski çiftlik adlarını taşıyorsa temalı ad gösterir (§8-4) |
| `src/screens/battle/ui.ts` | YENİ | Çekirdek arayüz parçaları (`btn`, `botBadge`, `progressBar`, `liveTimer`…) |
| `src/screens/battle/ui-pop.ts` | YENİ | Pencere/ödül arayüzü (`liveSheet`, `btModal`, `showLoot`, çipler) |
| `src/screens/battle/actions.ts` | YENİ | Başlatıcıya geçiş, hazırlık yönlendirmesi, ücretsiz sandık |
| `src/screens/battle/rewards.ts` | YENİ | Günlük ödül, görevler, başarımlar, sandık listesi pencereleri |
| `src/screens/battle/chest.ts` | YENİ | Sandık bekleme/hızlandırma penceresi + açılış animasyonu |
| `src/screens/battle/raid.ts` | YENİ | Bot rakip listesi + rakip hisar önizlemesi (canvas) |
| `src/screens/battle/result.ts` | YENİ | Zafer/yenilgi/beraberlik/baskın/savunma sonuç ekranı |
| `src/screens/battle/sim-link.ts` | YENİ | `src/sim/index.ts` varsa isteğe bağlı bağlantı (`import.meta.glob`) |
| `tests/battle-center.test.ts` | YENİ | 21 birim testi (bkz. §7 ve §8-7: `tests/**` 10'un alanı olduğu için yalnızca yeni dosya ekledim) |
| `REPORT.md` | YENİ | Bu rapor |

Başka hiçbir mevcut dosyaya dokunulmadı (orijinal ile `diff -rq` alındı: yalnızca yukarıdakiler farklı).

## 3. Tamamlanan işler

**Merkez ekranı** (`battle` sekmesi)
- Bölge başlığı: bölge adı/romen rakamı/vurgu rengi, kupa, rekor, sonraki bölgeye ilerleme çubuğu (`regionOf/nextRegion`).
- **Karanlık Arena** kartı: 8 kartlık deste mini kartlarla, hazırlık durumu (deste 8/8 · ordu n/10), **SAVAŞ**; geçersizse nedeni söyler ve Kartlar tarafına yönlendirir. Rakip: BOT.
- **Hisar Baskını** kartı: ordu/büyü/süre özeti, **RAKİP BUL**.
- **Savunma Denemesi** kartı: bot saldırgana karşı deneme; ödül ve kayıp yok.
- Sandıklar: 4 yuva (boş / geri sayımlı kilitli / açılabilir) + ücretsiz sandık; kısayollar (Günlük Ödül, Görevler, Başarımlar; talep edilebilir ödülde kırmızı nokta); istatistikler; "Rakipler şimdilik BOT'tur" notu + günlük bot zaferi sınırı göstergesi.

**Pencereler** (hepsi `shell.registerOpener` ile; ağır olanlar ilk kullanımda yüklenir, boşta kalınca önceden ısıtılır)
- `daily`: 7 günlük şerit, seri, talep (sandıklı ödülde yuva doluysa engellenir ve açıklanır).
- `quests`: 3 günlük görev, ilerleme çubuğu, talep, gece yarısına kalan süre.
- `achievements`: ilerleme; hedefe ulaşmış ama henüz verilmemiş başarım için "bir sonraki savaş sonunda verilir" notu.
- `chests`: tüm yuvalar + ücretsiz sandık; **içerik olasılıkları** merkezi denge tablosundan gösterilir (GDD §20).
- `chestOpen {index}`: hazırsa doğrudan açılış animasyonu; kilitliyse süre + mücevherle hızlandırma (onay adımıyla). Animasyon: sallanma → kapak → kaynaklar/kartlar sırayla, "YENİ" etiketi, dokununca hepsini göster. "Hareketi azalt" ayarına ve `prefers-reduced-motion`'a uyar.
- `raidList`: en çok 4 bot rakip (BOT etiketi, güç, kupa, `raidLoot` ile tahmini ganimet, tekrar-saldırı cezası uyarısı), **Yenile** (`B.raid.rerollGold`).
- `raidPrep {opponent}`: rakip hisarın izometrik önizlemesi (`art/world` çizim API'siyle tek kare), savunma özeti, ganimet tahmini (%100 ve %50 yıkım), ordu + büyü özeti, **SALDIR**.
- `result {result, rewards}`: ZAFER / YENİLGİ / BERABERLİK (arena: taçlar; baskın: yıldızlar + yıkım + ganimet; savunma: tarafsız "SAVUNMA DENEMESİ" başlığı), ödül kutucukları (altın/XP/±kupa/mücevher/öz), kazanılan sandık, **kaybedilen sandık uyarısı**, seviye atlama, bölge değişimi, kazanılan kartlar, bot sınırı notu, istatistikler, **Tekrar / Devam**.

**Kurallar**
- Botlar hiçbir yerde gerçek oyuncu gibi gösterilmez: her rakip adının yanında `BOT` etiketi; eski veri adları (Dursun, Hilmi, Dilek…) kişi adı gibi durduğu için temalı bot adlarına çevrilir.
- Kullanıcıya görünen metinlerde çiftlik/hayvan terimi yok (taramayla doğrulandı; yalnızca `lore.ts` içinde eski-ad **tespiti** için sabitler var).
- `Math.random`, doğrudan `Date.now()` ve `localStorage` kullanılmadı (oyun saati `now()`, rastgelelik store `rng`).

## 4. Kullanılan API'ler

- `shared/rules/progress`: `claimDaily`, `claimQuest`, `claimFreeChest`, `openChest` (kayıt değiştirenler — yalnızca `update()` içinde); `dailyStatus`, `dayKey`, `chestReady`, `chestRemainingSec`, `chestSkipGems`, `freeChestReady`, `raidLoot`, `statValue` (salt okunur).
- `shared/rules/army`: `checkDeck`, `checkArmy`, `checkDeckArmy`, `armyTotal`. `shared/rules/cards`: `owns`, `regionOf`, `nextRegion`. `shared/rules/data`: `B`, `CHEST_MAP`, `DECK_SIZE`, `REGIONS`, `RARITIES`, `BUILDING_MAP`. `shared/rules/farm`: `GRID_W/H`, `BUILD_MIN/MAX`, `footprint`.
- Uygulama: `shell` (`register`, `registerOpener`, `open`, `hasOpener`, `goto`, `toast`, `sheet`, `modal`, `fullscreen`, `closeTopOverlay`), `store` (`getSave`, `now`, `rng`, `update`, `subscribe`), `audio` (`sfx`, `haptic`), `ticker` (`onTick`).
- Arayüz/sanat: `ui/dom`, `ui/widgets.icon`, `ui/card.cardEl`, `ui/format`, `art.getChestUrl`, `art/world.drawFarmGround/drawBuilding`, `iso/camera.makeFarmCamera`.
- Sözleşmedeki ama projede olmayan, **isteğe bağlı** bağlanan: `src/sim/index.ts` → `generateOpponents(save, now, rng)`, `botFarm(farm)` (TROOP_API §7). `import.meta.glob('../../sim/index.ts')` ile: dosya yoksa `{}` döner, derleme bozulmaz.
- `isAnimal` / `MAX_ANIMALS` gibi geçici adlara bağlanmadım; kart türü `kind === 'spell'` ile, ordu üst sınırı `MAX_TROOPS ?? MAX_ANIMALS ?? 10` ile okunur (animal→troop göçünde kırılmaz).

### Dışa açılan pencere sözleşmesi

| Ad | Yük | Not |
|---|---|---|
| `daily`, `quests`, `achievements`, `chests`, `raidList` | — | |
| `chestOpen` | `{ index: number }` | geçersiz indekste uyarı verir |
| `raidPrep` | `{ opponent: BotFarmSave }` | doğrulanır; geçersizse uyarı |
| `result` | `{ result: BattleResult, rewards?: Rewards }` | **ödül başlatıcı tarafından ZATEN uygulanmış olmalı**; bu ekran kayıt değiştirmez |

Tüketilen (11 sağlamalı): `startArena {botId?}`, `startRaid {opponent}`, `startDefense`. Tüketilen (6 sağlarsa kullanılır, yoksa Kartlar sekmesine gider): `deck`, `army`.

## 5. Çift ödül koruması

- Talepler (`claimDaily`, `claimQuest`, `claimFreeChest`) ve `openChest` kendi kurallarında tek seferliktir; üstüne arayüzde hızlı çift dokunuş kilidi (`once`) var.
- Sandık açma: sandığın benzersiz kimliği (`uid`) için kilit + yuva açılışta boşalır → aynı sandık iki kez açılamaz; animasyon yalnızca gösterimdir, erken kapatmak ödülü kaybettirmez/çoğaltmaz.
- Sonuç ekranı kayda **hiç ödül işlemez**; aynı `BattleResult` nesnesi ikinci kez açılırsa yok sayılır (`SeenSet`). `rewards` gelmezse "Ödül bilgisi alınamadı." der, kendisi uygulamaz.
- Rakip yenileme: altın düşümü ve yeni liste **tek `update`** içinde; liste üretilemezse altın düşmez.
- Günlük ödül, görev talebi ve sandık açma tarayıcıda çift tıklamayla; diğerleri birim testle denendi (§7).

## 6. Veri sözleşmesine dair kararlar

- **Ad katmanı (`lore.ts`)**: balance verisi hâlâ eski çiftlik adlarını taşıyor (bölge, bot, 4 başarım, 1 görev). Veri eski adı taşıyorsa temalı ad (örn. "Küllü Vadi", "Kızıl Çorak", "Gölge Ormanı", "Buz Nekropolü", "Obsidyen Krallık"; botlar: "Çırak Nöbetçi", "Demir Bekçi", "Kızıl Akıncı", "Sis Kâhini", "Hisar Ustası") gösterilir. Veri temalı adlara geçince (10'un teslimi) **verideki ad aynen kullanılır, katman kendiliğinden devre dışı kalır**; sonra silinebilir. Kimlikler değişmediği için güvenlidir.
- **Savunma Denemesi sonucu**: `outcome`'un oyuncu mu saldırgan mı açısından olduğu sözleşmede belirsiz; bu yüzden ZAFER/YENİLGİ yazmaz, "SAVUNMA DENEMESİ" + hisar yıkım yüzdesi gösterir.
- **Taç sayısı**: `BattleStats.towersDestroyed` (senin tacın) / `towersLost` (rakibin tacı) kullanılır; `yourTowers/theirTowers` belirsiz olduğu için kullanılmadı.

## 7. Çalıştırılan testler ve sonuçlar

| Kontrol | Sonuç |
|---|---|
| `npm run typecheck` (ana + `tests/tsconfig.json`) | temiz |
| `npm test` (mevcut testler) | **56/56 geçti** (teslim öncesi de aynı) |
| `npx tsx tests/battle-center.test.ts` | **21/21 geçti** |
| `tests/run.ts`'e geçici `import './battle-center.test'` ekleyip `npm test` | **77/77 geçti** (sonra geri alındı; `run.ts` orijinal) |
| `npm run build` | başarılı |
| Ana paket JS gzip | 55,89 → **59,23 kB** (bütçe ≤ 60) |
| Ana CSS gzip | 8,4 → **10,68 kB** (bütçe ≤ 12) |
| Tembel parçalar (ana pakete dahil değil) | JS ≈ 11,5 kB gzip (rewards 2,4 · chest 1,7 · raid 3,0 · result 2,0 · pure-more 1,5 · ui-pop 1,0 · sim-link 0,3), CSS 2,9 kB gzip |

Birim testler: bölge sınırları ve ilerleme, deste/ordu hazırlık yönlendirmesi, sandık durumları/bedeli/olasılıkları, günlük şerit durumları, görevler, başarımlar, rakip ganimeti + ceza, sonuç modeli (arena/baskın/savunma/ödülsüz/bölge geçişi), ad katmanı, `SeenSet`/`Lock`, ve kural sözleşmesi (talepler/sandık açma iki kez ödül vermez; sonuç ekranı kaydı değiştirmez).

Tarayıcı testleri (Playwright + headless Chromium, `vite` geliştirme sunucusu; 390×844 ve 320×568, tr-TR): merkez ekranı (yatay taşma yok, konsol hatası yok); günlük ödül ve görev talebinde **çift dokunuşla tek ödül**; kilitli sandık → bekleme → mücevherle hızlandırma onayı (40→37 mücevher) → animasyon; hazır sandıkta çift dokunuşla **tek sandık**; hareketi azalt; sayaçlar süre dolunca "AÇ/Hazır!" olur ve boşta yeniden çizim döngüsü yok; başlatıcı yokken uyarı; boş ordu/eksik deste → Kartlar'a yönlendirme (açık pencereler kapanır); rakip listesi (ilk üretim ücretsiz, yenileme 20 altın, yetersiz altında düşüm yok), ceza uyarısı, hisar önizlemesi (canvas doluluk kontrolü), SALDIR → başlatıcıya devir ve pencerelerin kapanması; sonuç ekranı (zafer/yenilgi/beraberlik/baskın/savunma/ödülsüz), aynı sonucu ikinci kez açma, Tekrar/Devam yönlendirmesi, kayıt değişmemesi.

**Test düzeneği notu:** rakip listesi/önizlemesini denemek için `src/sim/index.ts` imzalarını sağlayan **geçici bir taslak** kullandım ve **teslime koymadım**; başlatıcıyı da test sırasında sayfada sahte "opener" kaydederek taklit ettim. Yani gerçek `sim` ve gerçek `battle-launch` ile uçtan uca deneme yapılmadı.

Elle deneme (`npm run dev` veya `?debug=1`):
```js
// sim olmadan rakip listesini görmek için (önizleme sim ister)
__cc.update(s => { s.raid.opponents = [{ id:'bf-1', botId:'acemi', name:'Acemi Nöbetçi', avatar:'x', seed:1, power:2, trophies:40 }]; })
// geliştirme sunucusunda sonuç ekranı:
import('/src/app/shell.ts').then(m => m.shell.open('result', { result: { mode:'arena', outcome:'win', stars:0, destruction:0, durationSec:150, reason:'Rakip kalesi yıkıldı.', opponent:{ name:'Acemi Nöbetçi', avatar:'x', isBot:true, botId:'acemi', level:2, trophies:40 }, stats:{ cardsPlayed:12, animalsDeployed:7, animalsLost:3, spellsCast:2, damage:4321, towersDestroyed:2, towersLost:1, energySpent:0 }, yourTowers:1, theirTowers:2 }, rewards: { gold:64, gems:0, essence:0, xp:30, trophies:14, cards:[] } }))
```

## 8. Yapılamayanlar / engeller / bilinen sınırlar

1. **Savaş sahnesi yok (bilinçli):** arena/baskın/savunma çalıştırma 11'in alanı; eski satır içi prototip kaldırıldı. Başlatıcı gelene kadar SAVAŞ/SALDIR/DENEMEYİ BAŞLAT "Savaş sahnesi henüz hazır değil." der. Orijinal prototip sizdeki orijinal zip'te duruyor.
2. **Rakip üretimi ve hisar yerleşimi 10'un `src/sim/index.ts`'ine bağlı.** Yoksa liste "Gözcüler henüz rakip hisar bulamadı" (+ küçük teknik not) gösterir; önizleme yerine açıklama gösterilir. Sahte rakip/hisar üretilmedi.
3. **`shop` penceresi yapılmadı:** yeni görev metninde yok ve mevcut kurallarda mücevher→altın dönüşümü yok (yeni ekonomi kuralı gerekir; "ekonomiyi yeniden yazma" yasağı). Mağaza gerekiyorsa önce 10'dan kural istenmeli.
4. **Görsel/veri teması diğer teslimlere bağlı:** kart, sandık, hisar görselleri ve birim adları `art/**` ve `shared/**` verisinden gelir. Şu an orijinal projede bunlar hâlâ hayvan/çiftlik temalı olduğundan benim ekranlarımda mini kartlarda, sandık açılışında ve hisar önizlemesinde eski sanat görünür. 1/2/5/10 teslimleri birleşince kendiliğinden oturur (ekranlar yalnızca veri/sanat API'lerini çağırır). Yalnızca bölge/bot/başarım/görev **adları** için ara katman var (§6).
5. **Kabuk (üst çubuk, alt sekme çubuğu, `tokens.css`) tahta temalı:** 11 görev dağılımında kimsede değil. Ekranlarım yerel bir koyu palet taşır; kabuk temasının birleştirilmesi sizin kararınız (örn. 9 veya ayrı bir iş).
6. **Eski CSS:** `arena-ui.css` içindeki `.battle-*` kuralları artık kullanılmıyor (ölü kod); dosya benim değil, dokunmadım.
7. **Testler `npm test` içinde otomatik çalışmaz:** `tests/**` 10'un alanı olduğundan yalnızca yeni dosya ekledim; `tests/run.ts`'e `import './battle-center.test';` satırı eklenmeli (denendi, 77/77).
8. **Rakip yenileme düşümü arayüz kodunda:** `B.raid.rerollGold` için `shared/rules` içinde fonksiyon yok. Tek `update` ile atomik yaptım; 10'dan `rerollOpponents(save, rng, now)` benzeri bir kural önerilir.
9. **Başarım ödülü** yalnızca `applyBattleResult` sonunda verilir (kural bu); liste bunu "bekliyor" notuyla gösterir, ben tetiklemiyorum.
10. **"Tekrar" (baskın):** `BattleResult.opponent` hisar kimliğini taşımıyor; rakip `botId` + ad ile `save.raid.opponents` içinde aranır, bulunamazsa rakip listesi açılır. Öneri: sonuç tipine hisar `id` eklenmesi.
11. **Denenmeyenler:** gerçek telefon, Safari/iOS, service worker ile çevrimdışı ilk kullanım (tembel parçalar boşta önceden yüklenir ama bu denenmedi), ekran okuyucu, yatay/tablet.

## 9. Diğer görevlerden gereken bağımlılıklar

- **11 (`src/app/battle-launch.ts`):** `startArena {botId?}`, `startRaid {opponent}`, `startDefense` pencerelerini kaydetmeli; savaş bitince `applyBattleResult`'ı **bir kez** çağırıp ardından `shell.open('result', { result, rewards })` demeli (ödülü ben uygulamam). Savaş sahnesi fullscreen katmanını kendisi kapatmalı.
- **10 (`src/sim/index.ts`, `shared/**`):** `generateOpponents`, `botFarm` (TROOP_API §7 imzaları); balance metinlerinin temaya çevrilmesi (bölge/bot/görev/başarım); `rerollOpponents` kuralı (öneri); `BattleResult` için hisar `id` (öneri); `tests/run.ts` satırı.
- **6 (`deck` / `army` pencereleri):** kayıtlıysa kullanılır, değilse Kartlar sekmesine gidilir.
- **1 / 2 / 5 (sanat):** kart/sandık/hisar görselleri (§8-4).
- **9 (`src/screens/clan/**`):** mevcut Görevler sekmesi de günlük ödül/görev/sandık gösteriyor; çakışmaz (kurallar aynı, talepler tek seferlik) ama aynı bilgi iki yerde. 9 kendi sekmesini sadeleştirirse veya buraya yönlendirirse `shell.open('quests' | 'daily' | 'chests')` kullanılabilir.
