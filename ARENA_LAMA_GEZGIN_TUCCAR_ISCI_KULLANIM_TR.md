# ARENA — Lama Kervanlı Gezgin Tüccar ve Sözleşmeli İşçiler

Bu özellik seti Arena projesine eklenmiştir. İnsanlar alınıp satılan eşya/köle olarak modellenmez; oyuncu tüccardan ücretli iş sözleşmesi yaparak işçiyi ekibine katar.

## Oyun içi kullanım
- **Pazar → Gezgin** sekmesini aç.
- İlk lama kervanı, kayıtlı oyun zamanına göre başlangıçta yaklaşık 4–8 dakika içinde planlanır.
- Tüccar ziyaretinde sınırlı stok açılır; stokta bir işçi sözleşmesi ve dönüşümlü nadir çiftlik dekorları bulunur.
- Tüccar yaklaşık 25 dakika sonra ayrılır. Sonraki gelişler yaklaşık 6 saatlik aralıklarla, küçük bir rastgele sapmayla planlanır.
- En fazla 4 sözleşmeli işçi ekibe alınabilir.

## İşçi görevleri
- **Madenci:** Altın Madeni veya Laboratuvar kurulmuşsa gönderilebilir. Görev 18 dakika sürer; tamamlandığında altın ve öz getirir.
- **Çiftçi:** Tarla alanı varsa gönderilebilir. Görev 10 dakika sürer; ürün getirir. Ambar doluysa ödül kaybolmaz, yer açınca tekrar toplanabilir.
- **Usta:** Devam eden bir inşaat varsa gönderilebilir. Gönderildiğinde inşaat süresini anında azaltır; görev 12 dakika sonra tamamlanır.
- Her görev için küçük bir altın iş ücreti alınır. İşçi aynı anda tek görevde olabilir.

## Kayıt uyumluluğu
Yeni `workforce` kayıt alanı nedeniyle içerik kayıt sürümü 5'ten 6'ya yükseltildi. Eski kayıtlar normalize edilerek yeni varsayılan alanlarla açılır. Daha yeni (7+) sürüm kayıtları eski istemcide yanlışlıkla ezilmesin diye engellenir.

## Değişen / eklenen önemli dosyalar
- `shared/contract/v3.ts` — işçi ve tüccar veri tipleri, varsayılan kayıt
- `shared/save.ts` — workforce veri temizliği ve kayıt sürümü
- `shared/workers/index.ts` — ziyaret, satın alma, görev ve ödül kuralları
- `src/screens/market/index.ts` — Gezgin sekmesi ve işçi arayüzü
- `src/styles/garden.css` — tüccar/işçi kartları ve mobil düzen
- `public/art/llama-caravan.svg` — özel lama kervanı çizimi
- `tests/workers-trader.test.ts` — yeni özellik testleri
- `tests/run.ts` — yeni test dosyasının ana test paketine eklenmesi

## Kurulum
**Tam ZIP:** projeyi komple bununla değiştirerek kullan.

**Yama ZIP:** içindeki `Arena-main/` klasörünün dosyalarını mevcut projenin aynı yollarının üzerine kopyala. Önce mevcut kayıt/proje yedeği al.

## Doğrulama
- `tsc --noEmit -p tsconfig.json` başarılı.
- `tests/run.ts`: 520 test başarılı, 0 başarısız.
- ZIP bütünlük kontrolü yapıldı.
- Bu ortamda gerçek Android cihaz üzerinde FPS ve dokunmatik kabul testi yapılmadı; Vite üretim derlemesi de bağımlılıklar kurulu olmadığı için çalıştırılmadı.

## Görsel kapsam notu
Gezgin tüccar, Pazar içindeki **Gezgin** sekmesinde özgün lama kervanı illüstrasyonu ve zamanlı ziyaret/alışveriş arayüzüyle görünür. Şu an oyun dünyasında serbestçe dolaşan, harita üzerinde gerçek zamanlı yürüyen bir 3D NPC değildir.
