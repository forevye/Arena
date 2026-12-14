# RAPOR 07 — Görsel kalite ve bitki çizimleri

## Dosya listesi
Değişen / yeni (hepsi "SENİN DOSYALARIN" içinde):
- `src/art/world/terrain.ts` — zemin yeniden yazıldı (değişti)
- `src/art/world/theme.ts` — 5 bölgenin zemin / taş / ahşap / çatı renkleri (değişti)
- `src/art/world.ts` — bina altı gölge (değişti; dışa açık imzalar aynı)
- `src/art/garden/index.ts` — `drawCrop`, `itemIconUrl` (doldu; imzalar aynı)
- `src/art/garden/kit.ts`, `crops.ts`, `items.ts` — yeni
- `tests/garden-art.test.ts` — yeni (10 test; `run.ts`'e EKLENMEDİ, Hesap 10 ekler)
- `RAPOR_07_gorseller/` — önce/sonra ve bitki/eşya görüntüleri + çizim düzeneği betikleri (projeye girmez)

## Ne yaptım
**Zemin (terrain.ts)**
- Satranç paritesi kaldırıldı. Tek koyu taban + 2×2 karelik geniş yumuşak lekeler + her karoya sabit tohumdan 2–3 yuvarlak leke (çamur / patika / ot / koyu gölge). Yapı alanından geçen iki kıvrımlı patika. Taze ot sürgünleri, çatlak, taş kırığı, kemik korundu.
- Karo çizgisi alfa 0.08 (testle doğrulanıyor). Leke katmanı adanın dışına taşmasın diye kırpılıyor. Sis dalgaları 0.07 → 0.04.
- Lekeler renk kovalarına toplanıp kova başına tek dolgu ile çiziliyor; zemin zaten çağıran ekranda tuvale bir kez çizilip önbelleğe alınıyor (`groundC`), dolayısıyla karede ek maliyet yok.

**Renkler (theme.ts)** — 5 tema da tasarım rehberine çekildi
- Zemin luminansı taş rengine göre en fazla %49 (çoğu temada %17–23): "en az %25 daha koyu" şartı testle doğrulanıyor. Zemin doygunluğu bir miktar kısıldı (meadow/forest/kingdom). Rehberin kendi çamur rengi (`#4B3A2E`) doygun olduğundan wheat temasında rehberdeki değer aynen duruyor.
- Taş açık/orta/koyu = `#B4AFA6 / #8C8780 / #5D5A58` (temaya göre hafif tonlu), ahşap rehber değerleri. Çatılar yalnızca rehberdeki üç renk: arduvaz `#4F5E73`, pas `#9A4B2A`, koyu kan kırmızısı `#7A1F2B` (testle doğrulanıyor).
- Genel renk "perdesi": çizim kodumda ekranı kaplayan bir kaplama bulunmadı (testte `fillRect` yok). Sahnedeki tek geniş renk katmanı olan sis hafifletildi.

**Işık / gölge (world.ts)** — bina altı yumuşak oval gölge: `rgba(20,10,25,0.35)`, sağ-alta kaymış (tek ışık yönü sol-üst), `fence` hariç. Taş/ahşap/meşale detayları ve yüz başına 3 ton yapıların mevcut kodunda zaten vardı; renk değişimi sayesinde artık okunuyor.

**Bitkiler (`drawCrop`)** — 5 bitki × 3 aşama, SİLÜETLE ayrılıyor:
- Kül Buğdayı: ince, çok saplı, sivri yaprak, tepede solgun sarı başak · Kemik Kabağı: alçak/geniş, yuvarlak yaprak, kemik beyazı kaburgalı iri kabak · Ay Mantarı: tek gövde + mavi-beyaz benekli şapka (hasatta 3 mantar) · Kan Gülü: tek uzun dikenli sap + koyu kırmızı çiçek · Gölge Üzümü: kazık, dolanan asma, sarkık yapraklar, sarkan mor salkım.
- Aşama 0 küçük filiz, 1 gövde belli, 2 büyük + meyve/çiçek + altın (buğday, kabak, gül) veya mor (mantar, üzüm) ışıltı. Tek ışık yönü, 3 ton, kalın INK çizgi, yer gölgesi. 48 px'te bile ayırt ediliyor (`bitkiler_kucuk_boyut.png`).
- (cx, cy) taban orta noktası, `size` tam boy; rastgelelik yok, aynı girdi aynı çizim.

**Eşya ikonları (`itemIconUrl`)** — 8 ikon 64×64: buğday demeti, kabak, mantar, gül, üzüm salkımı, un torbası, ekmek, iksir şişesi (hepsi farklı silüet). İlk çağrıda bir kez çizilip `toDataURL` ile önbelleğe alınır. DOM yoksa `''` döner. Ekstra (yeni) dışa açık: `paintItemIcon(ctx, id, size)`, `ICON_SIZE`.

## Ne test ettim
- `tsc --noEmit -p tsconfig.json`: hatasız.
- `tsx tests/run.ts`: **152/152 geçti** (değişiklik öncesi ve sonrası).
- `tsx --test tests/garden-art.test.ts`: **10/10 geçti** (15 bitki çizimi, aşama zenginliği, bitkilerin birbirinden farkı, determinizm, 8 ikon, itemIconUrl önbellek, palet kuralları, zemin/karo alfa/perde, 10 bina × 5 tema, kaynakta `Date.now`/`Math.random` yok).
- **Görüntü:** `@napi-rs/canvas` ile gerçek Canvas 2D çıktısı alındı; önce/sonra `RAPOR_07_gorseller/once_sonra_meadow.png`, 5 tema `temalar_sonra.png`, bitkiler/eşyalar `bitkiler_ve_esyalar.png`. Düzenek betikleri `harness/` içinde (yolları kendi makineme göre; sizde yolları değiştirin).

## Eksikler / dürüst notlar
- `tsc -p tests/tsconfig.json` bu ortamda çalıştırılamadı: `node_modules` / `@types/node` yok ("Cannot find type definition file for 'node'"). Yedek bir tsconfig ile (başka bir `@types/node` konumu) çalıştırınca benim dosyamda 0 hata çıktı; `farmview.test.ts` ve `rules.test.ts`'te (benim değilim) 2 `assert.ok` tip hatası görünüyor — bu ortamdaki `@types/node` sürümünden olabilir, doğrulanmadı. Gerçek ortamda `npm run typecheck` bir kez çalıştırın.
- `vite build` çalıştırılmadı (kurulum yok). Gerçek tarayıcı / telefonda görülmedi: görüntüler Node'daki Canvas 2D ile alındı (yazı tipi/antialiasing küçük farklar gösterebilir).
- Rapordaki sorun tarifi "soluk pembe-bej". Depodaki mevcut halin çıktısı ise yeşilimsi-gri zeminli, satranç desenliydi; satranç ve zemin–bina ayrımı sorunlarını giderdim. Canlı ekrandaki pembe-bej `src/art/palette.ts` (THEMES) kullanan başka ekranlardan geliyor olabilir; o dosya benim değil.
- "Gündüz görüntüsü": arka plan çizimi (`drawWorldBackdrop`) gece gökyüzüdür ve gündüz/gece döngüsü benim dosyalarımda yok; karşılaştırma bu gökyüzüyle yapıldı. Akşam/gece `#1B2140` kaplaması eklenmedi (kodda gece/gündüz bilgisi yok).
- Meşale titremesi `reducedMotion` ile ilgili ek bir değişiklik yapılmadı (mevcut yapı kodları `t` parametresiyle çalışıyor; `reducedMotion` çağıran tarafta `t`'yi donduruyor).
- Zemin ışıklı çatlak/kor katmanları ve tema parçacıkları mevcut hâliyle bırakıldı.
- Ekranda ≤3 baskın vurgu rengi: sahneyi gözle kontrol ettim; sayısal ölçüm yok.
- 320 px taşma / 44 px dokunma hedefi: bu işte DOM yok (yalnız Canvas çizimi), uygulanabilir değil.

## İstekler (başkasının dosyasında yapılacaklar)
- Tarla ekranı (`src/screens/...`, kim sahipse): bitkiyi `drawCrop(ctx, crop, stage, cx, cy, size)` ile çizsin (`size` ≈ boy; 40–64 px iyi çalışıyor), envanter/pazar `<img>` için `itemIconUrl(id)` kullansın. `itemIconUrl` DOM yoksa `''` döndürür.
- `src/art/palette.ts` (THEMES) hâlâ eski soluk renkleri taşıyor; arena/diğer ekranlarda aynı soluk görünüm sürerse o dosyanın sahibi tasarım rehberine çekmeli.
- `tests/run.ts`: `import './garden-art.test';` (Hesap 10).
