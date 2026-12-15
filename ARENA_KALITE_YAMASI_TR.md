# ARENA — Kalite / Optimizasyon / Akıcılık / Sürdürülebilirlik Yaması

Temel alınan paket: `ARENA_LIVING_FARM_COMPLETE.zip`. Sunucu komutları için: [`SUNUCU_KONSOL_KOMUTLARI_TR.md`](./SUNUCU_KONSOL_KOMUTLARI_TR.md).

## Uygulama
Yöntem 1 (en kolayı): `ARENA_KALITE_YAMASI.zip` içindeki `Arena-main/` klasörünü proje klasörünün ÜSTÜNE aç (aynı yollu dosyalar değişir, yeni dosyalar eklenir; silinen dosya yok).
Yöntem 2: proje kökünde `git apply arena-kalite-yamasi.patch` (veya `patch -p1 < arena-kalite-yamasi.patch`).
Sonra: `npm install && npm run verify`, ardından `SUNUCU_KONSOL_KOMUTLARI_TR.md` sırasıyla ilerle.

## 1) Düzeltilen kritik hata (özgün pakette vardı)
- **Yaşayan Dünya çiftlik ekranı ilk karede donabiliyordu.** `loop()` ilk karede negatif `dt` üretebiliyordu (rAF zaman damgası döngü kurulumundan önce gelebilir); `drawBiomeRiver` negatif zamanda `pts[-1]` okuyup hata fırlatıyor, hata `loop()` içinde yakalanmadığı için sonraki kare hiç planlanmıyordu. Sonuç: zemin ve nehir çizilir, bina/ağaç/birlik hiç görünmez, ekran donar. Tarayıcıda (Chromium) özgün pakette bire bir yeniden üretildi; yamadan sonra sahne tam çiziliyor.
- Düzeltme: `src/ui/dom.ts` `loop()` (dt/t ≥ 0, sonraki kare önce planlanır, `fn` hataları yakalanır) + nehir parıltı indeksi güvenli modül. Regresyon testi: `tests/perf.test.ts`.

## 2) Akıcılık / optimizasyon
- **Otomatik kalite bekçisi** (`src/app/perf.ts`): "Grafik kalitesi: Otomatik" artık gerçekten otomatik. Kare süresini ölçer; sürekli yavaşsa low'a iner (çözünürlük tavanı 1×, daha az hayvan/ateş böceği), akıcıysa yükselir. Histerezis + bekleme süresiyle titreşmez. Elle seçilen kalite (düşük/orta/yüksek) aynen korunur.
- Çiftlik çiziminde her karede yapılan işler azaltıldı: JSON anahtar üretimi/sıralama (kayıt değişince bir kez), nehir hücre taraması, `upgradeInfo` (saniyede bir), pahalı `shadowBlur` (kaldırıldı, ucuz halo), ateş böceği gradyanı (önbellekli sprite), ekran dışı dekor/canlı çizimi (elendi).
- **Bulut eşitlemesi** (`src/app/cloud.ts`, `sync-policy.ts`): önceden her değişiklikte önce tüm kaydı indirip (GET) sonra yüklüyordu (2 istek, 2,5 sn'de bir). Şimdi oturumda bir kez karşılaştırır; sonra yalnızca değişen kayıtta tek PUT, en az 12 sn arayla, aynı içerik tekrar gönderilmez, hata olunca üstel geri çekilme (15 sn → 5 dk). İki cihaz çakışması sunucuda sürüm kontrolüyle (409) yakalanır; veri ezilmez.
- Service worker: `/assets/` dosyaları önbellekten (hızlı açılış, çevrimdışı), önbellek 80 kayıtla sınırlı (eski sürüm dosyaları birikmez). Statik dosyalar için `public/_headers`: hash'li dosyalara 1 yıl `immutable` önbellek + temel güvenlik başlıkları. `index.html`: yazı tipi sunucusuna `preconnect`.

### Ölçüm (dürüst özet)
Headless Chromium + yazılım rasterleştirici, 390×780 @3×, yeni kayıt, 6 sn:
- Kalite "Otomatik": özgün (çökme düzeltmesiyle) ≈ 31 kare/sn → yamalı ≈ 52 kare/sn (3 tekrar, tutarlı). Bu kazanç bekçinin çözünürlüğü/kaliteyi indirmesinden geliyor.
- Kalite "Yüksek" sabit (bekçi devre dışı): iki sürüm arasında fark ölçülemedi (gürültü içinde). Kod seviyesindeki sadeleştirmelerin boş/yeni bir kayıtta ölçülebilir etkisi yok; kalabalık çiftliklerde (çok dekor/yapı) faydası beklenir ama bunu ölçmedim.
- Gerçek telefonda ölçüm yapılmadı.

## 3) Sürdürülebilirlik (sunucu)
- `migrations/0003_indexes_cleanup.sql`: yalnızca `CREATE INDEX IF NOT EXISTS`; canlıda güvenli.
- `server/maintenance.ts` + `wrangler.toml` `[triggers] crons`: günlük 03:17 UTC temizlik (süresi dolmuş oturum, sayaç, saldırı kilidi; 30 günden eski saldırı kaydı). Oyuncu kayıtları ve hesaplar otomatik silinmez.
- `/api/save`: aynı oyuncu için en az 2 sn arayla yazma (aşılırsa 429 + Retry-After; D1 ücretsiz yazma kotasını korur), `X-Base-Updated-At` ile iyimser eşzamanlılık, yanıtta `updatedAt`. Başlıksız eski istemciler çalışmaya devam eder.
- Giriş kilidi kontrolü anahtar başına sorgu yerine tek sorgu.

## 4) Kalite
- 6 meyve ikonu (kiraz, elma, şeftali, armut, portakal, erik) yalnızca renk farkıyla aynı elipsti; her birine ayrı silüet verildi. Reçel de meyve suyuyla aynı şişeydi; artık kavanoz. (Renk körü oyuncular için de okunur.) Ekran görüntüsüyle doğrulandı.
- `tests/garden-art.test.ts`: eski "14 eşya" kontrolü (yamadan önce başarısızdı) gerçek sayıya uyarlandı.

## Test durumu
- Yamadan önce: 323 testten 322 geçti (1 başarısız). Şimdi: **335/335 geçti** (12 yeni test). `tsc --noEmit -p tsconfig.json` temiz.
- `tests/tsconfig.json` ile tip denetiminde 2 uyarı (`farmview.test.ts`, `rules.test.ts`) var; özgün pakette de aynı, bu ortamdaki `@types/node` sürümünden kaynaklanıyor olabilir.
- **Çalıştıramadığım:** `npm run build` (Vite; bu ortamda bağımlılık indirilemiyor) — bunun yerine tüm istemci esbuild ile paketlendi ve tarayıcıda açılıp denendi. Gerçek Cloudflare dağıtımı, `wrangler` komutları, Cron tetiklemesi ve Android cihaz testi yapılmadı.

## Bilerek yapılmayanlar (sonraki adım önerileri)
- `src/iso/draw.ts` içindeki bina gradyanları her karede yeniden oluşturuluyor; bina başına önbellek bir sonraki büyük kazanç olur.
- Statik dekoru (ağaç/kaya) tek katmana önbelleklemek derinlik sıralamasını değiştirdiği için riskliydi, yapılmadı.
- İçerik Güvenlik Politikası (CSP): Google Fonts ve satır içi stiller nedeniyle kırılma riski var; önce "report-only" denenmeli.
- `player_saves` için eski kayıt saklama süresi sahibinin kararıdır; sadece sayma sorgusu verildi.
