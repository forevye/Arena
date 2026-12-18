# ARENA — Hisar Ana Döngüsü Yaması

**Paket türü:** Yalnızca değişen dosyalar; mevcut GitHub deposunun köküne çıkarılıp aynı konumlardaki dosyaların üzerine yazılmalıdır.

## Yapılan değişiklikler

- Üs ekranı, yeni ve mevcut kayıtlarda yalnızca bir kez **Gotik Hisar** görünümünü varsayılan yapar. Oyuncunun çiftlik/dekor verileri silinmez; **Yaşayan Dünya** görünümü düzenleme menüsünden yeniden seçilebilir.
- Üst durum şeridine kupaya ve inşaatçıya ek olarak **baskına gerçekten gönderilebilen birlik sayısı** ve **başlangıç kalkanının kalan süresi** eklendi.
- Ordu göstergesi, garnizona ayrılmış birlikleri baskın gücüne dahil etmez. Göstergeye dokunmak birlik/ordu yönetimini açar.
- Kalkan göstergesine dokunmak dünya haritasını açar.
- Birlik eğitimi tamamlandığında kışla üzerinde kayan tamamlanma yazısı, ayrı bir tamamlanma sesi, ayar açıksa titreşim, bildirim ve ordu göstergesinde kısa vurgu oynatılır.
- Mobil ekranda üst durum şeridi yatay kaydırılabilir; harita alanını gereksiz yere kapatmaz.

## Korunan alanlar

- `server/`, `wrangler.toml`, veritabanı geçişleri, IP Worker ve API uç noktaları değiştirilmedi.
- Paylaşılan kayıt sözleşmesi, oyun dengesi, başlangıç inşaatçı sayısı ve savaş simülasyonu değiştirilmedi.
- Mevcut `ext` verileri, binalar, araziler, dekorlar ve kayıt alanları korunur.
- Gerçek oyuncularla canlı eşleştirme eklenmedi; mevcut baskın sistemi ve bot rakipleri olduğu gibi bırakıldı.

## Değişen dosyalar

- `src/screens/farm/index.ts`
- `src/app/audio.ts`
- `src/styles/farm.css`

## Kontrol durumu

- `tsc --noEmit -p tsconfig.json` — başarılı.
- Tam test çalıştırıcısı bu çalışma ortamında çalıştırılamadı; proje bağımlılıkları kurulu değil (`tsx: not found`).
- `vite build` çalıştırılamadı; `vite` bu çalışma ortamında kurulu değil.
- Test TypeScript kontrolündeki üç `workers-trader.test.ts` tip hatası, yüklenen orijinal ZIP üzerinde de aynı şekilde mevcut; bu yamadan kaynaklanmıyor.

Bu paket yalnızca değişen kaynak dosyaları içerir; tam proje arşivi değildir.
