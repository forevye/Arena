# RAPOR 03 — Üretim ve satış kuralları

## Dosyalar (hepsi izinli yollar)
- `shared/trade/index.ts` — kurallar (taslağın dışa açık imzaları aynen korundu, yeni fonksiyonlar eklendi)
- `shared/balance/trade.json` — tüm sayılar (tarifler, süreler, fiyat çarpanları, kervan saatleri, tezgâh hızı)
- `tests/trade.test.ts` — 20 test (`run.ts`'e EKLENMEDİ, Hesap 10 ekler)

## Ne yaptım
- **Tarifler:** değirmen 2 kül buğdayı → 1 un (30 sn, seviye 2); fırın 2 un → 1 ekmek (2 dk, seviye 5); kazan 1 ay mantarı + 1 kan gülü → 1 iksir (5 dk, seviye 9). Bina başına aynı anda 2 iş. Her iş 1 ürün verir (sözleşmede `Job.output` tek mal).
- **Fiyatlar:** bitki değeri = tohum maliyeti ÷ verim × 1.5 (`cropInfo`'dan okunur); işlenmiş mal = girdi değerleri × 1.25. Tezgâh birim fiyat aralığı = temel değerin 0.8–1.4 katı. Böylece tohum maliyeti/verim değişse bile kâr katı sabit kalır.
- **Sipariş panosu:** 3 sipariş, teslimden sonra hemen yenisi. Yalnızca oyuncunun seviyesinde üretilebilen mallar istenir (bitki açık + bina açık + girdiler üretilebilir). Ödül = mal değeri × 1.1–1.3 (altın), XP üst sınırlı. Aynı mallardan kaçınılır.
- **Tezgâh:** 4 göz, en çok 10 adet, birim fiyat `priceRange` içinde. Satılma süresi = adet × 30 sn × (0.5 … 3, fiyat arttıkça artar): pahalı = geç. `soldAt` = satılacağı an. Alıcı her zaman BOT (`stallBuyer`).
- **Kervan:** her 3 saatlik dilimin ilk 1 saatinde gelir (dilim = `floor(now/3sa)`), mal değeri × 1.5–1.7 ödüyor, 2–3 çeşit mal ister.
- **İdempotans:** siparişler ve kervan tohumdan (`world.seed` + sayaç/dilim) üretilir; `refreshTrade` yeniden çağrılınca hiçbir şey değişmez, altın vermez.
- **Çift tahsilat engelleri:** teslim edilen sipariş kaldırılır (kimlik benzersiz); teslim edilen kervan pencere bitene dek `…x` kimlikli işaretle kalır; tahsil edilen tezgâh gözü boşalır; toplanan iş silinir.
- **Başarısız işlem kaydı değiştirmez:** testler kaydı önce/sonra karşılaştırır.
- Yeni yardımcılar: `basePrice`, `producibleItems`, `canFulfill`, `caravanStatus`, `stallStatus`, `stallSaleMs`, `stallBuyer`, `cancelStall`, `fmtMs`, sabitler `MAX_JOBS_PER_FACTORY`, `STALL_SLOTS`, `STALL_MAX_QTY`.

## Ne test ettim (gerçekten çalıştırıldı)
- `tsc --noEmit -p tsconfig.json`: hatasız.
- `tsx tests/run.ts`: 152/152 geçti.
- `tsx --test tests/trade.test.ts`: 20/20 geçti. İçerik: tarifler, iş başlatma/toplama, eksik malzeme, dolu ambar, 2 iş sınırı, çift tahsilat (iş, sipariş, tezgâh, kervan), süresi dolmuş kervan, saniyede bir yenileme, aynı tohum aynı sonuç, seviyeye göre sipariş, ödül üst sınırı, 1 saatlik tezgâh döngüsü simülasyonu, şişirilmiş tezgâh kaydı. İki kasıtlı bozma (tezgâh boşaltmama, kervan işareti koymama) testler tarafından yakalandı.
- `tsc --noEmit -p tests/tsconfig.json`: **2 hata var, ikisi de benim dışımda**: `tests/farmview.test.ts(148)` ve `tests/rules.test.ts(222)` (assert aşırı yükleme uyuşmazlığı). Bu ortamda `@types/node` yoktu, başka bir kurulumdaki sürümü bağladım; hata o sürümden gelmiş olabilir. Benim dosyamda hata yok. Temiz kurulumda doğrulanmadı.

## Eksikler / sınırlar
- **Gerçek `garden` ile denenmedi:** Hesap 02'nin dosyası taslaktı (`cropInfo` her bitki için aynı değer döndürüyor). Testler `cropInfo`'dan dinamik okur ama gerçek değerlerle çalıştırılmadı. Tohum bedava (`seedCost` 0) olursa fiyat tabanı 1 altındır; ilk bitkide küçük, zamana bağlı bir kazanç doğar.
- **Binalar çiftlikte bina mı?** Sözleşmede fabrikalar `farm.buildings` ile bağlı değil; `startJob` yalnızca seviye kontrol eder. Bina inşa şartı Hesap 04/10 kararı.
- `refreshTrade` satılan tezgâhı OTOMATİK ödemez (taslak yorumundaki "işler" ifadesinden saptım): altın `collectStall` ile alınır, böylece çift ödeme olmaz. `refreshTrade` yalnızca bozuk gözleri boşaltır ve diziyi 4 göze tamamlar.
- Saat/anti-hile istemci tarafında: cihaz saatini ileri alan oyuncu kervan/tezgâhı hızlandırabilir. Sunucu doğrulaması bu turda yok.
- Ekran/arayüz yapılmadı, görülmedi.
- Kayıtta `ext` yoksa `ensureExt` onu oluşturur (başarısız işlemde de); testler `ext` varken kıyaslar.

## İstekler
- **Hesap 01 (kayıt):** `trade.caravan.order.id` sonundaki `x` (teslim edildi işareti) ve `o…`/`k…`/`j…` kimlikleri korunmalı; `need` ve `gold`/`xp` ≥ 1 kabul edilmeli. İşaret düşerse aynı pencerede kervan ikinci kez ödeyebilir.
- **Hesap 04 (arayüz):** ekran açılışında ve saniyede bir `refreshTrade` çağırın; satılan gözler için "Topla" düğmesi (`collectStall`); alıcı adının yanında kırmızı **BOT** etiketi (`stallBuyer`); kervan durumu için `caravanStatus`.
- **Hesap 02:** fiyatlar `cropInfo(id).seedCost / yield` ve `unlockLevel` değerlerine dayanır; bu alanlar gerçek (bitkiye göre değişen) olmalı.
- **Hesap 10:** `tests/trade.test.ts` dosyasını `tests/run.ts`'e ekleyin.
