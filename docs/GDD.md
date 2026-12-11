# ARENA — OYUN TASARIMI VE TEKNİK ŞARTNAMESİ

**Belge türü:** Oyun tasarım belgesi (GDD) + teknik gereksinimler (TDD)  
**Belge sürümü:** 1.0  
**Tarih:** 9 Aralık 2026  
**Proje adı:** Arena  
**Hedef:** Öncelikle Android telefonlarda dikey ekranda oynanan, tarayıcıdan açılabilen ve kurulabilir PWA biçiminde sunulan, çevrimiçi özellikleri bulunan 3D izometrik hayvan strateji oyunu.  
**Bütçe hedefi:** Başlangıçta 0 TL; GitHub ve Cloudflare ücretsiz planlarıyla prototip ve küçük ölçekli ilk sürüm.

> **Bu belgeyi geliştirme ekibine doğrudan verebilirsiniz.** Buradaki kararlar ürünün temel gereksinimleridir. Sayısal denge değerleri (hasar, can, süre, maliyet, ödül miktarı vb.) ilk testlerde değiştirilebilir olmalı; kodun farklı yerlerine sabit olarak yazılmamalıdır.

---

## 1. Projenin özeti

Arena; oyuncunun kendi hayvan çiftliğini kurduğu, hayvan ve büyü kartları topladığı, kartlarını geliştirdiği, çiftliğini savunma yapılarıyla koruduğu, başka çiftliklere baskın düzenlediği ve ayrı bir gerçek zamanlı arena modunda rakiplere karşı savaştığı bir mobil strateji oyunudur.

Oyun iki ana türü bir araya getirir:

1. **Çiftlik kurma ve baskın:** Oyuncu kendi köyünü/çiftliğini kurar, binalarını yerleştirir, savunmasını düzenler ve diğer oyuncuların çiftliklerine saldırır.
2. **Kart tabanlı arena savaşı:** Oyuncu hayvan ve büyü kartlarından savaş destesi hazırlar; izometrik savaş alanında enerji yöneterek birliklerini ve büyülerini kullanır.

Oyunun ayırt edici kuralı:

> **Bir oyuncu bir savaşta toplam en fazla 10 bireysel hayvan birimi kullanabilir.** Bu sayı hayvan türü sayısı değil, sahaya çıkarılan hayvanların toplam adedidir. Örneğin 3 keçi + 2 domuz + 1 inek + 2 tavuk + 2 zebra = 10 hayvan. Seviye, para, bina geliştirmesi veya özel kart bu üst sınırı artıramaz.

Hayvanlar ve büyüler **aynı kart koleksiyonunda** bulunur. Oyuncu tek koleksiyon ekranında tüm kartlarını görür; filtrelerle hayvanları veya büyüleri ayırabilir.

---

## 2. Kesinleşmiş ürün kararları

Aşağıdaki kararlar kullanıcı tarafından onaylanmıştır; geliştirme sırasında bunlar değiştirilmeden uygulanmalıdır:

| Konu | Kesin karar |
|---|---|
| Çiftlik görünümü | Renkli ve detaylı **3D izometrik çiftlik** |
| Savaş görünümü | **3D izometrik savaş alanı** |
| Ekran yönü | **Dikey telefon ekranı (portrait)** |
| Karakter görseli | Gönderilen pembe domuz kartındaki gibi sade, kalın konturlu, el çizimi hissiyatlı 2D kart illüstrasyonu |
| Karakter anatomisi | Büyük ve belirgin omuzlar, kompakt/güçlü gövde, büyük kafa ve okunaklı yüz ifadesi |
| Arayüz referansı | Ahşap çerçeveli, sıcak renkli, büyük butonlu, eski mobil strateji oyunu hissi veren ana ekran ve klan/sohbet ekranı |
| Savaş modları | Hem çiftlik baskını hem arena savaşı |
| Savaş başına hayvan sayısı | Toplam **10 bireysel hayvan**; iki modda da aynı tavan |
| Kart sistemi | Hayvan kartları ve büyü kartları tek koleksiyonda |
| Sosyal sistem | Arkadaş ekleme, arkadaş ziyareti, dostluk savaşı, klan, klan sohbeti ve kart isteği/bağışı |
| Botlar | İlk oyuncu sayısı azken eşleştirme ve PvE deneyimini canlı tutacak; bot oldukları açıkça belirtilecek |
| Kaynak kodu | GitHub deposunun `main` dalı ve kök dizini (`/`) |
| Yayınlama | Cloudflare Workers (statik dosyalar + API) ve D1 |
| Bütçe | Başlangıçta 0 TL; ücretsiz servis kotaları içinde kalma hedefi |

---

## 3. Ürün ilkeleri

1. **Adil savaş:** Hiçbir geliştirme veya satın alma oyuncuya 10'dan fazla hayvan götürme hakkı vermez.
2. **Okunaklı görsel tasarım:** Küçük telefon ekranında karakterler, kartlar, kaynaklar ve savaş hareketleri kolay anlaşılmalıdır.
3. **Kısa ama anlamlı oturumlar:** Oyuncu kısa süreli girişlerde bile sandık, görev, kaynak toplama veya savaş gibi bir hedef bulabilmelidir.
4. **Oyuncunun emeğini koruma:** Kartlar, kaynaklar, arkadaşlar ve çiftlik düzeni sunucuda kayıtlı olmalıdır.
5. **Botlarda şeffaflık:** Botlar insan oyuncu gibi gösterilmemelidir. Profilinde ve savaş eşleştirmesinde `BOT` etiketi bulunmalıdır.
6. **Önce oynanabilir temel:** Önce çalışan bir savaş ve çiftlik döngüsü; sonra klan, sohbet, sezon ve diğer geniş özellikler.
7. **Ücretsiz başlangıç:** Ücretli servise geçiş veya ücretli plan etkinleştirme geliştiricinin/hesap sahibinin açık kararı olmadan yapılmamalıdır.
8. **Özgün marka:** Referans görseller yalnızca genel düzen, okunabilirlik ve tarz yönünden örnek alınmalıdır. Başka oyunların karakterleri, isimleri, logoları, kart tasarımları veya ekranları birebir kopyalanmamalıdır.

---

# BÖLÜM A — SANAT YÖNETİMİ VE GÖRSEL DİL

## 4. Karakter illüstrasyonlarının tarzı

### 4.1. Ana karakter referansı

Kullanıcının gönderdiği pembe domuz kartı, karakter çizimlerinin ana görsel referansıdır. İstenen his:

- El çizimi ve hafif fırça dokulu görünüm.
- Kalın, koyu mürdüm/kahverengi dış kontur.
- Gövde içinde daha ince ve seyrek detay çizgileri.
- Büyük kafa, belirgin burun/ağız ve okunaklı gözler.
- Geniş, güçlü ve karaktere göre abartılmış omuzlar.
- Kısa/kompakt gövde ve uzaktan bile tanınan siluet.
- Hayvan türüne özel kulak, boynuz, gaga, burun, kuyruk, yele ve benzeri işaretler.
- Az sayıda ama canlı, birbiriyle uyumlu renk.
- Karakterin kişiliğini gösteren mimik: cesur, şaşkın, kurnaz, neşeli, ciddi vb.
- Karakterin elinde taşıdığı fantezi ekipmanı/aksesuarı basit ve çizgi film estetiğinde olmalıdır; gerçekçi veya teknik ayrıntılı ekipman tasarımı hedeflenmez.

**Önemli:** Karakterler birbirinin renk değiştirilmiş kopyası olmayacak. Her hayvanın gövde oranı, omuz genişliği, kafa biçimi, duruşu ve silueti farklı tasarlanmalıdır.

### 4.2. Karakter ve dünya arasında görsel ayrım

- **Kart karakterleri:** 2D, elle çizilmiş, kalın konturlu illüstrasyon.
- **Çiftlik ve savaş alanları:** Renkli, stilize 3D izometrik sahneler.
- **Arayüz:** Ahşap, metal, deri ve parşömen hissi veren 2D UI panelleri.

Bu üç katman aynı renk ve çizgi diline sahip olmalı; ancak karakter kartları 3D oyuncak/plastik görünüme dönüştürülmemelidir.

### 4.3. Karakter çizim teslim standardı

Her hayvan için aşağıdaki varlıklar istenir:

- Ana kart illüstrasyonu: PNG veya WebP, tercihen şeffaf arka plan.
- Kart içinde kullanılacak merkezlenmiş kırpım.
- Küçük profil/ikon kırpımı.
- Savaş sahnesinde kullanılacak basit 3D model veya geçici 3D temsil.
- Idle, hareket, saldırı, hasar alma ve yenilme animasyon durumları.
- Mümkünse 3/4 açı ve önden görünüş referansı.

Kart illüstrasyonunda karakterin başı, ayakları ve omuzları kart sınırında kesilmemelidir. Kartın görsel alanı içinde karakter kolayca tanınmalıdır.

## 5. İlk hayvan kadrosu

Aşağıdaki kadro ilk taslak kadrodur. Savaş dengesi testlerinde değerleri değişebilir.

| Hayvan | Ana rol | Oyun içi kimliği |
|---|---|---|
| Keçi | Dengeli yakın dövüş | Boynuzları ve geniş omuzlarıyla temel savaşçı |
| Domuz | Hızlı hücum | İri burunlu, atılgan ve komik görünümlü |
| İnek | Dayanıklı tank | Büyük gövde, geniş omuzlar, yavaş ama dirençli |
| Tavuk | Menzilli destek | Küçük gövde, büyük miğfer/başlık ve okunaklı siluet |
| Zebra | Hızlı birlik | Çizgili gövde, hızlı hareket ve belirgin yele |
| Koyun | Destek | Takım arkadaşlarına destek sağlayan sakin karakter |
| Ördek | Alan kontrolü | Su temalı, kısa menzilli alan etkisi |
| At | Hızlı hücum | Güçlü koşu animasyonu ve belirgin boyun/yele silueti |
| Tilki | Çevik birlik | Kurnaz mimik, hızlı hedef değiştirme |
| Ayı | Ağır birlik | Geniş omuz, büyük gövde ve güçlü duruş |

İlerleyen içeriklerde aslan, timsah, kurt, gergedan, fil, maymun, tavşan ve başka hayvanlar eklenebilir. Bu hayvanlar ilk sürüm için zorunlu değildir.

## 6. Renk paleti ve UI malzemeleri

Aşağıdaki hex değerleri başlangıç tasarım token'larıdır. Tasarımcı küçük ayarlamalar yapabilir; ancak genel sıcak, kırsal ve fantastik his korunmalıdır.

### 6.1. Ana palet

| Kullanım | Renk | HEX |
|---|---|---|
| Koyu dış çizgi / metin | Koyu mürdüm-kahve | `#34222B` |
| Ana ahşap | Orta koyu ceviz | `#754B32` |
| Koyu ahşap | Derin kahve | `#493022` |
| Ahşap ışığı | Sıcak bal | `#B77B4B` |
| Parşömen/panel | Açık krem | `#F1E3C3` |
| Panel gölgesi | Kum beji | `#C9AD7B` |
| Çiftlik çayırı | Canlı yeşil | `#79A94B` |
| Açık çimen | Yumuşak yeşil | `#A9C96B` |
| Ana vurgu | Hasat sarısı | `#F3C34E` |
| Başarı/olumlu | Çiftlik yeşili | `#58B95A` |
| Bilgi/mana | Açık mavi | `#65BDE0` |
| Büyü vurgusu | Mor | `#9360C8` |
| Uyarı | Mercan kırmızısı | `#D96552` |
| Genel arka plan | Koyu orman | `#263D35` |

### 6.2. Renk kullanımı

- Ahşap kahveleri ana çerçevelerde ve menü iskeletinde kullanılır.
- Krem/parşömen rengi bilgi kartları, sohbet satırları ve açılır pencereler için kullanılır.
- Yeşil, ana eylem ve başarı butonları için kullanılır.
- Altın sarısı kupa, seviye ödülü, önemli ilerleme ve seçili öğelerde kullanılır.
- Mavi, bilgi ve kaynak göstergelerinde kullanılır.
- Mor, büyü/özel kart ve büyü laboratuvarı vurgusudur.
- Kırmızı yalnızca uyarı, tehlike veya okunmamış bildirim gibi durumlarda kullanılmalıdır.
- Renk tek başına anlam taşımamalı; ikon ve metin de bulunmalıdır.

### 6.3. Tipografi

- Başlıklar: Yuvarlak, kalın, oyun hissi veren bir yazı tipi.
- Gövde metni: Mobil ekranda kolay okunan sade sans-serif.
- Önerilen karakter: `Nunito` benzeri okunaklı yuvarlak yazı tipi; başlıklarda `Baloo 2`/`Fredoka` benzeri daha karakterli font değerlendirilebilir.
- Font lisansı doğrulanmadan ticari dağıtıma alınmamalıdır. Harici fonta erişilemezse sistem fontu yedeği bulunmalıdır.
- Küçük ekranda temel metinler mümkünse 14–16 CSS px altına düşmemeli; önemli buton metinleri daha büyük olmalıdır.

### 6.4. Buton ve panel tasarımı

- Butonlar yükseltilmiş ahşap/metal çerçeveli görünmeli.
- Ana eylem butonları yeşil veya sarı vurgulu olmalı.
- Basılı durumda buton 1–2 px aşağı hareket etmeli ve gölgesi azalmalıdır.
- Panel köşeleri hafif yuvarlatılmış; çerçeveler belirgin ama aşırı kalın olmayan şekilde olmalıdır.
- Parşömen panelde dış gölge ve iç kenar çizgisi kullanılabilir.
- Sık kullanılan butonlar en az 44 × 44 CSS px dokunma alanına sahip olmalıdır.

---

# BÖLÜM B — ARAYÜZ VE EKRANLAR

## 7. Genel mobil ekran kuralları

- Tasarım **dikey (portrait)** telefon ekranı içindir.
- İlk hedef çözünürlük aralığı 360 × 640 ve üzeridir; 320 px genişliğe kadar taşma olmaması hedeflenir.
- Android durum çubuğu, kamera deliği ve alt gezinme alanları hesaba katılmalıdır (`safe-area-inset-*`).
- Ekran yataya çevrildiğinde arayüz bozulmamalı; ilk sürümde yatay oynanış zorunlu değildir. Dikey kilitleme veya portre düzeni gösterilmesi tercih edilir.
- Kartlar, metinler ve savaş kontrolleri başparmakla erişilebilir olmalıdır.
- Yoğun bilgi aynı anda ekrana doldurulmamalı; sekmeler ve açılır paneller kullanılmalıdır.

## 8. Ana ekran — ahşap çerçeveli çiftlik menüsü

Kullanıcının gönderdiği iki panelli mobil arayüz ekranının sol tarafı ana ekran düzeni için referanstır. İstenen genel düzen:

1. **Üst profil alanı:** Profil resmi, oyuncu adı, seviye ve ayarlar.
2. **Kaynak şeridi:** Altın, mücevher/özel para ve kupa/ilerleme bilgisi. Sayılar büyük ve kolay okunur.
3. **Merkez sahne:** Oyuncunun mevcut arenasını veya çiftliğinin 3D izometrik önizlemesini gösterir.
4. **Ana savaş butonu:** Merkez sahnenin alt kısmında büyük, yeşil, belirgin `SAVAŞ` butonu.
5. **Hızlı erişimler:** Gelen kutusu, görevler, ödüller, sıralama ve etkinlik gibi ikonlu kısa yollar.
6. **Alt gezinme:** Çiftlik, Savaş, Koleksiyon, Klan ve Mağaza/Profil gibi ana bölümler.
7. **Bildirim işaretleri:** Okunmamış mesaj veya hazır ödül için küçük ve sınırlı rozetler.

Ana ekran görsel olarak bir menüden çok küçük, yaşayan bir oyun dünyası gibi hissettirmelidir. Ancak arka plandaki 3D dekor ana butonları ve kaynakları kapatmamalıdır.

## 9. Klan ve sohbet ekranı

Kullanıcının gönderdiği referansın sağ tarafı klan/sohbet ekranı için düzen örneğidir. Aynı işlevler özgün Arena görünümüyle yapılmalıdır.

Ekran bileşenleri:

- Üst sekmeler: `SOHBET` ve `ÜYE ARA` veya `ÜYELER`.
- Klan bilgi şeridi: Klan amblemi, klan adı, çevrimiçi üye sayısı ve klan kupası.
- Dostluk savaşı butonu.
- Kart isteği paneli: İstenen kart, istenen adet, bağış düğmesi ve istek süresi.
- Klan etkinlik akışı: Savaş sonucu, tekrar/replay bağlantısı, üye etkinliği.
- Alt eylemler: Kart iste, sohbet yaz ve klan menüsüne dön.
- Sohbet mesajları parşömen/ahşap temalı satırlarda sunulmalıdır.

Metin ve ikonlar Türkçe olmalı. Mesajlar birbirine karışmamalı; üye avatarı, ad ve zaman bilgisi küçük ama okunur gösterilmelidir.

## 10. Koleksiyon ekranı

- Hayvan ve büyüler aynı koleksiyonda listelenir.
- Filtreler: `Tümü`, `Hayvanlar`, `Büyüler`, `Normal`, `Ender`, `Destansı`, `Efsanevi`, `Özel`.
- Arama ve sıralama: ad, seviye, nadirlik, yeni kartlar.
- Kartlar dikey ekranda 2 veya 3 sütunlu ızgarada gösterilebilir; gerçek telefon genişliğine göre seçilmelidir.
- Kart seçilince detay paneli açılır: seviye, rol/etki, can/hasar veya büyü etkisi, geliştirme gereksinimi ve desteye ekle düğmesi.
- Kart üzerinde seviye, nadirlik ve varsa arena enerji bedeli okunur olmalıdır.
- Kart görsel alanı karakter illüstrasyonunu kesmeden göstermelidir.

## 11. Kart tasarım standardı

Kartın bölümleri:

1. Dış nadirlik çerçevesi.
2. Üst köşede enerji/mana bedeli (Arena modunda).
3. Ana illüstrasyon veya büyü görseli.
4. Alt bantta kart adı.
5. Seviye etiketi.
6. Nadirlik ve/veya rol işareti.
7. Kart detayında istatistik ve özel yetenek.

### Nadirlik paleti

| Nadirlik | Önerilen çerçeve rengi |
|---|---|
| Normal | Taş/koyu gri |
| Ender | Yeşil veya turkuaz |
| Destansı | Mor |
| Efsanevi | Altın |
| Özel | Pembe/magenta |

Kartların tümünde aynı dış ölçü ve aynı bilgi hiyerarşisi korunmalıdır. Nadirlik farkı çerçeve, küçük efekt ve ikonla verilir; metinlerin konumu değişmez.

## 12. Ordu ve deste hazırlama ekranı

Bu ekran savaş öncesi stratejinin merkezidir.

- Oyuncu savaş modunu seçer: `Çiftlik Baskını` veya `Krallık Arenası`.
- Oyuncu kart koleksiyonundaki hayvanları kullanarak toplam 10 hayvanlık ordu hazırlar.
- Ekranda sürekli `Toplam 0/10`, `7/10`, `10/10` gibi sayaç görünür.
- Her hayvan kartının yanında seçilen adet için `+` / `−` kontrolü bulunur.
- Toplam 10'u aşacak seçim engellenir; kullanıcıya hangi sınırın aşıldığı açıklanır.
- Büyüler aynı koleksiyondan seçilir; büyüler hayvan sayacından düşmez.
- Seçilen büyü sayısı için ayrıca mod bazlı bir üst sınır ve enerji/şarj dengesi tanımlanır.
- Kaydedilen ordu/deste isimlendirilebilir. Birden fazla hazır düzen saklanması ileriki sürüm özelliğidir.

### Arena destesi

- Arena için **8 kartlık savaş destesi** kullanılır.
- Bu 8 kart, aynı koleksiyondan seçilen hayvan ve büyü kartlarının karışımıdır.
- Savaş öncesi ayrıca 10 bireysel hayvanlık birlik dağılımı seçilir. Bu dağılımın türleri, destedeki hayvan kartlarıyla uyumlu olmalıdır.
- Oyuncu savaş sırasında hayvan kartı kullandığında, seçilmiş rezervde o türden kalan adet kadar hayvan çıkarır.
- Bir kart yeniden ele gelse bile toplam sahaya çıkarılmış hayvan sayısı 10'u aşamaz.
- Hayvanın ölmesi, 10 birliklik savaş rezervini geri kazandırmaz.
- Çağırma/çoğaltma benzeri özel yetenekler de 10 hayvan sınırına dahildir. Sınırı aşacak çağırma gerçekleşmez.

### Çiftlik baskını hazırlığı

- Oyuncu toplam 10 hayvanını ve kullanacağı büyüleri seçer.
- Baskın için ayrıca 8 kartlık arena destesi zorunlu değildir; baskın ekranı seçilmiş orduyu ve büyü yuvalarını gösterir.
- Büyü yuva sayısı ve büyü başına kullanım adedi oyun dengesi için ayarlanabilir.

---

# BÖLÜM C — OYUN MEKANİKLERİ

## 13. Savaş modu 1: Çiftlik Baskını

Bu mod, kendi çiftliğini geliştirme ve diğer oyuncuların çiftliklerine saldırma üzerine kuruludur.

### 13.1. Rakip bulma

- Oyuncu `Çiftlik Baskını` seçer.
- Eşleştirme kupa aralığı, ana çiftlik seviyesi ve savunma gücü gibi birden fazla sinyali kullanır.
- Çok güçlü veya çok zayıf rakiple eşleşme önlenmeye çalışılır.
- Uygun gerçek oyuncu bulunamazsa bot çiftliği sunulabilir. Bot olduğu açıkça gösterilir.
- Rakip çiftliğin yerleşimi ve savunmaları savaş başlamadan önce incelenebilir.

### 13.2. Savaş akışı

1. Rakibin çiftliği yüklenir.
2. Oyuncunun 10 hayvanlık ordusu ve büyüleri gösterilir.
3. Oyuncu uygun alanlardan birliklerini sahaya yerleştirir.
4. Hayvanlar otomatik hareket eder, hedef seçer ve saldırır.
5. Savunma yapıları kendi hedefleme kurallarına göre çalışır.
6. Oyuncu seçtiği büyüleri uygun zamanda kullanır.
7. Süre bittiğinde veya ana hedef yok edildiğinde savaş sona erer.
8. Sonuç ekranı hasar oranı, yıkılan yapılar, kupa ve ganimeti gösterir.

### 13.3. Baskın sonucu

- Zafer; ana çiftlik binasının yıkılması, hasar yüzdesi ve görev hedefleriyle hesaplanabilir.
- Sonuçta yıldız/başarı derecesi kullanılabilir.
- Kazanılan ganimet, rakip depolarında korunmayan kaynaklarla sınırlı olmalıdır.
- Aynı rakibin tekrar tekrar yağmalanmasını önleyen bekleme ve ödül azaltma kuralları bulunmalıdır.
- Savaş sonucu sunucu tarafından doğrulanmalıdır.

## 14. Savaş modu 2: Krallık Arenası

Bu mod hızlı, rekabetçi ve kart döngüsüne dayalıdır. Savaş alanı 3D izometriktir.

### 14.1. Arena alanı

- İki oyuncunun başlangıç alanı simetrik olmalıdır.
- Her oyuncunun savunma kuleleri ve ana çiftlik/kale hedefi bulunur.
- Savaş alanı dikey telefon ekranına göre tasarlanır; önemli hedefler ekranda görünür kalır.
- Kamera savaş sırasında çok fazla dönmemeli; oyuncu kimin hangi tarafta olduğunu hemen anlamalıdır.
- Basit sürükleme/pan ve sınırlı zoom kullanılabilir; kontrol ana odağı kapatmamalıdır.

### 14.2. Kart kullanımı ve enerji

- Oyuncu maç öncesi 8 kart seçer.
- Kartlar hayvan veya büyü olabilir.
- Enerji zamanla yenilenir; her kartın enerji bedeli bulunur.
- Hayvan kartı kullanımı önceden ayrılmış 10 hayvanlık rezervden adet düşürür.
- Büyü kartı hayvan sayısını azaltmaz ancak enerji bedeli, bekleme süresi veya maç başına kullanım sınırıyla dengelenir.
- Deste döngüsü kartların tekrar elde gelmesini sağlayabilir; fakat rezervde hayvan kalmadıysa hayvan kartı birlik çıkaramaz.

### 14.3. Kazanma koşulu

- Ana hedefi yıkmak doğrudan zafer getirebilir.
- Süre biterse yıkılan kule/hedef sayısı ve kalan can/hasar oranı karşılaştırılır.
- Beraberlik durumunda kupa ve ödül kuralı açıkça tanımlanır.
- Oyuncu savaş sonunda hasar, kullanılan kart, kalan birlik, süre ve ödül özetini görür.

### 14.4. Adalet

- Her oyuncu en fazla 10 bireysel hayvan kullanır.
- Kart seviyeleri ve arena eşleştirmesi mümkün olduğunca yakın tutulur.
- Kart seviyesinin avantajı sınırlı olmalı; strateji ve doğru kart kullanımı önem taşımalıdır.
- Para veya ücretli içerik karşılığında daha fazla hayvan, ekstra birlik yuvası ya da garantili savaş üstünlüğü verilmez.

## 15. Hayvan istatistik sistemi

Her hayvan kartında aşağıdaki alanlar bulunmalıdır:

- `health`: Can.
- `damage`: Temel saldırı gücü.
- `attackInterval`: Saldırı aralığı.
- `range`: Saldırı mesafesi.
- `moveSpeed`: Hareket hızı.
- `role`: Tank, hücum, menzilli, destek, çevik vb.
- `targetPreference`: Hedef seçme önceliği.
- `arenaEnergyCost`: Arena enerji bedeli.
- `reserveCount`: Oyuncunun maç öncesinde ayırdığı adet.
- `specialAbility`: Özel yetenek kimliği ve parametreleri.

Bu değerler `game_balance.json` veya sunucudaki benzer bir merkezi yapılandırmada tutulmalıdır. Aynı değer hem istemci hem sunucu tarafından ortak tanımdan okunmalıdır; ancak sunucu son doğrulama otoritesidir.

## 16. Büyü sistemi

Büyüler hayvan kartlarıyla aynı koleksiyonda yer alır. Büyü kartı kullanımı savaş türüne göre değişebilir.

İlk büyü taslakları:

| Büyü | Temel işlev |
|---|---|
| Şifa | Etki alanındaki dost hayvanların canını yeniler |
| Yıldırım | Küçük bir alanda anlık büyü hasarı verir |
| Hız | Dost hayvanların hareketini kısa süre artırır |
| Koruyucu Kalkan | Dost birimleri geçici olarak korur |
| Zehirli Ot | Rakip birimleri geçici olarak yavaşlatır ve zamanla etki uygular |
| Donma | Küçük bir alandaki rakipleri kısa süre yavaşlatır/durdurur |

Denge parametreleri:

- Enerji bedeli.
- Etki yarıçapı.
- Etki süresi.
- Bekleme süresi veya maç başına kullanım adedi.
- Seviye ile artan etkinin üst sınırı.

Büyüler 10 hayvan sınırından düşmez; ancak sahaya yeni hayvan çağıran herhangi bir büyü/özel yetenek, çağırdığı her birey için 10'luk kapasiteyi tüketir.

## 17. Kart seviyeleri ve geliştirme

- Kart geliştirmek için aynı kartın kopyaları/parçaları ve altın kullanılır.
- Büyü geliştirmek için kart kopyası/parçası ve büyü özü kullanılabilir.
- Seviye artışı can, hasar veya etkinlikte ölçülü artış sağlar.
- Seviye artışları oyuncuya daha fazla birlik kapasitesi vermez.
- Kartın azami seviyesi ve her seviye için gereken kopya miktarı merkezi denge dosyasında tutulmalıdır.
- Geliştirme öncesi/sonrası istatistik farkı oyuncuya gösterilmelidir.
- Maksimum seviyeye ulaşmış kart için gereksiz kopya biriktirme sorunu tasarlanmalı; fazlalıklar daha sonra sınırlı bir dönüşüm sisteminde kullanılabilir.

## 18. Çiftlik kurma ve bina sistemi

Çiftlik 3D izometrik ve renkli bir harita olarak görünür. Oyuncu binaları belirlenmiş yerleştirme alanlarına koyabilir, döndürebilir ve düzenleyebilir.

### 18.1. Temel binalar

| Bina | İşlev |
|---|---|
| Ana Çiftlik / Büyük Ahır | Çiftlik seviyesini, yeni alanları ve ana ilerlemeyi açar |
| Hayvan Barınağı | Hayvan kartları ve ordu hazırlığı ekranına erişim sağlar |
| Birlik Kampı | Savaş öncesi ordu yönetimi; kapasite tüm oyunda 10 bireysel hayvandır |
| Altın Üretim Alanı | Zaman içinde altın üretir |
| Depo | Kaynakların korunmasını ve depolama sınırını belirler |
| Büyü Laboratuvarı | Büyü kartı geliştirme ve büyü araştırması |
| Savunma Kulesi | Baskın sırasında otomatik savunma sağlar |
| Duvar/Çit | Saldırı yollarını ve birlik yönlendirmesini etkiler |
| Görev Panosu | Günlük ve haftalık görevleri gösterir |
| Klan Evi | Klan özelliklerini açar |

### 18.2. Bina etkileşimleri

Bir binaya dokunulduğunda küçük bir bilgi paneli açılır:

- Bina adı ve seviyesi.
- Üretim veya savunma bilgisi.
- Geliştirme maliyeti ve süresi.
- `Geliştir`, `Taşı`, `Bilgi` gibi eylemler.

### 18.3. Yerleşim düzeni

- Binalar ızgara/slot tabanlı yerleştirme sistemiyle yerleştirilir.
- Binalar üst üste gelemez ve geçersiz alana bırakılamaz.
- Yerleştirme modunda geçerli alan yeşil, geçersiz alan kırmızı veya ikonla gösterilir.
- Oyuncu yerleşimi kaydedilmeden önce önizleme görür.
- Savunma düzeni ve dekoratif düzen ayrılabilir.
- Çiftlik haritası yüklenirken oyuncunun kayıtlı koordinatları sunucudan alınır.

## 19. Kaynaklar ve ekonomi

Başlangıç ekonomisi karmaşık olmamalıdır. İlk sürüm için:

| Kaynak | Kazanım | Kullanım |
|---|---|---|
| Altın | Üretim binaları, baskın ve görevler | Bina ve kart geliştirme |
| Mücevher | Görev, başarı, sezon/etkinlik ödülü | Kozmetik veya sınırlı kolaylık |
| Kart parçaları/kopyaları | Sandık, savaş, görev, klan | Kart geliştirme |
| Büyü özü | Büyü görevleri ve ödüller | Büyü kartı geliştirme |
| Kupa | Arena/baskın galibiyetleri | Lig, eşleştirme ve arena kilidi |

### Ekonomi ilkeleri

- İlk sürümde gerçek parayla satış ve ödeme entegrasyonu zorunlu değildir; 0 TL hedefi nedeniyle ödeme sistemi yapılmamalıdır.
- Mücevherler oyun içi görevlerle kazanılabilmelidir.
- Oyuncular arasında kaynak aktarımı sınırlandırılmalıdır; botlar sınırsız kaynak basamamalıdır.
- Kaynak ödülleri ve giderleri sunucuda hesaplanır.
- Ücretsiz sandıkların içeriği ve ihtimalleri oyuncuya şeffaf gösterilmelidir.
- Kazan-kaybet dengesinde oyuncuyu sürekli kaynak kaybına zorlayan sistem kurulmasın.

## 20. Sandık ve ödül sistemi

Örnek sandık türleri:

- Ahşap sandık: Temel kart ve az miktarda altın.
- Gümüş sandık: Daha fazla kart/kaynak.
- Altın sandık: Ender kart ihtimali ve daha yüksek kaynak.
- Büyülü sandık: Büyü kartı/parçası ve farklı nadirlikler.
- Efsanevi sandık: Nadir kart için özel ödül havuzu.

Sandıklar görev, günlük giriş, arena/baskın sonucu ve etkinliklerden kazanılır. Ücretli rastgele sandık sistemi ilk sürümde bulunmamalıdır. Olasılık tabloları merkezi olarak tanımlanmalı ve oyuncuya gösterilmelidir.

## 21. Arenalar ve ilerleme

İlerleme kupa ve ana çiftlik seviyesine dayanır. Bölge açıldıkça yeni kartlar, binalar, görevler ve görsel temalar açılır.

| Bölge | Tema | Örnek açılımlar |
|---|---|---|
| 1. Yeşil Çayırlar | Başlangıç çiftliği | Keçi, tavuk, domuz ve temel binalar |
| 2. Altın Tarlalar | Buğday tarlası ve değirmenler | Yeni savunma ve üretim yapıları |
| 3. Vahşi Orman | Ağaçlık, dere ve doğal geçitler | Zebra, tilki, ayı gibi kartlar |
| 4. Donmuş Çiftlik | Kar ve buz teması | Donma büyüsü ve buz temalı yapılar |
| 5. Büyük Hayvan Krallığı | Büyük kale ve geniş çiftlik | Efsanevi kartlar ve üst seviye içerik |

Bu adlar ilk öneridir; dünya haritası ve hikâye metinleri geliştirme sırasında genişletilebilir.

---

# BÖLÜM D — SOSYAL SİSTEMLER

## 22. Oyuncu hesabı ve profil

Her oyuncunun:

- Benzersiz kullanıcı kimliği.
- Değiştirilebilir kullanıcı adı (benzersiz olma kuralı netleştirilmeli).
- Kısa oyuncu etiketi/kodu (arkadaş eklemede kullanılır).
- Profil görseli/avatari.
- Çiftlik seviyesi.
- Kupa sayısı.
- Koleksiyon ve savaş istatistikleri.
- Klan bilgisi (varsa).

bulunur.

Kullanıcının gerçek adı veya telefon numarası diğer oyunculara gösterilmemelidir. Profilde özel adres, gerçek konum veya gereksiz kişisel bilgi istenmemelidir.

## 23. Arkadaş sistemi

- Oyuncu benzersiz arkadaş koduyla arama yapar.
- Arkadaşlık isteği gönderir, kabul eder veya reddeder.
- İstekler listesi bulunur.
- Arkadaş kaldırma ve engelleme bulunur.
- Arkadaş çevrimiçi/çevrimdışı durumu gösterilir; gizlilik ayarından kapatılabilir.
- Arkadaş çiftliğini ziyaret etme özelliği bulunur.
- Arkadaşla ganimetsiz dostluk savaşı yapılabilir.
- Arkadaş listesi ve istekler sunucuda saklanır.

## 24. Klan sistemi

- Oyuncu klan kurabilir veya mevcut klana katılabilir.
- Klan adı, kısa etiket, amblem, açıklama, kupa ve üye kapasitesi bulunur.
- Klan rolleri: Lider, yardımcı lider, kıdemli üye, üye.
- Klan sohbeti ve üye listesi bulunur.
- Klan üyeleri kart isteği açabilir ve izin verilen kartları bağışlayabilir.
- Kart bağışında günlük limit, kart nadirliği ve seviye kuralları uygulanır.
- Klan dostluk savaşı yapılabilir.
- Klan etkinlik akışında savaş sonucu ve önemli hareketler gösterilebilir.
- Klan savaşı/haftalık klan etkinliği ikinci aşama veya sonraki sürümde eklenebilir.

## 25. Sohbet ve güvenlik

- İlk sürümde hızlı mesaj kalıpları ve sınırlı metin sohbeti tercih edilebilir.
- Hakaret, spam, kişisel bilgi paylaşımı ve taciz için filtre/raporlama mekanizması olmalıdır.
- Oyuncu başka bir oyuncuyu engelleyebilir ve şikâyet edebilir.
- Sohbet gönderme hızı sınırlandırılmalıdır.
- Kullanıcı telefon, adres veya gerçek konum gibi bilgileri paylaşmaya yönlendirilmemelidir.
- Klan liderleri üyeyi susturabilmeli veya klandan çıkarabilmelidir.
- Raporlar ve moderasyon işlemleri için sunucu tarafında kayıt tutulmalıdır; gereksiz özel mesaj verisi süresiz saklanmamalıdır.

---

# BÖLÜM E — BOT VE EŞLEŞTİRME SİSTEMİ

## 26. Bot politikası

Botlar ilk oyuncu sayısı düşükken oyunun boş görünmesini önlemek ve PvE içeriği sunmak için kullanılacaktır. Botlar **asla gerçek oyuncu gibi tanıtılmayacaktır**.

Her bot profili:

- `is_bot = true` işaretine sahip olmalıdır.
- Profilinde görünür `BOT` etiketi bulunmalıdır.
- Sabit bir davranış profili ve zorluk düzeyi olmalıdır.
- Seçtiği hayvan adedi toplam 10'u aşmamalıdır.
- Oyuncuyla aynı kart/seviye kurallarına uymalıdır.
- Sunucunun tanımadığı kartı, sınırsız kaynağı veya imkânsız birlik sayısını kullanamamalıdır.

### 26.1. Bot kişilikleri

| Bot profili | Davranış |
|---|---|
| Acemi Çiftçi | Basit birlik dağılımı ve az sayıda büyü kullanır |
| Savunmacı | Savunma binalarını ve dayanıklı hayvanları tercih eder |
| Hücumcu | Hızlı birlikleri ve erken baskıyı tercih eder |
| Dengeli | Farklı rollerden hayvanlar kullanır |
| Usta Çiftçi | Rakip savunmasına göre daha tutarlı seçim yapar |

### 26.2. Eşleştirme sırası

1. Önce uygun gerçek oyuncu aranır.
2. Bekleme süresi ayarlanmış eşiğe ulaşırsa bot seçeneği sunulur veya bot maçı başlatılır.
3. Oyuncu botla oynadığını görür.
4. Bot maçının ödül/kupa seviyesi gerçek oyuncu galibiyetiyle aynı olmak zorunda değildir; ekonomi kötüye kullanılmayacak şekilde daha kontrollü belirlenmelidir.
5. Bot hesapları gerçek oyuncu sıralamasına veya gerçek oyuncu sayısına dahil edilmez.

Botlar arkadaş listesinde, gerçek klan üyesi gibi veya sahte sohbet mesajlarıyla gösterilmemelidir.

---

# BÖLÜM F — TEKNİK MİMARİ VE ÜCRETSİZ ALTYAPI

## 27. Önerilen teknoloji

Bu proje GitHub kök dizininden derlenip Cloudflare Pages'te yayınlanacak bir web oyunu/PWA olarak tasarlanmalıdır. 3D izometrik dünya için tarayıcı tabanlı 3D motor kullanılmalıdır.

| Katman | Öneri | Görev |
|---|---|---|
| Dil | TypeScript | İstemci ve sunucu kodunda tip güvenliği |
| Ön yüz derleyici | Vite | Geliştirme ve üretim derlemesi |
| 3D | Three.js | İzometrik çiftlik ve savaş sahnesi |
| UI | HTML/CSS/TypeScript | Menü, kartlar, paneller ve dokunmatik kontroller |
| PWA | Web App Manifest + Service Worker | Ana ekrana ekleme ve temel dosya önbelleği |
| API | Cloudflare Workers | Hesap, envanter, ekonomi, savaş doğrulaması |
| Kalıcı veritabanı | Cloudflare D1 (SQLite) | Oyuncu, kart, kaynak, arkadaş, klan ve çiftlik kayıtları |
| Gerçek zamanlı odalar | Cloudflare Durable Objects | Arena maç odaları ve gerektiğinde sohbet odaları |
| Varlık depolama | Önce Pages statik dosyaları; gerekirse R2 | Büyük görsel/ses/model dosyaları |
| Kaynak kontrolü | GitHub | Ana kod deposu ve sürüm geçmişi |

**Not:** Godot veya Unity ile native/oyun motoru uygulaması geliştirmek ayrı bir teknik yoldur. Bu şartname, kullanıcının GitHub + Cloudflare ücretsiz web yayınlama tercihi nedeniyle TypeScript + Three.js tabanlı web oyunu/PWA yönünü esas alır.

## 28. GitHub depo ve yayınlama düzeni

Kullanıcının istediği düzen:

- GitHub deposunun adı örneğin `arena-game` olabilir.
- Ana dal: `main`.
- Kaynak kodu depo kök dizininde (`/`) bulunur.
- Cloudflare Pages bu GitHub deposuna bağlanır.
- Üretim dalı `main` olarak seçilir.
- Önerilen derleme komutu: `npm run build`.
- Önerilen çıktı dizini: `dist`.
- Cloudflare Pages'in `pages.dev` alt alan adı başlangıçta ücretsiz adres olarak kullanılabilir; özel alan adı zorunlu değildir.
- Worker API ayrı proje/klasör olarak Wrangler ile yayımlanır.

**Önemli ayrım:** GitHub burada kodun ve sürüm geçmişinin bulunduğu yerdir. Oyunun statik web ön yüzünü Cloudflare Pages yayınlar. Kullanıcı hesabı, envanter ve gerçek zamanlı savaş gibi sunucu gerektiren özellikler GitHub Pages içine yazılmaz; Cloudflare Workers ve ilgili servislerde yürütülür. GitHub Pages'i bu oyunun ana sunucusu olarak kullanmak önerilmez; GitHub'ın kendi dokümanı Pages'in SaaS veya hassas işlem gerektiren hizmetleri barındırmak için tasarlanmadığını belirtir.

### 28.1. Önerilen depo yapısı

```text
Arena/
├── index.html
├── package.json
├── vite.config.ts
├── tsconfig.json
├── public/
│   ├── manifest.webmanifest
│   ├── icons/
│   └── assets/
│       ├── cards/
│       ├── animals-3d/
│       ├── buildings-3d/
│       ├── arenas/
│       ├── spells/
│       ├── ui/
│       ├── audio/
│       └── fonts/
├── src/
│   ├── app/
│   ├── ui/
│   ├── scenes/
│   │   ├── farm/
│   │   ├── raid/
│   │   └── arena/
│   ├── cards/
│   ├── army/
│   ├── spells/
│   ├── progression/
│   ├── social/
│   ├── services/
│   ├── styles/
│   └── shared/
├── server/
│   ├── src/
│   │   ├── index.ts
│   │   ├── routes/
│   │   ├── auth/
│   │   ├── game-rules/
│   │   ├── matchmaking/
│   │   ├── durable-objects/
│   │   └── services/
│   ├── migrations/
│   └── wrangler.jsonc
├── shared/
│   ├── types/
│   └── balance/
│       └── game_balance.json
├── docs/
│   ├── GDD.md
│   └── references/
└── README.md
```

Bu yapı örnektir; ekip gerekçeli olarak sadeleştirebilir. Ancak istemci, sunucu, ortak veri modelleri ve görsel varlıklar birbirinden ayrılmalıdır.

## 29. Cloudflare servislerinin görev dağılımı

### Cloudflare Pages

- Statik ön yüz, UI, PWA dosyaları ve indirilebilir görseller.
- GitHub `main` dalına her push sonrası otomatik derleme/yayınlama.
- API veya veritabanı yerine geçmez.

### Cloudflare Workers

- Giriş ve oturum işlemleri.
- Oyuncu profilini ve envanterini okuma/güncelleme.
- Kart geliştirme, ödül ve kaynak hesaplama.
- Arkadaş ve klan işlemleri.
- Savaş komutlarını doğrulama.
- Hileli istekleri ve geçersiz kart/birlik kullanımını reddetme.

### Cloudflare D1

Kalıcı veriler için:

- `users`
- `player_profiles`
- `player_inventory`
- `player_cards`
- `decks`
- `deck_cards`
- `farms`
- `farm_buildings`
- `friend_requests`
- `friends`
- `clans`
- `clan_members`
- `clan_messages` (saklama süresi ve moderasyon politikasıyla)
- `battle_records`
- `battle_rewards`
- `notifications`
- `bot_profiles`

### Cloudflare Durable Objects

- Her gerçek zamanlı arena maçı için oda/koordinatör.
- Gerekirse klan sohbeti için oda.
- WebSocket ile kısa ve yapılandırılmış oyun olaylarının aktarımı.
- Boş odalar için bağlantı kapatma/hibernation yaklaşımı.
- Kalıcı oyuncu ekonomisi D1'de tutulur; maç odası D1'in yerine geçmez.

### R2 (isteğe bağlı)

İlk aşamada tüm görseller küçük ve optimize edilmişse Pages statik varlıkları yeterlidir. Tekil dosya veya varlık toplamı büyürse R2 değerlendirilebilir. R2 zorunlu başlangıç bileşeni değildir.

## 30. Ücretsiz plan sınırları ve gerçekçi beklenti

Aşağıdaki değerler **9 Aralık 2026 tarihinde incelenen resmi Cloudflare/GitHub dokümanlarına** dayalıdır. Limitler değişebilir; geliştirmeye başlamadan önce resmi sayfalar yeniden kontrol edilmelidir.

| Servis | Ücretsiz planda incelenen sınır | Tasarıma etkisi |
|---|---|---|
| Workers | 100.000 istek/gün; istek başına 10 ms CPU sınırı | API hafif olmalı; ağır simülasyon ve gereksiz istek yapılmamalı |
| Pages | Ayda 500 derleme; 20.000 dosya; tek statik dosyada 25 MiB sınırı | Görsel/model dosyaları optimize edilmeli; gereksiz her push yapılmamalı |
| D1 | Günlük 5 milyon satır okuma, 100.000 satır yazma; toplam 5 GB ücretsiz depolama | İndeksler ve verimli sorgular kullanılmalı; her animasyon karesi veritabanına yazılmamalı |
| Durable Objects | SQLite depolamalı DO ücretsiz planda mevcut; 100.000 istek/gün ve 13.000 GB-s/gün dahil | Gerçek zamanlı bağlantı ve mesajlar seyrek/verimli tutulmalı; WebSocket hibernation kullanılmalı |
| R2 | 10 GB-ay depolama; aylık 1 milyon Class A ve 10 milyon Class B işlem | İlk sürümde isteğe bağlı; kota aşımı izlenmeli |
| GitHub Pages | 1 GB yayınlanmış site sınırı ve aylık 100 GB yumuşak bant genişliği gibi sınırlar; ayrıca SaaS için uygun hosting olarak tanımlanmamış | Kod deposu GitHub'da kalır, uygulama Cloudflare Pages'te yayınlanır |

**0 TL hedefinin sınırları:** Ücretsiz planlar sonsuz kapasite veya kesintisiz hizmet garantisi vermez. Ücretsiz günlük limit aşıldığında ilgili servis istekleri hata verebilir veya işlemler limit sıfırlanana kadar durabilir. Gerçek oyuncu sayısı büyüdükçe ücretsiz kapasite yetmeyebilir. Bu nedenle:

- Cloudflare hesabı Free planda tutulmalıdır.
- Ücretli plana otomatik geçiş yapılmamalıdır.
- Ücretli özellik, alan adı veya harici servis etkinleştirilmeden önce hesap sahibinin onayı alınmalıdır.
- Kullanım panelleri düzenli kontrol edilmelidir.
- Kota dolduğunda kullanıcıya anlaşılır bakım/yoğunluk mesajı gösterilmelidir.
- Oyun verisi kota hatası nedeniyle kaybolmamalı; başarısız işlem tekrar denenebilir şekilde tasarlanmalıdır.

## 31. Gerçek zamanlı savaş için teknik yaklaşım

- İstemci 3D grafiği ve animasyonu çizer.
- Sunucu oyuncunun kart oynama, birlik yerleştirme, büyü kullanma ve maç sonucu gibi kritik komutlarını doğrular.
- Her animasyon karesi sunucuya gönderilmez.
- Oyun olayları düşük hacimli, zaman damgalı ve doğrulanabilir mesajlar halinde iletilir.
- Sunucu her maç için izin verilen birlik sayısını, enerji durumunu, kart havuzunu ve süreyi kontrol eder.
- İstemci görsel gecikme için hareketleri yumuşatabilir; ancak hasar, kaynak ve zafer sonucunun otoritesi sunucudur.
- Bağlantı koparsa oyuncuya yeniden bağlanma süresi verilir; maç sonucu sunucuda tutulur.
- İlk prototipte botlu maç ve yerel simülasyon yapılabilir. Gerçek oyunculu PvP, sunucu doğrulaması tamamlanmadan açılmamalıdır.

## 32. Veri güvenliği ve hile önleme

- Altın, mücevher, kart sayısı, kart seviyesi, kupa ve ödül değerleri yalnızca istemci tarafından belirlenemez.
- İstemci `+10000 altın` gibi bir değer gönderdiğinde sunucu bunu doğrudan kabul etmez.
- Her geliştirme/ödül işlemi sunucu doğrulaması ve mümkünse atomik veritabanı işlemiyle tamamlanır.
- Savaşta 10 hayvan sınırı sunucu tarafından kontrol edilir.
- Oyuncu sahip olmadığı kartı kullanamaz.
- Bot/insan kimliği sunucuda tutulur.
- İstek sıklığı sınırlanır; giriş denemeleri ve arkadaş isteği spam'i engellenir.
- Oturum çerezleri güvenli özelliklerle ayarlanır; parolalar düz metin saklanmaz.
- SQL sorguları parametreli kullanılmalıdır.
- API anahtarları ve gizli değerler istemci JavaScript dosyalarına yazılmamalıdır.
- Yönetici yetkileri oyuncu istemcisinden verilemez.
- Düzenli veritabanı dışa aktarma/yedekleme planı hazırlanmalıdır.

---

# BÖLÜM G — PERFORMANS, TEST VE TESLİMAT

## 33. Mobil performans hedefleri

- Orta seviye Android telefonda akıcı oynanış hedeflenmelidir.
- Hedef cihazda 30 FPS altına sık düşüş olmamalı; güçlü cihazlarda 60 FPS hedeflenebilir.
- Gereksiz gerçek zamanlı gölge, yoğun parçacık ve ağır post-processing kullanılmamalıdır.
- Tekrarlanan nesnelerde instancing/batching değerlendirilmeli.
- 3D modeller düşük/orta poligonlu, dokular sıkıştırılmış olmalıdır.
- Kart görselleri WebP/AVIF gibi optimize formatlarda sunulabilir; şeffaflık gerekiyorsa PNG/WebP seçilir.
- Varlıklar ekran/arena bazında tembel yüklenmeli; kullanılmayan sahne bellekten çıkarılmalıdır.
- Düşük performanslı cihazlar için efekt kalitesi ve gölge ayarı bulunmalıdır.
- İlk açılışta yalnızca gerekli varlıklar indirilmelidir.

## 34. PWA ve bağlantı davranışı

- Kullanıcı oyunu tarayıcıdan açabilmeli ve desteklenen cihazlarda ana ekrana ekleyebilmelidir.
- Menü, stil dosyaları ve temel görseller önbelleğe alınabilir.
- Oyuncu çevrimdışıyken gerçek zamanlı savaş, arkadaş/klan, sunucu ekonomisi gibi özellikler çalışmamalıdır; bağlantı durumu açıkça gösterilmelidir.
- Çevrimdışı iken kazanılmış gibi görünen ama sunucuya kaydedilmemiş ödül verilmemelidir.
- Bağlantı geri geldiğinde profil ve koleksiyon sunucuyla senkronize edilir.

## 35. Test senaryoları

Geliştirici aşağıdaki kontrolleri otomatik veya manuel testlerle doğrulamalıdır:

1. Oyuncu 10'dan fazla hayvan seçemez.
2. 10 hayvanın farklı türlere dağıtılması doğru sayılır.
3. Hayvan ölünce 10'luk rezerv geri dolmaz.
4. Çağrılan ek hayvan da 10 sınırına dahil edilir.
5. Büyü kartı hayvan sayacını azaltmaz.
6. Arena destesi 8 karttan fazla olamaz.
7. Arena destesindeki hayvan kartları seçilmiş hayvan rezerviyle uyumlu olmalıdır.
8. Oyuncu sahip olmadığı kartı kullanamaz.
9. Geliştirme maliyeti karşılanmıyorsa kart yükselmez.
10. İstemciden sahte altın/kupa/ödül isteği gönderildiğinde sunucu reddeder.
11. Bot profili her yerde BOT olarak etiketlenir.
12. Botlar insan oyuncu sayısına ve gerçek oyuncu liderlik tablosuna eklenmez.
13. Arkadaş isteği, kabul, kaldırma ve engelleme doğru çalışır.
14. Klan rolü olmayan üye yönetici işlemi yapamaz.
15. 360 × 640 ve 320 px genişlikte UI taşmaz.
16. Dikey ekran düzeninde önemli savaş kontrolleri görünür kalır.
17. Bağlantı kesildiğinde kayıtlı ekonomi kaybolmaz.
18. Ücretsiz kota aşıldığında kullanıcıya hata/yeniden deneme durumu gösterilir.
19. Çiftlik bina yerleşiminde üst üste binme engellenir.
20. Kart görsellerinde hayvanın başı, omuzları ve ayakları kesilmez.

## 36. Ekran listesi

İlk ürün tasarımında aşağıdaki ekranlar planlanmalıdır:

1. Açılış/yükleme ekranı.
2. Kayıt ve giriş ekranı.
3. Kısa öğretici/tutorial.
4. Ana çiftlik/ana menü.
5. Bina seçme ve geliştirme paneli.
6. Kart koleksiyonu.
7. Hayvan kartı detay paneli.
8. Büyü kartı detay paneli.
9. Ordu ve 8 kartlık arena destesi hazırlama.
10. Çiftlik baskını rakip seçme/ön izleme.
11. Çiftlik baskını savaş ekranı.
12. Krallık Arenası savaş ekranı.
13. Savaş sonucu/ödül ekranı.
14. Sandık açma ekranı.
15. Arkadaş listesi ve oyuncu arama.
16. Arkadaş profili ve çiftlik ziyareti.
17. Klan ana ekranı.
18. Klan sohbeti ve üye arama.
19. Kart isteği/bağış paneli.
20. Oyuncu profili ve istatistikler.
21. Görevler ve bildirimler.
22. Ayarlar ve hesap güvenliği.

---

# BÖLÜM H — GELİŞTİRME SIRASI

## 37. Aşamalı üretim planı

### Aşama 0 — Proje iskeleti

- GitHub repo, `main` dalı ve kök dizin hazırlanır.
- Vite + TypeScript + Three.js kurulumu yapılır.
- Cloudflare Pages bağlantısı oluşturulur.
- İlk sayfa telefonda dikey açılır.
- Tasarım token'ları ve UI bileşenleri hazırlanır.

**Teslim:** Telefonda açılan, Cloudflare'de yayınlanan boş oyun kabuğu.

### Aşama 1 — Görsel prototip

- Ahşap çerçeveli ana ekran.
- İzometrik çiftlik prototipi.
- Domuz kartı örneğine uygun tek karakter kartı.
- Kart koleksiyonu ekranı.
- Klan/sohbet ekranının görsel prototipi.
- Dikey ekran yerleşimi ve dokunmatik etkileşimler.

**Teslim:** Görsel olarak tutarlı, gezilebilir arayüz prototipi.

### Aşama 2 — Çalışan temel oyun döngüsü

- İlk 10 hayvanın geçici/nihai kartları.
- İlk 4–6 büyü kartı.
- Kart koleksiyonu ve kart seviye sistemi.
- 10 hayvanlık ordu seçimi ve sayaç doğrulaması.
- Basit botlara karşı ilk izometrik savaş.
- Temel ödül ekranı.

**Teslim:** Bir oyuncunun ordu kurup botla savaşabildiği oynanabilir prototip.

### Aşama 3 — Çiftlik ve baskın

- Oyuncu çiftliği haritası.
- Bina yerleştirme ve geliştirme.
- Altın üretimi ve depolama.
- Savunma kuleleri.
- Çiftlik baskını modu.
- Baskın sonucu, ganimet ve kupa.

**Teslim:** Çiftlik kurma + çiftliğe saldırma döngüsü.

### Aşama 4 — Hesap ve kayıt sistemi

- Workers API.
- D1 veritabanı ve migration dosyaları.
- Kayıt/giriş/oturum.
- Oyuncu profili, koleksiyon, kaynak ve çiftlik kaydı.
- Sunucu tarafı ödül ve kart geliştirme.

**Teslim:** Oyuncu yeniden giriş yaptığında ilerlemesi kaybolmayan çevrimiçi oyun.

### Aşama 5 — Arena ve gerçek zamanlı altyapı

- 8 kartlık arena destesi.
- Enerji sistemi.
- 10 bireysel hayvan rezervi.
- Durable Object maç odaları.
- WebSocket bağlantısı ve yeniden bağlanma.
- Sunucu doğrulamalı arena maçı.

**Teslim:** İki taraflı arena savaşının çevrimiçi çalışması.

### Aşama 6 — Arkadaş ve klan

- Oyuncu koduyla arkadaş ekleme.
- Arkadaş ziyareti ve dostluk savaşı.
- Klan kurma/katılma.
- Klan sohbeti.
- Kart isteği ve bağışı.
- Engelleme, raporlama ve spam koruması.

**Teslim:** Temel sosyal özellikleri çalışan sürüm.

### Aşama 7 — İçerik genişletme ve iyileştirme

- Yeni arena temaları.
- Yeni hayvanlar ve büyüler.
- Görevler, başarılar, sezonlar.
- Klan savaşları ve etkinlikler.
- Performans, hata düzeltme ve denge güncellemeleri.

**Teslim:** İçeriği düzenli güncellenebilir ilk geniş sürüm.

---

## 38. İlk sürüm için kapsam sınırı

İlk oynanabilir sürümde mutlaka bulunması gerekenler:

- Dikey mobil arayüz.
- Ahşap temalı ana ekran.
- 3D izometrik çiftlik sahnesi.
- 2D el çizimi tarzında hayvan kartları.
- Tek koleksiyonda hayvan ve büyü kartları.
- Toplam 10 hayvan sınırı.
- 8 kartlık arena destesi tasarımı.
- Bot rakibe karşı çalışan en az bir savaş modu.
- Basit kart geliştirme ve ödül sistemi.
- Oyuncu ilerlemesini kaydetmeye hazır veri modeli.

İlk sürümde ertelenebilecekler:

- Büyük ölçekli gerçek zamanlı klan savaşları.
- Sesli sohbet.
- Gerçek para ile satın alma.
- Çok sayıda arena ve onlarca hayvan.
- Gelişmiş tekrar izleme sistemi.
- Küresel turnuva ve sezon sistemi.

Bu ayrım, projenin baştan tamamlanamayacak kadar büyümesini önlemek içindir. Ertelenen özellikler mimaride ileride eklenebilir şekilde düşünülmelidir.

## 39. Geliştiriciye teslim ve çalışma kuralları

- Çalışan her aşama GitHub'a commit edilmelidir.
- Büyük özellikler küçük, test edilebilir parçalara ayrılmalıdır.
- Sadece ekran görüntüsü değil, çalışan etkileşim teslim edilmelidir.
- Geçici görseller `placeholder` olarak işaretlenmelidir; nihai sanatsal varlık gibi sunulmamalıdır.
- Oyuncu ekonomisini etkileyen tüm işlemler sunucu tarafında olmalıdır.
- Denge değerleri merkezi config dosyasında tutulmalıdır.
- Kırılan özellikler için bilinen sorunlar listesi tutulmalıdır.
- Her teslimde değişen dosyalar ve test sonuçları belirtilmelidir.
- ZIP istenirse proje kökü doğru yapılandırılmış, çalıştırma talimatları içeren tam proje paketi verilmelidir.
- Kullanıcıya her dosyanın nereye konulacağı ve nasıl çalıştırılacağı açıkça anlatılmalıdır.

---

# BÖLÜM I — REFERANS GÖRSELLERİN KULLANIMI

Bu belgeyle birlikte sağlanan `references/` klasöründeki görseller, geliştirme ekibine tasarım yönünü anlatmak içindir.

| Referans dosyası | Ne için kullanılacak? |
|---|---|
| `pig-character-style.jpg` | Ana karakterin yüzü, büyük omuzları, kontur çizgisi ve 2D kart illüstrasyon tarzı |
| `selected-camera-and-layout.jpg` | Onaylanan 3D izometrik çiftlik, 3D izometrik savaş ve dikey ekran tercihleri |
| `home-and-clan-ui-reference.jpg` | Ana ekran ve klan/sohbet ekranının yerleşim fikri; ahşap çerçeve ve büyük butonlar |
| `card-collection-reference.jpg` | Kart koleksiyonu, kart seviye gösterimi ve kaynak şeridi fikri |
| `arena-deck-reference.jpg` | Sekiz kartlık savaş destesi ve savaş öncesi kart seçimi fikri |
| `clan-card-request-reference.jpg` | Klan içinde kart isteme ve bağış ekranının genel işlevi |
| `magic-items-reference.jpg` | Büyü/özel öğe koleksiyonu ve nadirlik gösterimi fikri |

**Telif/özgünlük notu:** Bu görseller birebir kopyalanacak arayüz veya karakter dosyaları değildir. Yalnızca tasarım yaklaşımını anlatır. Arena'ya ait tüm karakterler, ikonlar, arka planlar, sesler, kart çerçeveleri ve UI bileşenleri özgün olarak üretilmelidir.

---

# BÖLÜM J — KABUL KRİTERLERİ VE SONUÇ

## 40. Proje kabul kriterleri

Bir teslim ancak aşağıdakiler sağlandığında ilgili aşamayı tamamlamış sayılır:

- Tasarım, onaylanan dikey 3D izometrik yönle uyumludur.
- Karakter kartları gönderilen domuz örneğindeki sade, kalın konturlu ve geniş omuzlu illüstrasyon dilini takip eder.
- Ana ekran ve klan ekranı ahşap/parşömen temalı referans düzenini özgün bir tasarımla uygular.
- Hayvan ve büyüler aynı koleksiyon ekranındadır.
- Her savaşta toplam hayvan sayısı kesin olarak 10 ile sınırlıdır.
- İki savaş modu aynı 10 hayvan üst sınırına uyar.
- Arena modu 8 kartlık karışık hayvan/büyü destesi kullanır.
- Botlar açıkça BOT olarak tanımlanır.
- Oyuncu ilerlemesi sunucu tarafında doğrulanır ve kaydedilir.
- Ücretsiz altyapı kotaları gözetilir; limit aşımı durumunda güvenli hata davranışı vardır.
- Android telefonlarda dokunmatik kullanım ve dikey ekran düzeni test edilmiştir.

## 41. Geliştirme ekibine son açıklama

Arena'nın hedefi yalnızca kart ekranlarından oluşan bir demo değildir. Oyuncunun girince yaşayan bir çiftlik gördüğü; hayvanların dolaştığı; binaların geliştirildiği; kartların toplandığı; büyülerin öğrenildiği; arkadaşların ziyaret edilebildiği; klan üyelerinin sohbet edip kart isteyebildiği; iki farklı savaş modunun bulunduğu bir mobil strateji oyunu hedeflenmektedir.

Öncelik sırası görsel kalite ile çalışan oyun döngüsünü birlikte ilerletmektir. Önce kusursuz bir dev oyun yapılmaya çalışılmamalı; ama mimari, ileride arkadaş, klan ve gerçek zamanlı savaş eklenmesini engelleyecek şekilde kurulmalıdır.

**En önemli üç kural tekrar:**

1. Kart karakterleri gönderilen örneğe benzer özgün, sade ve kalın konturlu çizgi-film illüstrasyonlarıdır.
2. Çiftlik ve savaş dünyası renkli 3D izometriktir; telefon düzeni dikeydir; arayüz ahşap çerçeveli ve sıcak tonludur.
3. Her savaşta toplam 10 bireysel hayvan sınırı asla aşılamaz.

---

## 42. Resmî teknik kaynaklar

Bu bağlantılar ücretsiz plan limitlerini ve platform kısıtlarını doğrulamak için eklenmiştir. Limitler zaman içinde değişebileceğinden, gerçek yayına geçmeden önce tekrar kontrol edilmelidir.

- [Cloudflare Workers limits](https://developers.cloudflare.com/workers/platform/limits/)
- [Cloudflare Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/)
- [Cloudflare Pages limits](https://developers.cloudflare.com/pages/platform/limits/)
- [Cloudflare D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/)
- [Cloudflare D1 limits](https://developers.cloudflare.com/d1/platform/limits/)
- [Cloudflare Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/)
- [Cloudflare Durable Objects limits](https://developers.cloudflare.com/durable-objects/platform/limits/)
- [Cloudflare R2 pricing](https://developers.cloudflare.com/r2/pricing/)
- [GitHub Pages limits and usage restrictions](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)

**Belge sonu — Arena GDD/TDD v1.0**
