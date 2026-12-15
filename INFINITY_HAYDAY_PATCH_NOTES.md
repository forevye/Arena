# ARENA — Hay Day tarla, satın alınabilir ülke arazisi ve garnizon yaması

Bu paket, `ARENA_BIRLESIK (3).zip` temel projesi ile `ARENA_ANIMATION_PATCH_V2.zip` içeriğinin birleştirilmiş sürümüdür. Eski başlangıç haritası, kayıt formatı ve savaş akışları korunarak genişletmeler eklendi.

## 1. Tarla — Hay Day tarzı ekim/hasat döngüsü

- Tarla ekranındaki ekilebilir parsel sayısı başlangıçtaki 6 alandan **96 parsele** çıkarılabilir.
- Tohum seçme, tek parsele dokunarak ekme, birden fazla parsele sürükleyerek ekme, büyüme aşamaları, kalan süre, hasat ve ambar akışı korunur.
- Ekinler gerçek zaman damgasına göre büyür; oyun kapalıyken geçen süre de hesaba katılır.
- Ambar **20 seviyeye** kadar yükseltilebilir. İlk mevcut fiyatlar korunur; sonraki yükseltmeler ve ek tarla açılışları kademeli artan fiyatla hesaplanır.
- Tarla alanı daha sıcak toprak, sürülmüş sıra ve çim arka planıyla düzenlendi. Parsel kartları ve mevcut dokunma/sürükleme etkileşimi korunur.

## 2. Ülke haritası — devamlı keşif ve altınla arazi satın alma

- İlk 10×10 başlangıç mahallesinin düzeni ve mevcut kayıtlarla uyumluluğu korunur.
- Başlangıç bölgesinin dışı, dünya tohumu ve koordinatla deterministik olarak üretilir. Böylece aynı oyuncu aynı koordinata döndüğünde aynı ülke/boş araziyi görür.
- Haritanın tamamı belleğe yüklenmez; yalnızca kameranın çevresindeki 25×25 parsel bölgesi üretilir. Parmağı sürükleme, yakınlaştırma ve uzaklaştırma ile yeni bölgeler keşfedilir.
- Dış bölgelerde yaklaşık üçte bir oranında NPC ülke/üs, geri kalanında satın alınabilir boş parsel bulunur. Uzak bölgelerde NPC güç ve kupa seviyesi artar.
- Boş arazi, yalnızca oyuncunun mevcut toprağına dört yönden bitişikse satın alınabilir. İlk arazi **400 altın**; sonraki parsellerin bedeli her satın almada yaklaşık %15 artar ve 1.000.000 altınla sınırlandırılır.
- Satın alınan arazi kayda yazılır; haritada yeşil çim, ekim yatakları ve patika olarak çizilir. Üst sınır kayıt güvenliği için 10.000 parsel ve koordinatlar için ±1.000.000'dur. Bu, uygulamada çok büyük ve devamlı genişleyebilen prosedürel harita sağlar; matematiksel olarak sınırsız depolama anlamına gelmez.
- Ana üs içindeki yapı halkası mevcut 16×16 zemin çizimiyle uyumlu kalması için en fazla iki seviyedir. Asıl geniş ülke alanı, dünya haritasında satın alınan parsellerle büyür.

## 3. Saldırı — hazır savunma garnizonu

- Baskın açılırken hedef NPC ülkenin bot tarafı aynı sabit tohumla üretilir; birlik rezervi ve seviyeleri hedef ülkenin hazır garnizonuna aktarılır.
- Savunma birlikleri hisarın içinde, binaların üzerine doğmadan yerleştirilir.
- Saldıran oyuncu birliklerini algıladıklarında en yakındaki saldırganı hedefler, yaklaşır ve menzile girdiğinde gerçek savaş hasarı verir.
- Savunma kuleleri yalnızca saldıran oyuncu takımını hedefler. Birlikler, can çubukları, saldırı/hit/ölüm olayları ve takım renkleri savaş görünümüne bağlandı.
- Garnizon birlikleri saldıran oyuncunun 10 birliklik rezervinden sayılmaz; oyuncunun kaybettiği birlik istatistikleri de yalnızca kendi takımına göre tutulur.

## 4. Animasyon yaması

- `src/art/animals/motion.ts` ve `tests/animal-motion.test.ts` birleştirildi.
- Animasyon örnekleyicisi mevcut `drawAnimalSprite` akışında kullanılır; Arena, baskın ve yaşayan dünya/tarla karakter çizimlerine ulaşır.
- Bekleme, yürüme, saldırı, darbe alma, düşme/ölüm ve zafer animasyonları zamana bağlı, deterministik pozlarla çalışır.

## 5. Gerçek oyuncular hakkında önemli sınır

Bu ZIP'teki harita ülkeleri prosedürel NPC ülkeleridir. Projede Cloudflare tarafında hesap, komşu listeleme ve saldırı başlangıcı için sunucu uçları/migration dosyaları bulunsa da mevcut dünya ekranı bunları gerçek oyuncu ülkelerine bağlamaz; gerçek oyuncunun kayıtlı binalarını/ordusunu indirip ayrıntılı canlı ülke olarak çizmez. Bu nedenle bu sürüm **gerçek oyunculu PvP / tüm kullanıcıların canlı ülkeleri** olarak sunulmamalıdır. Bunun için hesap giriş-kayıt arayüzü, sunucuya bağlı harita verisi, ülke kayıtlarının güvenli sunucu API'si ve sunucu-otoriter savaş/sonuç akışı ayrıca bağlanmalıdır.

## 6. Doğrulama

- `tsc --noEmit -p tsconfig.json` — başarılı.
- `tsc --noEmit -p tests/tsconfig.json` — başarılı.
- Bu çalışma ortamında paket bağımlılıkları bulunmadığından ve kurulum denemesi zaman aşımına uğradığından tam `npm test` ve `vite build` çalıştırılamadı. Bu yüzden tarayıcıda üretim derlemesi ve uçtan uca savaş testi yapılmış gibi değerlendirilmemelidir.
- Proje klasöründe bağımlılıkları kurduktan sonra `npm run verify` komutu ile tür kontrolü, testler ve üretim derlemesi birlikte çalıştırılmalıdır.

## 7. Yayın

Mevcut `README.md`, Cloudflare Workers + D1 ücretsiz başlangıç yönergeleri ve migration dosyaları korunmuştur. ZIP bir Cloudflare hesabına bağlanmış değildir; hesap kimlik bilgileri veya erişim anahtarları eklenmemiştir.
