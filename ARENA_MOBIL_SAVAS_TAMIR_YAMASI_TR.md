# Arena — Mobil savaş, kamera ve performans yaması

**Temel kaynak:** Kullanıcının yüklediği `Arena-tam-birlesik-guncel.zip` içindeki `Arena-main/` projesi.

## Düzeltilen alanlar

### Ekran yerleşimi ve yakınlaştırma
- Savaş ekranının kök yerleşimine taşma/ölçü sınırları eklendi; sahne ve alt kart paneli dar ekranlarda ayrı ayrı küçülebilir.
- `100dvh` desteğiyle Android tarayıcısının adres çubuğu açılıp kapandığında kullanılabilir yükseklik güncellenir.
- Krallık Arenası açılış kamerası tüm oyun alanını ve kale yüksekliği için ayrılan payı hesaba katar; dar/kısa ekranlarda zorunlu minimum zoom nedeniyle saha kesilmez.
- Krallık Arenası'nda kart seçili değilken iki parmakla yakınlaştırma ve yakınlaştırılmış sahada tek parmakla kaydırma eklendi.
- Hisar Baskını kamera sığdırması tüm 16×16 alanı ve yapı payını temel alacak şekilde değiştirildi; pinch hareketinden bir parmak kalkınca kalan parmakla kaydırma devam eder.

### Dokunmatik ve kullanıcı arayüzü
- Savaş tuvalinde tarayıcı kaydırma/zoom jestleriyle oyun girdisinin çakışmasını önlemek için tuvalin dokunmatik davranışı ayrıldı.
- Hisar Baskını alt birlik şeridinde yatay kaydırma korunurken kart/büyü seçimleri dokunmatik sürüklemeyle çalışmaya devam eder.
- Kısa ekranlarda kartlar, üst kontrol alanı ve enerji/raid barı daha kompakt hale gelir.

### Akıcılık ve çizim yükü
- Savaş görünümleri mevcut otomatik grafik kalite bekçisine bağlandı. Otomatik kalite low/medium/high arasında değiştiğinde canvas piksel oranı ve parçacık bütçesi de güncellenir.
- Efekt parçacıklarının her kare `filter()` ile yeni dizi üretmesi kaldırıldı; diziler yerinde sıkıştırılır.
- Krallık Arenası çizim sırası her kare geçici callback nesneleri oluşturmadan yeniden kullanılır.
- Hisar Baskını çizim sırası, duvar koordinatları ve yıkıntı taşları için yeniden kullanılabilir koleksiyonlar/önbellek kullanılır.

### Görsel iyileştirme
- Varsayılan ahşap arena zemini daha sıcak, okunaklı tahta tonlarına geçirildi; saha kontrastı ve zemin ayrıntıları artırıldı.

## Dosyalar

- `src/art/arena.ts`
- `src/battle/ArenaView.ts`
- `src/battle/RaidView.ts`
- `src/battle/fx.ts`
- `src/styles/arena.css`
- `src/styles/base.css`
- `tests/battle-camera.test.ts` (yeni kamera sınır testi)
- `tests/run.ts` (yeni testi ana test listesine ekler)

## Uygulama

Yama ZIP'ini proje kök dizinine çıkarın ve dosyaların üzerine yazılmasına izin verin. Örneğin GitHub projesinde `Arena-main/` klasörünün içine aynı yollarla kopyalayın. Ardından normal proje komutlarıyla doğrulayın:

```bash
npm ci
npm run verify
```

## Bu oturumda yapılan doğrulama

- `tsc --noEmit -p tsconfig.json`: **başarılı**.
- Test paketi: **514/514 geçti**. Testler Node 22 üzerinde TypeScript transpile uyumluluk yükleyicisiyle çalıştırıldı; bu nedenle sonuç `npm test` komutunun yerini alan resmî CI çalıştırması olarak sunulmamalıdır.
- `npm run build` bu ortamda çalıştırılamadı; proje bağımlılıkları kurulu değildi ve `vite` komutu bulunmuyordu. Paket kaynağına erişim zaman aşımı nedeniyle bağımlılık kurulumu tamamlanamadı.

## Açık doğrulama sınırı

Gerçek Android telefonlarda farklı çözünürlükler, ekran döndürme, 60/90/120 Hz, uzun maçlar ve dokunma hassasiyeti fiziksel olarak test edilmedi. Bu nedenle her cihazda donma/kasma tamamen bittiği veya görsel sonucun referans oyunla birebir olduğu iddia edilmez. Bu yama, kaynak kodda tespit edilen yerleşim/kamera/dokunma ve çizim yükü sorunlarını hedefler; fiziksel cihaz kabul testi ayrıca yapılmalıdır.
