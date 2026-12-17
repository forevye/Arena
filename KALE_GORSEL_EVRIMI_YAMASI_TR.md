# Lanetli Kale — Seviye Seviye Canlı Renk Evrimi (Yama Notları)

Kale (`barn`) artık seviye atladıkça yalnızca büyümüyor, **renk ve süs olarak da zenginleşiyor**:
Seviye 1 sade ve sönük, Seviye 4 kraliyet şatosu gibi canlı ve altın detaylı.
Yama **yalnızca görseldir**: denge, ekonomi, can, maliyet, kayıt (save) ve sunucu verisine dokunmaz.

Önce/sonra karşılaştırması: `kale_once_sonra.png`

## Seviye tablosu

| Seviye | Ad | Yeni açılan görsel parçalar | Renk canlılığı |
|---|---|---|---|
| 1 | Hisar | Tek renkli çatı, tek sancak, taş basamak | %40 |
| 2 | Güçlendirilmiş Hisar | Boyalı elmas friz kuşağı, çatıda karo şeritleri ve kalçalık parıltısı, kule kuşakları ve asılı sancaklar, kapı sövesi, basamak halısı | %68 |
| 3 | Asil Şato | Yaldızlı saçaklar ve kornişler, zıt renkli merkez kule (kuşaklı), pencere ışımaları, kule flamaları, merkez kule sancakları, altın kapı sövesi | %90 |
| 4 | Kraliyet Şatosu | Cilalı açık taş, altın kornişler ve kaide, altın pencere çerçeveleri, çift sıra sancak, büyük mücevher kristal, altın mühür halkası, yanıp sönen ışıltılar | %100 |

Seviye tanımları kod içinde `KEEP_EVOLUTION` tablosundadır (arayüzde "yeni açılanlar" listesi için kullanılabilir).

## Tema renk takımları (Seviye 4 tam canlılık)

| Tema | Çatı | Merkez kule | Sancak / şerit | Mücevher |
|---|---|---|---|---|
| Sisli Vadi (`meadow`) | kırmızı | kraliyet mavisi | kırmızı + altın | mor |
| Kül Düzlükleri (`wheat`) | kor turuncusu | gök turkuazı | turuncu + altın | kehribar |
| Lanetli Orman (`forest`) | zümrüt | mor | mor + altın | zehir yeşili |
| Buzul Mezarlığı (`snow`) | kobalt mavisi | buz turkuazı | mavi + gümüş-beyaz | buz mavisi |
| Kızıl Taht (`kingdom`) | kan kırmızısı | yaldızlı | kırmızı + altın | kızıl |

Çatı rengi aynı tonun sönük hâlinden canlı hâline geçer (tonlar arası karışım yok), böylece seviye arttıkça yalnızca doygunluk artar.
`Yaşayan Dünya` (living) stilinde Seviye 1 pastel başlar, Seviye 4 doygun renge ulaşır.

## Teknik özet

- **Yeni:** `src/art/world/evolution.ts` — seviye/tema/stile göre renk giysisi (`keepLivery`), seviye tablosu ve çizim yardımcıları (çatı şeritleri, friz, kule süsü, kapı sövesi, pencere ışıması, halı, ışıltı, pencere çerçevesi).
- **Değişen:** `src/art/world/structures-core.ts` — yalnızca `turret`, `pinnacle` ve `drawKeep`. `turret`/`pinnacle` yeni parametreleri **isteğe bağlı** alır; kışla vb. diğer çağıranlar aynen çalışır.
- **Test:** `tests/castle-evolution.test.ts` (8 test) + `tests/run.ts` içine 1 satır.
- Tema paletleri (`GOTHIC`) **değişmedi**; mevcut "çatı rehber renklerinden biri" testi olduğu gibi geçer.
- Çizim deterministiktir (`Math.random` / `Date.now` yok); inşaat ve harabe durumları etkilenmez; hasarlı kalede seviye 4 ışıltıları kapanır.
- Yapının tabanı ve yanları 3×3 alanın içinde kalır (ölçüm: 1 px içeride). Tepe yüksekliği: Seviye 4'te `buildingHeight` değerine tam oturur (orijinal ~7 px altında kalıyordu), diğer seviyelerde orijinalle aynıdır.

## Ek görsel hata düzeltmesi

Orijinal `drawKeep`, kaide kutusunu gövdeden **sonra** çiziyordu; kutunun üst yüzü duvarın alt yarısını düz renkle örtüyor ve tuğlaları gizliyordu.
Kaide artık gövdeden önce çiziliyor: tuğlalar zemine kadar iniyor (tüm seviyelerde).

## Doğrulama

- `tsc --noEmit -p tsconfig.json` temiz.
- `tsx tests/run.ts` → 343 test, 343 geçti (335 mevcut + 8 yeni).
- Temiz orijinal kopyaya `git apply` ile uygulandı ve aynı testler yeniden geçti.
- Gerçek tarayıcı tuvalinde (Chromium) 5 tema × 2 stil × 4 seviye çizilip piksel sınırları ölçüldü.
- Çizim maliyeti (başsız Chromium, yazılım render'ı, tek kale çizimi): Seviye 1 ≈ 0,9 ms (değişmedi), Seviye 2 ≈ 2,1 → 3,0 ms, Seviye 3 ≈ 2,9 → 3,9 ms, Seviye 4 ≈ 3,0 → 4,3 ms. Çerçevede en fazla bir kale çizilir.

## Uygulama

```bash
git apply --check kale-gorsel-evrimi.patch   # önce denetle
git apply kale-gorsel-evrimi.patch           # sonra uygula
npm test
```

Başka yamalarla çakışırsa: `git apply --3way kale-gorsel-evrimi.patch`.
Çakışma ihtimali olan tek yerler `structures-core.ts` (`turret`, `pinnacle`, `drawKeep`) ve `tests/run.ts` (+1 satır). Tarla olayı / ağaç yamaları `scenery` ve `sim` tarafındaysa çakışma beklenmez.

## Kapsam dışı

- Arena savaş alanındaki kale/kule (`drawArenaTower`) seviye verisi taşımadığı için değişmedi.
- Tek seviyeli binalar (kamp, pano, klan salonu vb.) bu yamada yok.
