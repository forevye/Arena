# ARENA — Yaşayan Çiftlik Güncellemesi

## Teslim özeti

Bu paket, `ARENA_TWO_WORLDS_LIVING_FARM_UPDATE-1.zip` temel alınarak hazırlanmıştır. Mevcut Gotik Dünya, savaş/üs kuralları, binalar ve kayıt yapısı korunarak Yaşayan Dünya sistemleri genişletilmiştir. Sunucu veya veritabanı altyapısına müdahale edilmemiştir.

## Uygulanan geliştirmeler

- Doğa Marketi satın alımları doğrudan haritaya düşmek yerine çiftlik dekor deposuna eklenir.
- Dekorasyon panelinden depodaki varlıklar haritada sürüklenerek yerleştirilebilir; mevcut varlıklar taşınabilir, döndürülebilir, depoya kaldırılabilir ve yeniden ücretsiz yerleştirilebilir.
- Yerleştirme öncesi harita sınırı, bina/dekor çakışması ve su kenarı gereksinimleri denetlenir. Depo limiti doluyken dekoru sökme işlemi varlığı kaybetmez.
- Köprü ve iskele çizimleri döndürme yönüne göre döner. Nehir ve patika parçaları komşularıyla otomatik bağlantı bilgisi alır.
- Kayıt tohumuna bağlı, yeniden açılışta aynı kalan çayır, orman, çiçek açıklığı, nehir kıyısı ve tepelik biyomlar eklendi. Yaşayan Dünya'da doğal ağaç/çiçek/kaya kümeleri ve akan nehir görseli üretilir.
- Dört mevsimde ağaçların görünümü değişir; çiçeklenme, meyve ve kış dalları gösterilir. Mevsim dışı ürün hasadı engellenir ve seçili ağaç panelinde doğru mevsim bilgisi gösterilir.
- Ördek, balık, kurbağa, arı, kelebek, kuş, tavuk, inek ve koyun için grafik kalite/azaltılmış hareket ayarlarını izleyen görsel yaşam katmanı eklendi. Bu çizimler üretim ekonomisini ikinci kez çalıştırmaz.
- Balıkçı iskelesinden olta atma ve zaman sonunda balık toplama eklendi.
- Meyve, lavanta, işlenmiş ürün ve balık ana ambar envanterine bağlandı. Meyve suyu, reçel ve lavanta kesesi zamanlı üretim kuyruğunda hazırlanır; mevcut pazar/tezgâh/sipariş akışlarına ürün olarak katılır.
- Taş yol, toprak patika, çakıl yol ve ahşap yürüyüş yolu eklendi; bitişik yol parçaları otomatik bağlanır.
- Dört mevsim için ayrı dekor koleksiyonu ve her mevsime ait festival/hedef/ödül akışı eklendi.
- Kayıt içerik revizyonu 5'e çıkarıldı. Eski doğa stoku mümkün olan ambar kapasitesi içinde otomatik olarak ana envantere taşınır; mevcut varlıkların koordinatları, hasat zamanları ve dekor kimlikleri korunur.
- Ana haritada mevcut tarla alanlarının en fazla 12'si görsel olarak gösterilir; dokunma, mevcut tarla ekranını açar.

## Doğrulama

- `tsc --noEmit -p tsconfig.json`: başarılı.
- `tsc --noEmit -p tests/tsconfig.json --typeRoots /opt/nvm/versions/node/v22.16.0/lib/node_modules/ts-node/node_modules/@types`: başarılı.
- Çalıştırılabilen hedefli test grubu (`save`, `ext-save`, `trade`, `garden`, `living-world`, `farmview`, `economy`): **93 test geçti, 0 başarısız**. Bu grubun içinde 12 Yaşayan Dünya testi vardır.
- Tam `npm install` denemesi `EAI_AGAIN registry.npmjs.org` DNS hatasıyla başarısız oldu. Bu ortamda proje bağımlılıkları indirilemedi.
- Bu nedenle Vite üretim derlemesi (`npm run build`) çalıştırılamadı. Tam test paketi de proje içindeki ESM/Node yükleyici uyumsuzluğu nedeniyle bu ortamda başlatılamadı. Bu iki kontrol başarılı olarak raporlanmamaktadır.

## Açık kalan mimari kapsam

Bu teslimde aşağıdaki başlıklar kısmen uygulanmıştır; tam kabul ölçütlerinin karşılandığı iddia edilmemektedir:

1. Tarla parselleri ana haritada görsel olarak yer alır ancak tüm tarla işlemleri mevcut tarla ekranında yürütülür. Ekin, hayvan barınağı, üretim binası ve depo etkileşimlerinin tamamının tek bir ortak harita kontrol modeline taşınması bu sürümde tamamlanmamıştır.
2. Yeni canlıların hareketi görsel ve deterministiktir. Tam yol bulma, birbirleriyle çarpışma önleme, gerçek otlama/su içme davranış ağacı ve hayvan üretim davranışlarının tamamı eklenmemiştir.
3. Nehir, köprü, kıyı ve patikalar görsel/yerleşim seviyesinde bağlanır; oyunda serbest karakter yürüme sistemi bulunmadığından köprü üzerinde gerçek karakter navigasyonu uygulanmamıştır.
4. Yaşayan Dünya için yeni çizimler mevcut Canvas sanat sistemiyle üretildi. Bütün bina, hayvan, arazi ve dekorların ayrı sprite/animasyon dosyalarından oluşan eksiksiz bir sanat paketi hazırlanmadı.
5. Mobil dokunmatik giriş ve grafik azaltma ayarları kodda desteklenir; fiziksel Android cihaz üzerinde saha testi yapılamadı.

## Değiştirilen başlıca alanlar

`shared/contract/v3.ts`, `shared/living-world/index.ts`, `shared/save.ts`, `shared/trade/index.ts`, `src/art/garden/items.ts`, `src/art/life/wildlife.ts`, `src/art/world/scenery.ts`, `src/art/world/types.ts`, `src/screens/farm/index.ts`, `src/screens/garden/ui.ts`, `src/screens/market/index.ts`, `tests/living-world.test.ts`.

