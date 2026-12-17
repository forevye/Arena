# ARENA — ÜS ARAYÜZÜ + SINIRSIZ ARSA YAMASI (RAPOR)

Bu yama `ARENA_US_ARAYUZ_SINIRSIZ_ARSA_TALIMATI_TR.md` talimatına göre hazırlandı. Yalnızca değişen/yeni dosyaları içerir.

## Nasıl uygulanır
**GitHub (web):** zipi aç → `Arena-main/` klasörünün **içindeki** klasörleri (`shared`, `src`, `tests` ve rapor dosyası) GitHub'da *Add file → Upload files* sayfasına sürükle → *Commit changes*. (`Arena-main` klasörünün kendisini değil, içindekileri yükle.)
**Terminal:** `git apply arena-us-arayuz-yamasi.patch`  (veya zipteki klasörü projenin üstüne aç).

## Yapılanlar
1. **Üs arayüzü çakışmaları giderildi.** Sol dikey 6 düğme, SALDIR/MAĞAZA büyük düğmeleri ve sezon çipinin düğmeyle üst üste binmesi kaldırıldı. Yeni düzen: üstte **tek satır** kaynaklar (ikon + kısa sayı + `+`), altında küçük çipler (kupa · inşaatçı · mevsim), sağda yalnızca 3 küçük araç (Düzenle · Arazi · Üssüm), altta **5'li gezinme: Üs · Birlikler · Savaş · Klan · Mağaza**. 360×800, 360×640 ve 412×915'te kontrol edildi. Tüm düğmeler ≥ 44px.
2. **İkincil menüler ana sekmelerin içine alındı:** Pazar ve Tarla → Mağaza penceresi; Yaşayan/Gotik tema → Düzenle penceresi; Harita → Savaş ekranında kısayol; Profil → üstteki oyuncu rozeti; Görevler → Klan sekmesi.
3. **Çevre arsalar ana Üs ekranında.** Ana ada (0,0) parseldir; çevresindeki parseller (kilitli / satın alınabilir / senin / rakip BOT) aynı tuvalde görünür. Kamera **sınırsız** gezilir, görünen parseller kamera hareketiyle üretilir (`worldPlotAt`); "Arazi" düğmesi genel bakışa, "Üssüm" düğmesi (veya Üs sekmesine tekrar dokunmak) eve döndürür.
4. **Tek ve ortak arsa paneli** (Üs ve Harita aynı kartı kullanır): boş+bitişik → *Satın Al* (fiyat gösterilir; altın yetmezse düğme kapalı ve "X altın eksik"); bitişik değil → kilit açıklaması + "Satın Alınabilir Arsaya Git"; senin arsan → *Geliştir / İncele*; rakip → *Rakibi Görüntüle / Saldır*. Panelde en çok bir başlık, bir açıklama, iki eylem.
5. **Arsa görselleri:** kilitli parsel soluk kilit; satın alınabilir parsel altın `+` ve fiyat etiketi; sahip olunan parsel altın çerçeve; sahip olunan bitişik parseller köprüyle ana adaya bağlanır; satın alınca altın parıltı + "Arsa senin!" yazısı + ses/titreşim.
6. **Hata düzeltmesi:** satın alınan ama geliştirilmemiş arsa artık "tarla" gibi çizilmiyor; boş ve düzenlenebilir görünür (çimen, çiçek, altın flama).
7. **Satın alma güvenliği:** altın düşme ve sahiplik tek `update()` içinde; çift dokunuşta ikinci kez altın düşmez (düğme kilidi + 600 ms koruma + kural katmanı); fiyat her zaman `canClaimLand()` sonucundan gelir (arayüz kendi fiyatını hesaplamaz).
8. Savaş sonrası (tam ekran kapanınca) ekranın istediği çubuk durumu geri yüklenir.

## Kural katmanına eklenenler (`shared/world`)
`plotCoord`, `landClaimView`, `landFrontier`, `nearestBuyableLand`. Mevcut fonksiyonların davranışı değişmedi (yalnızca `claimLand` fiyatı listeye eklemeden önce sabitliyor).

## Değişen dosyalar
Yeni: `src/screens/farm/territory.ts`, `territory-draw.ts`, `src/screens/world/plot-model.ts`, `plot-panel.ts`, `plot-actions.ts`, `tests/territory.test.ts`.
Değişen: `shared/world/index.ts`, `src/app/shell.ts`, `src/screens/farm/index.ts`, `src/screens/world/index.ts`, `src/screens/world/draw.ts`, `src/screens/battle/index.ts`, `src/styles/farm.css`, `world.css`, `battle.css`, `tests/run.ts`.

## Test sonuçları
- `tsx tests/run.ts`: **354/354 geçti** (335 eski + 19 yeni).
- `tsc --noEmit` (ana proje): temiz. (`tests/tsconfig` içindeki 2 eski `assert` tip uyarısı yamadan önce de vardı.)
- Tarayıcı (Chromium) ekran kontrolü: Üs, genel bakış, arsa paneli, Harita; konsol hatası yok.

## Bilinen eksikler (dürüst liste)
- `vite build` bu ortamda (ağ yok) çalıştırılamadı; paketleme `esbuild` ile doğrulandı. Kendi makinende `npm run build` çalıştır.
- Satın alınan arsalara **bina yerleştirme** yok: arsalar mevcut "Geliştir" işlevleriyle (tarla, mera, atölye, depo, meydan) kullanılır; bina ızgarası ana adada kalır.
- Sunucu tarafı fiyat yeniden doğrulaması eklenmedi: kayıt mimarisi istemci-otoriterdir. `MAX_OWNED_LAND` (10.000) ve kayıt limitleri değiştirilmedi.
- Talimattaki geniş görsel yenileme (bina/karakter çizimleri, ışık, animasyonlar) kapsam dışı kaldı; yalnızca arayüz, arsa görselleri ve etkileşim yapıldı.
- Üs ekranında uzaklaştırınca çok sayıda parsel çizilir (en çok 220 ile sınırlı); düşük cihazlarda gerçek cihaz ölçümü yapılmadı.
