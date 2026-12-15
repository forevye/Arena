# ARENA — Sunucu tarafı konsol komutları (sırayla)

Hepsi proje klasöründe (`package.json` ile aynı yer) çalıştırılır. Windows PowerShell ve macOS/Linux farkı olan yerde ikisi de verildi.
`DB` = `wrangler.toml` içindeki D1 bağlama adı, `arena` = veritabanı adı. Komutlar Wrangler 4 içindir (`package.json` zaten `^4.173.0`).

> Doğrulama notu: Bu komutları Cloudflare hesabına erişimim olmadığı için ben çalıştıramadım. Bu yamadaki SQL (göç + temizlik + yazma kuralı) gerçek SQLite üzerinde testlerle denendi; `wrangler` komutlarının kendisi dokümantasyondaki biçimle yazıldı. Bir komut hata verirse çıktıyı olduğu gibi gönder.

## 0) Ön koşul
```bash
node -v          # v22.12 veya üstü olmalı
npm install      # bağımlılıkları kurar (pakette package-lock.json yok)
```

## 1) Yerelde doğrula (yayından önce, bilgisayarda)
```bash
npm run typecheck
npm test         # 335 test; hepsi geçmeli
npm run build    # dist/ üretir; public/_headers dosyası dist/ köküne kopyalanır
```
`dist/_headers` dosyasının oluştuğunu kontrol et (macOS/Linux: `ls dist/_headers`, PowerShell: `dir dist\_headers`).

## 2) Cloudflare'a giriş
```bash
npx wrangler login
npx wrangler whoami          # doğru hesap görünmeli
```

## 3) Uygulanacak göçleri gör
```bash
npx wrangler d1 migrations list DB --remote
```
Beklenen: `0003_indexes_cleanup.sql` "uygulanmamış" görünür (0001 ve 0002 daha önce uygulanmış olmalı).

## 4) ÖNCE yedek al (göçten ve dağıtımdan önce)
```bash
# macOS / Linux
npx wrangler d1 export arena --remote --output=arena-yedek-$(date +%F).sql
# Windows PowerShell
npx wrangler d1 export arena --remote --output="arena-yedek-$(Get-Date -Format yyyy-MM-dd).sql"
```
Oluşan `.sql` dosyasını bilgisayarında sakla; Git deposuna KOYMA (oyuncu verisi ve parola özetleri içerir).

## 5) Göçü uygula (yalnızca indeks ekler, veri silmez)
```bash
npm run db:migrate           # = npx wrangler d1 migrations apply DB --remote
```
Doğrula:
```bash
npx wrangler d1 execute DB --remote --command "SELECT name FROM sqlite_master WHERE type='index' AND name LIKE 'idx_%' ORDER BY name"
```
Beklenen yeni indeksler: `idx_accounts_last_login`, `idx_attack_locks_expires`, `idx_attacks_started`, `idx_login_attempts_window`, `idx_player_saves_updated`, `idx_sessions_expires`.

## 6) Yayınla
```bash
npm run deploy               # build + göç + wrangler deploy (tek komut)
```
Çıktıda `schedule: 17 3 * * *` (günlük temizlik) satırı görünmeli. Görünmüyorsa Cloudflare Dashboard → Workers → `arena-game` → Settings → Triggers → Cron bölümüne bak.

## 7) Canlıyı doğrula
`<adres>` = `https://arena-game.<hesap-alt-alan-adın>.workers.dev`
```bash
curl https://<adres>/api/health
# beklenen: {"ok":true,"service":"arena-api","database":true}

curl -I https://<adres>/
# beklenen başlıklar: x-content-type-options: nosniff, referrer-policy, x-frame-options

# index.html içindeki /assets/....js adını kopyala:
curl -I https://<adres>/assets/<dosya-adi>.js
# beklenen: cache-control: public, max-age=31536000, immutable
```
Oyunu telefonda aç → Profil → bulut durumu "Bulut kaydı güncel" olmalı.

## 8) Günlük temizliği dene (isteğe bağlı)
Yerelde, canlı veriye dokunmadan:
```bash
npx wrangler dev --test-scheduled
# başka bir terminalde:
curl "http://localhost:8787/__scheduled?cron=17+3+*+*+*"
```
Canlıda ilk gerçek çalışma ertesi gün 03:17 UTC'de olur. Günlüğü izlemek için:
```bash
npx wrangler tail arena-game --format pretty
# 03:17 UTC sonrasında şu satırı ara:  arena-maintenance {"sessions":..,"loginAttempts":..,"attackLocks":..,"attacks":..}
```

## 9) Haftalık izleme (salt okunur)
```bash
npx wrangler d1 info arena
npx wrangler d1 execute DB --remote --command "SELECT (SELECT COUNT(*) FROM accounts) AS hesap, (SELECT COUNT(*) FROM player_saves) AS kayit, (SELECT COUNT(*) FROM sessions) AS oturum, (SELECT COUNT(*) FROM attacks) AS saldiri, (SELECT COUNT(*) FROM login_attempts) AS deneme"
```
Ücretsiz plan sınırları (Workers 100.000 istek/gün, D1 5 milyon satır okuma ve 100.000 satır yazma/gün, 500 MB/veritabanı) için Cloudflare Dashboard → Workers & Pages → `arena-game` → Metrics ve D1 → `arena` → Metrics sayfalarına bak.
`oturum` ve `deneme` sayıları günlük temizlikten sonra düşmeli; sürekli artıyorsa 8. adımdaki günlüğe bak.

## 10) Sorun çıkarsa geri alma
Yalnızca kodu eski sürüme döndürmek (veritabanı indeksleri zararsızdır, kalabilir):
```bash
npx wrangler deployments list
npx wrangler rollback
```
Veri felaketinde (yanlışlıkla silme/bozulma) D1 Time Travel ile geri dönüş — DİKKAT: geri yükleme mevcut veriyi o ana döndürür:
```bash
npx wrangler d1 time-travel info arena
npx wrangler d1 time-travel restore arena --timestamp=2026-12-15T12:00:00Z
```
(Önce 4. adımdaki gibi yeni bir `export` almadan restore etme.)

## 11) Gerekirse elle temizlik (günlük görev çalışmadıysa)
```bash
npx wrangler d1 execute DB --remote --command "DELETE FROM sessions WHERE expires_at <= strftime('%s','now')*1000"
npx wrangler d1 execute DB --remote --command "DELETE FROM attack_locks WHERE expires_at <= strftime('%s','now')*1000"
```
Eski oyuncu kayıtlarını OTOMATİK silmiyoruz. Ne kadar eski kayıt var görmek için (salt okunur):
```bash
npx wrangler d1 execute DB --remote --command "SELECT COUNT(*) AS yuz_seksen_gundur_yazilmayan FROM player_saves WHERE updated_at < (strftime('%s','now') - 15552000) * 1000"
```
Silme kararı sende; silmeden önce 4. adımdaki yedeği al.
