# Karakter görsel evrimi (kart seviyesi 1–8)

Kart seviyesi arttıkça 10 birliğin dış görünüşü gelişir. **Yalnızca görsel**: oyun dengesi, kayıt dosyası ve savaş kuralları değişmedi.
Seviye kaynağı kartın gerçek seviyesidir (`save.cards[id].lv`, savaşta `ArenaUnit.level` / `RaidUnit.level`).
Önizleme görselleri: `docs/evolution/` (her birlik için Sv 1–8: kart, savaş boyutu bekleme + saldırı, portre; ayrıca gerçek savaş boyutunda tüm birimler).

## Seviye basamakları

| Sv | Ad | Ne değişir |
|---|---|---|
| 1 | Acemi | Taban çizim (eski görünüm, birebir aynı) |
| 2 | Güçlendirilmiş | Küçük iyileştirmeler: altın bağlar, perçinler, bantlar |
| 3 | Tecrübeli | Yeni küçük teçhizat: halkalar, tılsımlar, kol zırhı, parşömen |
| 4 | Seçkin | **Büyük eşik**: siluet değişir (yele/tepelik, katmanlı omuzluk, büyük boynuz/kristal, silah gelişimi) |
| 5 | Usta | Malzeme yükselmesi, ikinci renk vurgusu (altın işleme, magma, turkuaz), kenar yansımaları |
| 6 | Destansı | Birime özgü rün/enerji: ışımalar ve az sayıda parçacık |
| 7 | Efsanevi | Arma/madalyon, daha zengin zırh, küçük siluet farkı (kanat, taç, boynuz uçları) |
| 8 | Şampiyon | **Son form**: en görkemli görünüm, kenar ışığı, ölçülü aura |

Her birlik için seviye başına açılan parçaların Türkçe adları `evolutionUnlocks(id, level)` ile alınır (seviye atlama bildirimi için).

## Kod yapısı

- `src/art/animals/evolution.ts`: `clampVisualLevel`, `evolveUnit`, `evolutionUnlocks`, `evolutionUnlocksBetween`, `evoTierName`, `isMajorEvoLevel`.
- `src/art/animals/evo/`: `types.ts`, `gear.ts` (ortak teçhizat: tüy, yele, kanat, kemik/diş, rün, kristal…), `fx.ts` (kalite ölçeği), 10 birim dosyası, `index.ts` (kayıt).
- Çalışma biçimi: seviye 1 = taban `UnitDef` (aynı nesne). Seviye ≥ 2 için taban kopyalanır, her parçanın boyayıcısı "arka katman → taban → ön katman" olarak sarılır, boyanan alan (`bb`) ve kart kadrajı gerekirse genişler. Katmanlar parça bitmap'ine **bir kez** boyanır; yalnızca seviye 6+ ışık/parçacıklar kare başına çizilir.
- `rig.ts`: bake önbellek anahtarına seviye eklendi + 72 MB'lık LRU bütçesi (80 kademe kombinasyonu RAM'i şişirmesin).
- Yeni API (hepsi isteğe bağlı, eski çağrılar aynen çalışır): `drawAnimalSprite(..., { visualLevel })`, `getCardArtUrl(id, level?)`, `getPortraitUrl(id, level?)`, `avatarUrl(id, level?)`, `resolveUnit(id, level?)`, `initArt(onProgress?, levels?)`.

## Oyun içi bağlantılar (küçük değişiklikler)

`src/battle/ArenaView.ts`, `src/battle/RaidView.ts` (savaş sprite'ı, hayalet önizleme, el kartı, sıradaki kart) · `src/ui/card.ts` (`artLevel` seçeneği; "Sv" rozeti olmadan seviyeli illüstrasyon) ·
`src/screens/cards/parts.ts`, `src/screens/clan/index.ts` · üs içi birlikler: `src/art/life/sim.ts` (`levelOf`), `src/art/life/draw.ts`, `src/screens/farm/index.ts` · açılış hazırlığı: `src/main.ts` (oyuncunun gerçek seviyeleri önceden hazırlanır).
Başka biri bu dosyalara dokunduysa `.patch` dosyasını `git apply --3way` ile uygulamak çakışmaları işaretler.

## Performans (headless Chromium, yazılım render; 30 sprite/kare)

- Seviye 1: 1,55 ms/kare · Seviye 8: 1,79 ms/kare (≈ +%15). Düşük kalite modunda parçacıklar kapanır, ışımalar azalır (`fx.ts`).
- 10 birlik × seviye 8 ilk üretim: ≈ 127 ms (tembel, ilk görünümde); 80 kombinasyonun tamamı: ≈ 350 ms. Kart illüstrasyonları (10 × Sv 8): ≈ 95 ms.
- Açılışta yalnızca oyuncunun sahip olduğu seviyeler önceden hazırlanır; kalanı ilk çizimde üretilir.

## Test ve denetim

- `npm test` → yeni `tests/animal-evolution.test.ts` (10 test): seviye sıkıştırma, geriye uyum, yapı korunumu, önbellek, `bb`'nin küçülmemesi, 6 durum × 8 seviye sonlu poz, açılan parça listeleri.
- Görsel denetim: `npm run dev` → `/src/art/animals/_lab.html?mode=evo` (tüm birimler, Sv 1–8), `?mode=evo&u=hellbrute&lv=1,4,8&dpr=2`, `?mode=evosize` (gerçek savaş boyutu), `?mode=bounds&lv=2-8` (kırpılma denetimi; `clipped:true` çıkmamalı).

## Bilinen sınırlar

- Seviye 2–3 farkları bilerek küçüktür; kart boyutunda görünür, savaş boyutunda zor seçilir (büyük farklar 4 ve 8'de).
- Yüksek seviyelerde yele/boynuz/kristal yüksekliği arttığı için kart kadrajı birliği hafifçe küçültür (tam sığsın diye).
- Seviye atlama ekranında "önce/sonra" karşılaştırması bu yamada yok; ona ait veri hazır: `evolutionUnlocksBetween(id, eskiSv, yeniSv)`.
