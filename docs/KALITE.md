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
- `src/art/icons.ts` — gerçek SVG ikonlar (HUD + sekmeler). Çizilmeyen adlar yer tutucu kalır; `placeholderIcons()` listeyi verir.
- `shared/rules/farm.ts` — `totalBuilders`, `findFreeSpot(…, near?)` eklendi.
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

- `npm run typecheck` ve `npm test` her teslimde yeşil olmalı. Test sayısı yamadan önce 45+, yamayla 52.
- Saf mantık (`farmview`) birim testli: görünüm merkezi, yakınlaştırma sabit noktası, kaydırma yönü, kıstırma, dışbükey zarf, dokunma seçimi (üst/arka yapı), yerleştirme kıstırma/döndürme, yapı durumu, baloncuk eşiği, HUD modeli, `findFreeSpot`.
- Görsel denetim: `vite` + Playwright ile 390×780 @2x ekran görüntüsü alınır (Üs, seçim, mağaza, yerleştirme). Hata ayıklama kancası: `?debug=1` → `window.__farm`.
- Elle kontrol listesi (her sürümde): aç → kaydır/yakınlaştır → yapı seç → geliştir → toplan → taşı → yeni yapı kur → çit döşe → mağazada kilitli yapı → sekme değiştir ve geri dön (üst çubuk geri gelmeli).

## 6. Teslim kontrol listesi

- [ ] `npm run typecheck` · `npm test` · `npm run build` temiz
- [ ] Konsolda hata/uyarı yok (yazı tipi ağı hariç)
- [ ] 320, 390, 480 px genişlikte HUD üst üste binmiyor
- [ ] Seçim/yerleştirme çubuğu sekme çubuğunu kapatmıyor
- [ ] Kayıt şeması değişmedi (eski kayıt açılıyor)
- [ ] Yeni metinler Türkçe, "Ü/ğ/ş" doğru; sayılar `fmtNum`, süreler `fmtDur`
- [ ] GDD'deki özgün marka kuralı ihlal edilmedi

## 7. Bilinen eksikler / sıradaki işler

1. **Kalkan / koruma süresi** (Baskın sonrası) — kayıt modeli gerekir, HUD'da yer ayrıldı.
2. Dekor kaldırma (ağaç/kaya sökünce ödül) ve yapı alanı genişletme.
3. Yapı geliştirme ipucu oku (parası yeten yapıda zıplayan yeşil ok).
4. Çit için sürükleyerek çoklu döşeme.
5. Kalan yer tutucu ikonlar (`placeholderIcons()`): yapı, birlik, kart ve arayüz ikonları.
6. Üs ↔ Baskın görünümünün aynı `world.ts` çizimini paylaşması (hasar/duman için `hp01`, `hit` alanları hazır).
7. Gerçek cihazda performans ölçümü (düşük seviye Android) ve gerekirse yapı çizimini önbelleğe alma.
8. Ses: yapı tamamlandı / toplama için ayrı efekt dosyaları.
