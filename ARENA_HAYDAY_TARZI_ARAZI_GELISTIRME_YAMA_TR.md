# Hay Day Tarzı Arazi Geliştirme Görsel Yaması

## Amaç
Yüklenen iki referanstaki canlı çiftlik arazisi görünümünü Arena'nın mevcut arazi genişletme sistemine taşır. Parsel satın alma ve geliştirme kayıt yapısı korunur; yeni kayıt alanı veya veritabanı migration'ı eklenmez.

## Görsel değişiklikler
- Sahip olunan boş parsellerde çiçekli çim, küçük ağaçlar, taş patika ve sınır çiti.
- Tarım alanında dört ekim yatağı, ürün sıraları ve küçük çiçek detayları.
- Merada ahşap çit, mini kümes, yemlik, koyun ve tavuk görselleri.
- Atölye ve depo arazilerinde küçük çiftlik yapısı, taş servis yolu ve sandıklar.
- Kasaba/dekor arazisinde süs havuzu, ağaçlar, çiçek tarhları ve bank.
- Arazi geliştirme seçim panelinde her geliştirme türüne özel renkli görsel önizleme.

## Dokunulan dosyalar
- `src/screens/world/draw.ts`
- `src/screens/world/plot-actions.ts`
- `src/styles/world.css`
- `shared/world/index.ts`

## Uygulama
1. Yama ZIP'ini açın.
2. İçindeki `Arena-main/` klasörünü projenin kök dizinine çıkarın ve aynı isimli dosyaların üzerine yazılmasına izin verin.
3. Uygulamayı yeniden derleyin ve arazi satın alma → Geliştir akışında beş farklı görünümü kontrol edin.

## Doğrulama durumu
- `tsc --noEmit -p tsconfig.json`: başarılı.
- Test paketi bu çalışma ortamında çalıştırılamadı: `tsx` komutu mevcut değil; test tsconfig'i için `@types/node` da kurulu değil.
- Vite üretim derlemesi bu ortamda çalıştırılmadı.
- Canvas görselleri gerçek Android cihazda gözle kontrol edilmedi. Bu nedenle cihaz üzerinde son görsel/performans kabul testi gereklidir.

## Not
Bu değişiklik bir görsel ve arayüz yamasıdır. Arazi geliştirme maliyetleri, arazi satın alma kuralları ve mevcut üretim/ambar etkileri değiştirilmemiştir.
