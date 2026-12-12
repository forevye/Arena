# Arena — Kalite Rehberi

Kaliteye dair her şey bu dosyadadır: hedef görünüm, Üs ekranı temeli, performans/erişilebilirlik bütçeleri, test ve teslim kontrol listeleri, bilinen eksikler.

## 1. Hedef görünüm (Üs ekranı)

Referans: telefonda dikey tam ekran; 560 px ve üzeri geniş emülatör/masaüstünde yatay tam ekran bir "köy kurma" ekranı (izometrik üs + oyun HUD'ı). Dar telefonlarda yatay kullanım için dikey tutma uyarısı korunur. Yalnızca **düzen ve okunabilirlik** referans alınır; marka, karakter, isim, ikon ve çizimler özgündür (bkz. `docs/GDD.md` özgün marka kuralı).

| Bölge | İçerik |
|---|---|
| Sol-üst | Seviye rozeti + oyuncu adı + XP çubuğu; altında kupa ve boştaki inşaatçı (`boşta/toplam`) |
| Sağ-üst | Altın (depo doluluk çubuğuyla), öz, mücevher çubukları; ikon çubuğun sağ ucuna taşar |
| Sol kenar | Hızlı kısayollar: Görev (ödül varsa kırmızı nokta), Kart |
| Sol-alt | **SALDIR!** (Arena sekmesine gider) |
| Sağ-alt | **MAĞAZA** (kurulabilir yapılar, küçük resimli) |
| Orta | Sürüklenebilir, yakınlaştırılabilir izometrik köy; çevresi orman |
| Alt orta | Yapı seçilince seçim çubuğu (Geliştir / Topla / Taşı / Hızlandır / Bilgi); yerleştirmede ✕ ↻ ✓ çubuğu |

Etkileşim: sürükle = kaydır · iki parmak / tekerlek = yakınlaştır · yapıya dokun = seç · üretim baloncuğuna dokun = topla · yerleştirmede ızgara + yeşil/kırmızı kareler, ghost'u sürükle ya da boş yere dokun.

## 2. Temel mimari (bu yamayla atılan)

- `src/screens/farm/index.ts` — ekran: tuval, HUD, girdi, seçim, yerleştirme, mağaza. Kural değiştirmez; hepsi `shared/rules/farm` çağrılır.
- `src/app/pure/farmview.ts` — **saf** mantık (DOM yok): kamera görünümü, kaydırma/yakınlaştırma, dokunma→yapı eşleme, yerleştirme kıstırma, yapı durumu, üretim baloncuğu, HUD modeli. Hepsi testlidir.
- `src/art/world.ts` — izometrik çizim: zemin, 10 yapı türü, 14 dekor, orman arka planı, mağaza küçük resmi. Görsel dosya yok; hepsi kodla çizilir.
- `src/art/icons.ts` — HUD, sekmeler, yapılar, birlikler ve kartlar için özgün SVG ikonlar; bu yamada `placeholderIcons()` boş hale getirildi.
- `shared/rules/farm.ts` — `totalBuilders`, `findFreeSpot(…, near?)`, genişletilebilir yapı sınırları, dekor sökme/ödül, alan genişletme ve çit hattı kuralları.
- `shared/save.ts` — eski v2 kayıtlarını bozmadan isteğe bağlı `areaLevel` ve `clearedDecor` alanlarını temizler/yükler.
- `shared/balance/game_balance.json` — alan genişletme fiyatları ve dekor ödülleri tek denge kaynağında tutulur.
- Önbellekler: arka plan ve zemin ayrı tuvale çizilip yalnızca kamera/boyut değişince yenilenir; yalnız yapı/dekor her karede çizilir.

## 3. Kalite bütçeleri

| Konu | Hedef |
|---|---|
| Kare hızı | Orta sınıf telefonda 60 fps; 30 fps altına düşme yok. Ayarlarda `quality: low` → DPR 1 |
| Ana paket | JS gzip ≤ 60 KB (şu an ≈ 49 KB), CSS gzip ≤ 12 KB |
| Dokunma hedefi | ≥ 44 × 44 css px (Üs düğmeleri 46–92 px) |
| Yazı | HUD sayıları ≥ 14 px, koyu/yarı saydam plaka üstünde beyaz + kenar |
| Hareket | `reducedMotion` açıkken animasyon zamanı donar (bayrak, ateş, baloncuk) |
| Dikey ekran | 320–480 px genişlikte yatay taşma yok; tüm yapı alanı en uzak yakınlaştırmada sığar |
| Geniş emülatör | 560 px ve üzeri yatay ekranda Üs tam alanı kullanır; oyuncu/kaynak HUD'ı ve alt köşe eylemleri görünür |
| Çevrimdışı | Üs ekranı ağsız çalışır (yerel kayıt) |

## 4. Görsel kalite kuralları

1. Her şeyin kalın koyu dış çizgisi (`INK`) ve yüz başına ışık vardır; düz renk yüzey yok.
2. Işık yönü sabit: sol-üst. Gölge sağ-alta.
3. Okunabilirlik önce: silüet 1 saniyede tanınmalı (ahır=kırmızı, kule=gri taş, kamp=çadır, tarla=sıralar, lab=mor çatı).
4. Seviye, görünümle okunur (ahırda silo/bayrak, çitte taş, kulede yükseklik); rakam yalnız seçim çubuğunda.
5. Durum her zaman görünür: inşaat/geliştirme = iskele + sayaç; dolu üretim = baloncuk; seçili = parlayan çerçeve.
6. Tema bölgeye göre değişir (`regionOf`): çayır, buğday, orman, kar, krallık — zemin, ağaç ve dekor birlikte.

## 5. Test stratejisi

- TypeScript denetimi ve testler her teslimde yeşil olmalı. Bu yamadan sonra toplam test sayısı 56.
- Saf mantık (`farmview`) birim testli: görünüm merkezi, yakınlaştırma sabit noktası, kaydırma yönü, kıstırma, dışbükey zarf, dokunma seçimi (üst/arka yapı), yerleştirme kıstırma/döndürme, yapı durumu, baloncuk eşiği, HUD modeli, `findFreeSpot`.
- Bu yamaya eklenen testler: genişletme sınırı ve kayıt uyumluluğu, dekor ödülünün tek sefer verilmesi, çit hattında kısmi harcama olmaması, ikon kataloğunda yer tutucu kalmaması.
- Görsel denetim: `vite` + Playwright ile 390×780 @2x ekran görüntüsü alınır (Üs, seçim, mağaza, yerleştirme). Hata ayıklama kancası: `?debug=1` → `window.__farm`.
- Elle kontrol listesi (her sürümde): aç → kaydır/yakınlaştır → yapı seç → geliştir → toplan → taşı → yeni yapı kur → çit döşe → mağazada kilitli yapı → sekme değiştir ve geri dön (üst çubuk geri gelmeli).

## 6. Teslim kontrol listesi

- [x] Kaynak ve test TypeScript denetimleri temiz; 56 testin tamamı TypeScript'ten CommonJS'e derlenerek Node test koşucusunda geçti.
- [ ] `npm test` / Vite üretim derlemesi: bu çalışma ortamında yerel `tsx` ve Vite bağımlılıkları kurulu olmadığından npm betikleri doğrudan çalıştırılamadı.
- [ ] Tarayıcı/Playwright görsel kontrolü ve gerçek cihaz performans ölçümü.
- [ ] Konsolda hata/uyarı yok (tarayıcı kontrolü bekliyor).
- [ ] 320, 390, 480 px genişlikte HUD üst üste binmiyor (tarayıcı kontrolü bekliyor).
- [ ] Seçim/yerleştirme çubuğu sekme çubuğunu kapatmıyor (tarayıcı kontrolü bekliyor).
- [x] Eski v2 kayıtları açılır; yeni alanlar isteğe bağlıdır ve kayıt sürümü değiştirilmedi.
- [x] D1/Worker yapılandırması ve veritabanı şeması bu yamada değiştirilmedi.
- [x] Yeni metinler Türkçe; sayılar `fmtNum` ile biçimlenir.
- [x] GDD'deki özgün marka kuralı ihlal edilmedi.

## 7. Bilinen eksikler / sıradaki işler

1. **Kalkan / koruma süresi** (Baskın sonrası) — kayıt modeli gerekir, HUD'da yer ayrıldı.
2. [Tamamlandı] Dekor sökme ve tek seferlik altın ödülü; iki kademeli üs alanı genişletme.
3. [Tamamlandı] Yükseltilebilir ve bedeli karşılanabilir yapılarda hareketli yeşil geliştirme oku.
4. [Tamamlandı] Çitleri sürükleyerek çoklu döşeme; hat önizlemesi ve tek işlemde doğrulama/harcama.
5. [Tamamlandı] `placeholderIcons()` boş; katalogdaki ikon adları için özgün SVG çizimleri mevcut.
6. Üs ↔ Baskın görünümünün aynı `world.ts` çizimini paylaşması (hasar/duman için `hp01`, `hit` alanları hazır); mevcut kaynakta ayrı bir oynanabilir baskın ekranı bulunmadığından bu entegrasyon ertelendi.
7. Gerçek cihazda performans ölçümü (düşük seviye Android) ve gerekirse yapı çizimini önbelleğe alma.
8. [Kısmen tamamlandı] Yapı tamamlanması, kaynak toplama ve dekor sökme için ayrı üretilen WebAudio efektleri eklendi; gerçek cihaz ses kontrolü bekliyor.
