# Arena — oynanabilir ilk sürüm

Arena, mobil dikey ekran için Vite + TypeScript ile hazırlanmış hayvan kartlı strateji oyunu prototipidir. Oyuncu ilerlemesi cihazda otomatik saklanır; Cloudflare Workers + D1 bağlantısı kurulduğunda aynı kayıt sunucuya da eşitlenir.

## Bu ZIP'te çalışanlar

- **Üs:** başlangıç yapıları, kaynak üretimi/toplama, yapı kurma ve geliştirme.
- **Arena:** bot rakibe karşı iki koridorlu gerçek zamanlı maç, enerji, kart oynama, büyüler, kule canları, maç sonucu ve ödül.
- **Kartlar:** koleksiyon, kartı desteye ekleme/çıkarma, hayvan ordusu sayısını düzenleme (toplam en fazla 10), kart yükseltme.
- **Görevler:** günlük ödül, ücretsiz sandık, sandık açma, günlük görevler ve ödüller.
- **Profil:** isim/avatar, istatistikler, ses/titreşim ayarları, JSON yedek alma/yükleme.
- **Kayıt:** `localStorage` yerel kayıt; isteğe bağlı Cloudflare D1 bulut yedeği.
- **PWA:** ana ekrana kurulabilir uygulama manifest'i ve temel çevrimdışı dosya önbelleği.

## Şu anki sınırlar — önemli

Bu paket **oynanabilir ilk sürümdür**, tamamlanmış çevrimiçi ticari oyun değildir. Arena maçlarında rakipler BOT'tur. Gerçek oyunculu eşleştirme, hesap/parola sistemi, klan/sohbet, arkadaş sistemi, oyuncular arası baskın ve tam 3D izometrik sahneler bu sürümde yoktur. Cloudflare bağlantısı yalnızca oyuncu kaydını D1'e eşitler; kimlik doğrulaması veya hileye karşı sunucu-otoriter savaş doğrulaması sağlamaz. Aynı cihazdaki rastgele oyuncu kimliği kaybolursa bulut kaydına erişim kurtarılamayabilir. Bu nedenle Profil bölümünden düzenli JSON yedeği indir.

## Bilgisayarda yerel çalıştırma

Gerekenler: Node.js 22.12 veya üstü ve npm.

```bash
npm install
npm run dev
```

Üretim derlemesi ve TypeScript kontrolü:

```bash
npm run typecheck
npm run test
npm run build
```

Derleme çıktısı `dist/` klasörüdür. Oyun temel özellikleri için üçüncü taraf oyun sunucusu gerekmez.

## Cloudflare'a 0 TL hedefiyle yayınlama

Cloudflare hesabı ve GitHub hesabı senin tarafından açılır. Bu projede Worker dağıtımı için Wrangler 4 kullanılır. Bu ZIP hesabına bağlanmış değildir; aşağıdaki adımları sen uyguladıktan sonra site yayınlanır. Başlangıç için ücretli Workers planına geçme ve ücretli alan adı satın alma. `workers.dev` alt alan adıyla başla.

### 1. Projeyi GitHub'a koy

1. ZIP'i aç ve içindeki `Arena` klasörünün dosyalarını yeni GitHub deposunun köküne yükle.
2. Depo dalının adı `main` olsun. `package.json`, `wrangler.toml`, `server/`, `migrations/` ve `src/` doğrudan kökte durmalı.
3. `wrangler.toml` dosyası mevcut `arena` D1 veritabanına ve ekrandaki Database ID değerine göre yapılandırılmıştır.

### 2. Mevcut Cloudflare D1 veritabanını kullan

Cloudflare ekran görüntüsündeki veritabanı adı `arena` ve Database ID `055576f5-281a-4660-b63c-8805503c3d19` olarak `wrangler.toml` içine işlendi. Yeni bir D1 veritabanı oluşturma. Dashboard'da aynı ID'nin `arena` veritabanına ait olduğunu doğrula.

### 3. Veritabanı tablosunu oluştur

Deploy betiği `npm run db:migrate` komutunu çalıştırır. Bu komut `DB` binding'ine bağlı `arena` veritabanına `migrations/0001_create_player_saves.sql` dosyasını uygular ve `player_saves` tablosunu oluşturur. İstersen bu migration'ı Cloudflare D1 → `arena` → **Console** bölümünde elle de çalıştırabilirsin.

### 4. Worker'ı GitHub deposuna bağla ve yayınla

Cloudflare Dashboard → **Workers & Pages** → **Create application** → **Connect to Git** yolundan GitHub deposunu seç. Yeni Git bağlı uygulamalarda Cloudflare'ın Workers Builds akışı kullanılabilir. Proje kök dizini `/`, build komutu `npm run build`, deploy komutu `npm run deploy` olmalıdır. Deploy betiği önce D1 migration dosyalarını uygular, ardından Worker’ı yayınlar. `package.json` içinde Wrangler sürümü tanımlıdır; Worker adı Dashboard ve `wrangler.toml` içinde `arena-game` olarak aynı kalmalıdır. Bu projedeki `wrangler.toml` statik `dist/` dosyalarını ve `/api/*` Worker isteklerini aynı uygulamada tanımlar. İlk dağıtımda `workers.dev` adresi oluşturulur.

Alternatif olarak bilgisayarda terminal kullanabiliyorsan proje klasöründe:

```bash
npm install
npx wrangler login
npm run db:migrate
npm run deploy
```

`wrangler login` tarayıcıda Cloudflare yetkilendirmesi açar. `npm run db:migrate` D1 tablosunu `DB` binding üzerinden kurar. `npm run deploy`, önce `dist/` üretir, sonra migration’ları uygular ve Worker ile statik dosyaları yayınlar.

### 5. Bağlantıyı doğrula

Yayın adresinin sonuna `/api/health` ekle. Şuna benzer yanıt görünmeli:

```json
{"ok":true,"service":"arena-api","database":true}
```

Ardından oyunu aç → Profil → Cloudflare kayıt eşitlemesi. Durum **Bulut kaydı güncel** olduğunda D1 bağlantısı çalışıyor demektir. Geliştirme makinesinde `/api` endpoint'i kurulmadığı için profil "Yerel kayıt" gösterebilir; bu normaldir.

## Ücretsiz plan notları

Workers Free ve D1 Free ücretsiz kullanım kotalarıyla küçük prototip için tasarlanmıştır; ücretsiz kota sınırsız değildir. `workers.dev` alt alan adıyla başla; ücretli Workers planı veya özel alan adı satın alma. Mevcut dokümantasyonda Workers Free için günlük 100.000 istek ve istek başına 10 ms CPU; D1 Free için günlük 5 milyon satır okuma, 100.000 satır yazma, hesap genelinde 5 GB depolama ve veritabanı başına 500 MB sınırları listelenir. Ücretsiz kotalar aşılırsa ilgili servis günlük limit sıfırlanana kadar istekleri reddedebilir. Kullanımı Cloudflare Dashboard'dan takip et; ücretli plana otomatik geçiş yapma.

## Güvenlik / yedek

- Bulut kaydı e-posta/parola hesabı değildir; cihazda üretilen rastgele kimlikle bulunur.
- Bu sürümde savaş ödülleri istemci tarafında hesaplanır. Rekabetçi gerçek oyunculu PvP açılmadan önce savaş sonucu sunucuda yeniden simüle edilmeli ve doğrulanmalıdır.
- Profil → **Yedeği indir (JSON)** ile düzenli yedek al. Yeni cihazda aynı bölüme giderek **Yedek yükle** kullan.
- D1 veritabanı kimliğini veya Cloudflare yönetim bilgilerini herkese açık sohbetlerde paylaşma.

## Kalite

Hedef görünüm, bütçeler, test ve teslim kontrol listeleri: [`docs/KALITE.md`](docs/KALITE.md).

## Living World Update (14 Aralık 2026)

Bu sürümde hayvancılık/yem üretimi, iki yeni makine, beş arazi geliştirmesi, makine ustalığı, araştırma, haftalık etkinlik, 6 birliklik garnizon ve profil üzerinden çevrimiçi hesap/komşu paneli eklendi. Tam değişiklik listesi, sınırlamalar ve Cloudflare D1 yayın adımları için [`ARENA_LIVING_WORLD_UPDATE.md`](./ARENA_LIVING_WORLD_UPDATE.md) dosyasına bak.

Önemli: Bahçe/ekim ekranı hâlâ izometrik üs haritasından ayrıdır; çevrimiçi hesap sistemi de henüz sunucu tarafında doğrulanmış gerçek oyuncu PvP/ganimet senkronizasyonu değildir.

## İki Dünya ve Yaşayan Çiftlik Güncellemesi (14 Aralık 2026)

Bu pakette Yaşayan Dünya ve korunmuş Gotik Dünya arasında geçiş, Doğa Marketi'nden satın alınabilen 19 ağaç/bahçe/su dekoru, meyve ve lavanta hasadı, tarifler, satış, saklama-yeniden yerleştirme ve dört mevsim döngüsü eklendi. Ayrıntılar ve bu sürümün kapsam sınırları için [`ARENA_TWO_WORLDS_IMPLEMENTATION.md`](./ARENA_TWO_WORLDS_IMPLEMENTATION.md) dosyasına bak.

Deployment configuration update.
