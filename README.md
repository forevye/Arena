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
3. `wrangler.toml` içindeki `database_id = "PASTE_D1_DATABASE_ID_HERE"` satırı şimdilik yer tutucudur; 2. adımda oluşturduğun veritabanının gerçek kimliğiyle değiştir.

### 2. Cloudflare D1 veritabanı oluştur

1. Cloudflare Dashboard → **Storage & databases** → **D1 SQL Database** → **Create database** (arayüzde menü adı farklı görünürse Dashboard aramasına “D1” yaz).
2. Adı `arena-players` olsun.
3. Konum seçimi sunulursa Avrupa'ya yakın bir bölge seçebilirsin.
4. Oluşan veritabanının **Database ID** değerini kopyala.
5. GitHub'daki `wrangler.toml` dosyasında `PASTE_D1_DATABASE_ID_HERE` metnini bu ID ile değiştir ve kaydet.

### 3. Veritabanı tablosunu oluştur

Cloudflare D1 → `arena-players` → **Console** bölümünü aç ve depodaki `migrations/0001_create_player_saves.sql` dosyasının tamamını çalıştır. Bu tablo, cihaz kimliğine bağlı tek bir JSON oyun kaydı tutar. Terminalden kurulum yapıyorsan bu SQL adımını atla; `npm run db:migrate` aynı migration dosyasını uygular.

### 4. Worker'ı GitHub deposuna bağla ve yayınla

Cloudflare Dashboard → **Workers & Pages** → **Create application** → **Connect to Git** yolundan GitHub deposunu seç. Yeni Git bağlı uygulamalarda Cloudflare'ın Workers Builds akışı kullanılabilir. Proje kök dizini `/`, build komutu `npm run build`, deploy komutu `npx wrangler deploy` olmalıdır. `package.json` içinde Wrangler sürümü tanımlıdır; Worker adı Dashboard ve `wrangler.toml` içinde `arena-game` olarak aynı kalmalıdır. Bu projedeki `wrangler.toml` statik `dist/` dosyalarını ve `/api/*` Worker isteklerini aynı uygulamada tanımlar. İlk dağıtımda `workers.dev` adresi oluşturulur.

Alternatif olarak bilgisayarda terminal kullanabiliyorsan proje klasöründe:

```bash
npm install
npx wrangler login
npm run db:migrate
npm run deploy
```

`wrangler login` tarayıcıda Cloudflare yetkilendirmesi açar. `npm run db:migrate` D1 tablosunu migration dosyasıyla kurar. `npm run deploy`, önce `dist/` üretir, sonra Worker ve statik dosyaları yayınlar.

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
