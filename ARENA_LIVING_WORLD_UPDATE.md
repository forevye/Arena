# ARENA — LIVING WORLD UPDATE

## Bu pakette neler var?

Bu sürüm, önceki `ARENA_HAYDAY_INFINITE_FULL` paketinin üzerine hazırlanmıştır. Eski üs, savaş, kart koleksiyonu, animasyon V2, NPC haritası, pazar ve Cloudflare Worker altyapısı korunmuştur.

### 1. Çiftlik ekonomisi ve hayvancılık

- Eşya sözleşmesi 14 ürüne genişletildi: 5 ekin, 5 işlenmiş ürün (un, ekmek, iksir, yem, peynir) ve 4 hayvan ürünü (yumurta, süt, yün, bal).
- Yem Değirmeni ve Mandıra olmak üzere iki üretim makinesi eklendi.
- Tavuk, inek, koyun ve arı için hayvan alanları eklendi. Önce dünya haritasında bir araziyi Mera olarak geliştirmek, sonra hayvan alanını kurmak gerekir.
- Hayvanlar yem tüketir; üretim süresi tamamlandığında ürünleri ambarına toplarsın. Hayvan sayısı, yem maliyeti, zaman ve ambar kapasitesi kontrol edilir.
- Hayvan ürünleri, oyuncunun ilgili hayvan alanı kurulduktan sonra sipariş havuzuna girebilir.
- Ekin ve hayvan ürünleri için ikonlar eklendi. Tarla görünümü artık araştırma bonusunu ve enjekte edilen ürün sürelerini aynı şekilde hesaplar.

### 2. Satın alınan ülke arazisini geliştirme

Satın alınmış parsel, bir defa olmak üzere beş işlevden birine dönüştürülebilir:

| Geliştirme | Oyun etkisi |
|---|---|
| Tarım Alanı | Bahçeye 2 ekilebilir parsel ekler. |
| Mera | Hayvan alanı kurulumunu açar. |
| Atölye Bölgesi | Makine ve hayvan üretim sürelerini her alan için %2 azaltır (toplam azaltım %25 ile sınırlı). |
| Depo Bölgesi | Ambar kapasitesine +50 ekler. |
| Kasaba Meydanı | Sipariş/kervan altın ödüllerine %3 bonus verir. |

- Kamera çevresindeki NPC/boş parseller prosedürel olarak üretilir; tüm dünya aynı anda yüklenmez.
- Kayıtlı sahip olunan arazi üst sınırı 10.000 parseldir. Bu nedenle harita genişleyebilir ama kayıt/oyun ekonomisi bakımından matematiksel olarak sınırsız sahiplik değildir.
- Parseller yalnızca kendi arazine dört yönden bitişikse satın alınabilir. Fiyat sahip olunan parsel sayısına göre yükselir.

### 3. Üretim ve ilerleme

- Mevcut üretim, sipariş, tezgâh ve kervan akışları yeni ürünleri destekleyecek şekilde güncellendi.
- Üretim makinesinde her 10 başarılı toplamada +1 ek ürün veren makine ustalığı eklendi; ilerleme üretim kartında görünür.
- Altı kalıcı araştırma eklendi: Tohum Bilimi, Hayvancılık, Mekanizasyon, Ticaret Ağı, Tahkimat ve Gelişmiş Depolama.
- Pazara Araştırma ve Etkinlik sekmeleri eklendi.
- Pazartesi UTC'de yenilenen Bereket Festivali; hasat, hayvan ürünü, makine ürünü, sipariş ve baskın hedefleriyle ödül verir.

### 4. Garnizon ve baskın savunması

- Oyuncu, sahip olduğu uygun birliklerden en fazla 6 tanesini garnizona atayabilir.
- Garnizona ayrılan birlikler saldırı rezervinden düşülür; aynı birlik sayısı hem saldırı hem savunma için kullanılamaz.
- Savunma simülasyonunda garnizon birlikleri savunmacı takım olarak oluşturulur ve saldıran takıma karşı savaşır.
- Tahkimat araştırması garnizon canına %10 bonus verir.

### 5. Çevrimiçi hesap

- Profil ekranına hesap oluşturma, giriş/çıkış ve D1 üzerinden komşu oyuncuları listeleme arayüzü eklendi.
- İstemci seviye/kupa istatistiklerini sunucuya bildirebilir.
- Sunucu hesap oturumunu, koruma süresini, komşu koordinatlarını, saldırı kilidini ve günlük saldırı sınırını kontrol eden API uçlarına sahiptir.

## Açıkça tamamlanmamış / sınırlı kalanlar

Bu ZIP çalışır oyun kodu ve testleri içerir; fakat aşağıdaki maddeleri tamamlanmış gibi göstermiyorum:

1. **Tek parça Hay Day çiftlik haritası henüz yok.** Bahçe/ekim ekranı, izometrik üs haritasından ayrı kalır. “Tarım Alanı” geliştirmesi mevcut bahçeye iki tarla hücresi ekler; satın alınan dünya parselinin içine doğrudan ekin, ahır veya fabrika yerleştiren tek bir ortak dekorasyon sistemi değildir.
2. **Bina yerleştirme tüm ülke parsellerine taşınmadı.** Atölye, depo ve mera geliştirmeleri ekonomi/özellik açar; her makinenin dünya haritasında serbestçe taşınması, döndürülmesi ve yol/çitlerle birleştirilmesi henüz yoktur.
3. **Garnizon taktik ekranı temel düzeydedir.** Birlik türü/adedi seçilir; harita üzerinde ayrı ayrı savunma koordinatı, devriye rotası veya hedef önceliği düzenleme ekranı bulunmaz.
4. **Arena kartlarına yeni aktif özel yetenek sistemi eklenmedi.** Mevcut kart istatistikleri, hedefleme ve büyü sistemi korunur; rol bazlı özel yeteneklerin tüm savaş simülasyonlarına bağlanması ayrı bir denge/oynanış işi olarak kalır.
5. **NPC biyomları, bölge boss'ları ve dönen etkinlik takvimi tamamlanmadı.** Şu pakette tek bir haftalık etkinlik vardır.
6. **Çevrimiçi oyun tam PvP değildir.** Hesap ve komşu listesi API'si vardır; saldırı başlatma/kilit kontrolü vardır. Ancak gerçek oyuncunun üs kaydının sunucuya senkronizasyonu, savunma üs görüntüsünün haritada gösterilmesi, sunucu tarafından doğrulanan savaş sonucu/ganimet hesabı ve gerçek oyuncuya karşı oynanabilir PvP henüz tamamlanmadı. Tam kayıt hâlâ istemcide yerel depoda tutulur.
7. **Görsel sanatın tamamı yeniden çizilmedi.** Yeni ürün ikonları ve küçük arayüz göstergeleri eklendi; tüm dünya/çiftlik/üretim binaları için ortak yeni sprite seti, yürüyen hayvan animasyonları ve tek sanat dili çalışması sonraki büyük aşamadır.

## Kayıt uyumluluğu

- `contentRev` değeri 3'e yükseltildi.
- Eski `save.ext` verisi alan alan temizlenerek yeni hayvan, araştırma, arazi geliştirme ve üretim ustalığı alanlarına taşınır.
- Ambar temizliği, araştırma/depo kapasite bonusunu hesaba katar.
- Eski dünya kayıtlarında `landUse` yoksa boş bir alan olarak zorla eklenmez; gidiş-dönüş kayıt tutarlılığı korunur.
- Son saldırı zamanları 200 anahtarla sınırlanır; en yeni kayıtlar saklanır.

## Kontrol durumu

- Ana uygulama TypeScript kontrolü: başarılı.
- Test TypeScript kontrolü: başarılı.
- Node test çalıştırıcısında tüm 316 senaryo: **316 geçti / 0 başarısız**.
- Vite üretim derlemesi bu çalışma ortamında doğrulanamadı: bağımlılıklar kurulu değildi ve npm çevrimdışı önbelleğinde paketler bulunmadı. `npm install --offline` bu nedenle başarısız oldu. Dağıtımdan önce kendi bilgisayarında `npm install`, `npm run build` ve `npm run verify` çalıştır.

## Cloudflare Worker / D1 kurulum

Bu proje Vite çıktısını Cloudflare Worker Assets üzerinden sunar; gerçek API hesapları için D1 gerekir.

1. Node.js 22.12 veya üzeri kur.
2. Proje klasöründe `npm install` çalıştır.
3. `npx wrangler login` ile kendi Cloudflare hesabına giriş yap.
4. Henüz D1 veritabanın yoksa `npx wrangler d1 create arena` çalıştır. Komutun döndürdüğü `database_id` değerini `wrangler.toml` içindeki `[ [d1_databases] ]` bloğuna yaz. Dosyada mevcut ID varsa bunun senin hesabına ait olduğunu doğrula.
5. Veritabanı şemasını uygula: `npx wrangler d1 migrations apply DB --remote`.
6. Kontrol: `npm run typecheck`, `npm test`, `npm run build`.
7. Yayın: `npx wrangler deploy` veya `npm run deploy` (bu script önce derleme ve D1 migration adımını çalıştırır).

`DB` binding adını ve `migrations_dir = "migrations"` ayarını değiştirme; Worker bu isimleri kullanır.
