# ARENA — İki Dünya ve Yaşayan Çiftlik Güncellemesi

Bu belge, kaynak koda eklenen iki tema ve çiftlik/doğa sisteminin kullanımını ve sınırlarını açıklar.

## 1. İki tema aynı projede

- **Yaşayan Dünya:** canlı yeşil çimenler, daha aydınlık gökyüzü, renkli bitkiler, meyve ağaçları ve yumuşak renk paleti.
- **Gotik Dünya:** projedeki mevcut karanlık/gotik görsel kimlik korunur; var olan Gotik paletler ve atmosfer kaldırılmamıştır.
- Çiftlik ekranının sol araç çubuğundaki **Yaşayan / Gotik** düğmesi temayı değiştirir. Seçim kayıt dosyasına yazılır.
- Yeni kayıtlar Yaşayan Dünya ile başlar. Önceki kayıtlar da açılır; tema alanı bulunmuyorsa Yaşayan Dünya varsayılan olur ve düğmeden Gotik'e çevrilebilir.
- Mevcut bölge/tema kimlikleri korunur; Yaşayan Dünya paleti mevsime göre de değişir.

## 2. Doğa Marketi — satın alınabilir 19 öğe

Pazar ekranındaki **Doğa Marketi** sekmesinden alınabilir:

**Meyve ve gölge ağaçları:** Kiraz, elma, şeftali, armut, portakal, erik, meşe ve söğüt.

**Bahçeler:** Renkli çiçek bahçesi ve lavanta bahçesi.

**Su ve çevre öğeleri:** Kıvrımlı dere, küçük şelale, tahta köprü, taş köprü, su değirmeni, nilüferli gölet, ördekli gölet, taş çeşme ve balıkçı iskelesi.

Satın alınan öğe çiftliğin uygun boş dekor alanına otomatik yerleştirilir. Her oyuncu çiftliğinde en fazla 32 özel öğe bulunabilir. Bir öğe seçildiğinde **Depoya kaldır** ile kaldırılır; öğe kaybolmaz, dekor envanterinde saklanır ve daha sonra yeniden altın ödemeden yerleştirilebilir. Yerleştirme konumu otomatik seçilir; bu sürümde serbest sürükle-bırak editörü yoktur.

## 3. Hasat ve üretim bağlantıları

- Kiraz, elma, şeftali, armut, portakal ve erik ağaçları meyve üretir.
- Lavanta bahçesi lavanta üretir.
- Hasat zamanı geldiğinde çiftlikteki ağaç/bahçe seçilip **Topla** düğmesine basılır. Ürünler Doğa Marketi stoğuna eklenir.
- Meyvelerden 3 adet kullanılarak **Karışık Meyve Suyu**, 4 adet kullanılarak **Ev Yapımı Reçel**; 2 lavantadan **Lavanta Kesesi** üretilir.
- Hasat stoğundaki ürünler Doğa Marketi içinden satılarak altına çevrilebilir.
- Kiraz ilkbaharda; şeftali ve portakal yazın; elma, armut ve erik sonbaharda daha verimlidir. Ürünün uygun mevsiminde hasat 3 adet verir ve sonraki üretim süresi kısalır; diğer mevsimlerde 1 adet verir ve üretim süresi uzar.
- Çiftlikte çiçek veya lavanta bahçesi bulunması arı üretim süresini %18 azaltır.

## 4. Mevsim sistemi

Mevsimler kayıt oluşturulma zamanına bağlı olarak her **7 gerçek günde** değişir ve İlkbahar → Yaz → Sonbahar → Kış sırasıyla döner. Mevsimler bütün çiftliği silmez; yerleştirilmiş ağaçlar, dekorlar ve stoklar korunur. Mevsim; zemin, yaprak, çiçek ve gökyüzü renklerini, ayrıca hasat verimini/üretim süresini etkiler.

## 5. Animasyon ve çevre görselleri

Yaşayan Dünya'da gündüz gökyüzü, güneş, bulutlar, yeşil tepeler ve mevsimsel parçacıklar çizilir. Yeni çevre öğelerinde hareketli su/şelale, su değirmeni çarkı, nilüferli su ve ördekler; çiçek/lavanta yakınında arı hareketleri bulunur. Mevcut Gotik dekorlar ve Gotik dünya görünümü korunur.

## 6. Kayıt uyumluluğu

- Kayıt içerik sürümü 4'e yükseltildi.
- Yeni `world.style`, `world.decorations`, `world.assetInventory` ve `world.harvests` alanları kayıt temizleme/migration akışına eklendi.
- Eski kayıtlarda bu alanlar güvenli varsayılanlarla tamamlanır; mevcut kaynak, arazi, bina ve oyun kayıtlarının üzerine yazılmaz.

## 7. Bilinen kapsam sınırları

Bu güncellemede dere, şelale, gölet ve köprü gibi çevre unsurları **marketten alınan ve haritada dekor olarak yerleştirilen öğelerdir**. Mevcut bölge/harita üretimini tamamen yeniden yazan otomatik biyom üreticisi, kendiliğinden kıvrılan arazi nehirleri veya arazi satın alındığında zorunlu olarak orman/gölet/nehir biyomu veren yeni bir dünya jeneratörü bu yamada yoktur. Ayrıca öğeler boş uygun alana otomatik dizilir; oyuncunun tek tek koordinat sürükleyerek yerleştirebildiği bir inşa modu bu sürümde bulunmaz.

## 8. Kontrol ve çalıştırma

Proje kökünde:

```bash
npm install
npm run typecheck
npm test
npm run build
```

Güncelleme sırasında TypeScript kontrolü başarıyla çalıştırılmıştır. Temel doğa/hasat/üretim akışı için ayrıca doğrudan smoke kontrolü yapılmıştır. Bu çalışma ortamında paket kurulumu tamamlanmadığı için `npm test` ve Vite üretim derlemesi burada çalıştırılamamıştır; bu iki komutun yerel ortamda çalıştırılması gerekir.
