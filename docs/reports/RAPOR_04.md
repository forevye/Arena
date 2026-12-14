# RAPOR 04 — Tarım ve pazar ekranları

## Dosya listesi (hepsi "SENİN DOSYALARIN" içinde)
| Yol | Ne |
|---|---|
| `src/screens/garden/index.ts` | Tarla penceresi; `shell.registerOpener('garden', …)` |
| `src/screens/garden/model.ts` | Tarla görünüm modeli (saf, kaydı değiştirmez) |
| `src/screens/garden/scope.ts` | Pencere ömrü: kapanınca tüm zamanlayıcı/dinleyiciyi tek çağrıyla temizler |
| `src/screens/garden/ui.ts` | Ortak tam ekran pencere çerçevesi, eşya ikonu (yedek simgeli), kazanç yazısı |
| `src/screens/market/index.ts` | Pazar penceresi; `shell.registerOpener('market', …)` |
| `src/screens/market/model.ts` | Pazar görünüm modeli (saf) |
| `src/styles/garden.css` | Tüm stiller, `gd-` ön ekli |
| `tests/garden-view.test.ts` | 17 test |

`register()` imzaları (`garden`, `market`) korundu. Başka hiçbir dosyaya dokunulmadı.

## Ne yaptım
**Açılış:** Hesap 08 `shell.open('garden')` ve `shell.open('market')` çağırır. Pazar ayrıca `shell.open('market', { tab: 'make' | 'orders' | 'stall' | 'caravan' })` kabul eder (açıksa sekmeye geçer). İki pencere de `shell.fullscreen` ile tam ekran açılır, kendi başlığı/altın çipi/geri düğmesi vardır; Esc ile de kapanır; aynı pencere iki kez açılmaz. Tarla ↔ Pazar arasında başlıktan/alttan geçiş var.

**Tarla:** ambar doluluk çubuğu + "Genişlet"; Ek/Biç aracı; 5 tohum kartı (maliyet, süre, seviye kilidi, parası yetmiyorsa kırmızı); tarla ızgarası (her hücrede büyüme sayacı, hazır = yeşil parıltı + nokta); **parmakla sürükleyerek toplu ekme/biçme** (her hücre sürüklemede bir kez işlenir, tek özet bildirim); "Boşlara ek" / "Hepsini biç"; "Tarla aç"; ambardaki ürünler; hasatta hücre üstünde `+N` yazısı (envanter farkından).

**Pazar:** 4 sekme. *Üretim:* tarif (elde/gereken), süre, seviye kilidi, çalışan işler (geri sayım, hazır olunca "Topla"). *Sipariş:* kalemler, ödül, "Teslim et". *Tezgâh:* 4 yuva; boş / satışta / satıldı; "Tezgâha koy" alt sayfası (ürün, adet, fiyat aralığı, toplam) ve "Altını al". *Kervan:* istek, geri sayım, "Kervana yükle". Sekmelerde hazır işi olan sekmeye yeşil nokta.

Kurallar yazılmadı: yalnızca `shared/garden` ve `shared/trade` işlevleri çağrılır; `reason` metni bildirim olarak gösterilir. Kayıt yalnızca `update(…)` ile değişir; ext yoksa açılışta bir kez `ensureExt` ile oluşur. Çizim `drawCrop` ile; ikon `itemIconUrl` boş dönerse emoji yedeği görünür. Zaman her yerde `now()`; kural dosyası yazmadığım için `Date.now`/`Math.random` yok.

**Pencere kapanınca:** ticker, kayıt aboneliği, Esc dinleyicisi, hücre yazıları için zamanlayıcılar tek `Scope` ile temizlenir. `refreshTrade` her saniye değil, yalnızca bilinen bir olay anı (iş bitişi, satış, kervan süresi) gelince ya da pano/kervan boşken en sık 5 sn'de bir çağrılır (kaydı boşuna yazmasın).

## Ne test ettim (gerçekten çalıştırılanlar)
- `tsc --noEmit -p tsconfig.json`: **hatasız**.
- `tests/tsconfig.json` ile `tsc`: bu ortamda `@types/node` kurulu olmadığı için çalışmadı (kurulum için ağ yok). Aynı kontrolü `@types/node` yolunu gösteren geçici bir yapılandırmayla yaptım: **benim dosyalarımda hata yok**; yalnızca benim olmayan `tests/farmview.test.ts:148` ve `tests/rules.test.ts:222` satırlarında, buradaki daha yeni `@types/node` sürümüne bağlı 2 hata çıktı (bu dosyalara dokunmadım).
- `tsx tests/run.ts`: mevcut **152 test geçti**. `tsx --test tests/garden-view.test.ts`: **17/17 geçti**. Testler sahte kural işlevi enjekte ettiği için taslakla da gerçek kurallarla da aynı sonucu verir.
- **Tarayıcıda deneme:** `vite` kurulu olmadığı için uygulamayı esbuild ile paketleyip başsız Chromium'da (Playwright) çalıştırdım. Hesap 02/03 teslimleri henüz olmadığından deneme için **geçici sahte kurallar** (yalnızca benim deneme kopyamda, teslime girmiyor) kullandım. Denenenler: 360×640, 320×568, 1280×800; sürükleyerek ekme/biçme, ileri-geri sürüklemede çift işlem olmaması, ambar genişletme, tarla açma, toplu düğmeler, büyüme/hazır geçişi (zaman atlatılarak), üretim başlat/topla, sipariş teslim, tezgâha koy → satıldı → altını al, kervan, Pazar↔Tarla geçişi, Esc, tekrar açma, çift açılmama. Sonuçlar: 320 ve 360 px'te yatay taşma yok; pencere içindeki tüm düğme/hücreler ≥ 44px; kapanan pencerenin eski kökünde 2,3 sn sonra hiçbir yazı değişmedi (zamanlayıcı kalmıyor); sayfa hatası yok.
- **Boş taslak kurallarla** (gerçek proje dosyaları): her düğmeye/hücreye dokunuldu, ext'siz eski kayıtla açıldı; çökme yok, "Henüz hazır değil." bildirimi görünüyor.

## Eksikler / dürüst notlar
- **Gerçek Hesap 02/03 kurallarıyla denenmedi** (henüz yoklar). Sahte kurallara göre çalışıyor; Hesap 10 birleştirince bu iki ekranı bir kez elle dene.
- `vite build` çalıştırılamadı (vite yok, ağ yok). CSS'i `src/screens/garden/ui.ts` içinden `import '../../styles/garden.css'` ile bağladım (esbuild'de paketlendi); `main.css` bana ait olmadığı için oraya `@import` eklemedim.
- Gerçek parmakla (dokunmatik cihaz) denenmedi; fare ile üretilen pointer olayları ve `isMobile` görünüm penceresi kullanıldı. Izgarada `touch-action: none` var; dikey kaydırma ızgaranın dışındaki alanlardan yapılır.
- Tasarım rehberi kontrol listesi: tek ışık yönü (sol-üst, gölge sağ-alta), toprak karosunda lekeler, koyu panel/bronz kenar/krem yazı, sayılar ≥ 14px, dokunma ≥ 44px yapıldı. **Önce/sonra ekran görüntüsü:** "önce" yok (bu ekranlar boş taslaktı); yalnızca "sonra" görüntüleri alındı. Bitkiler şu an Hesap 07'nin taslak `drawCrop`'u olduğu için düz çubuk görünür.
- Ambar/tarla yükseltme düğmelerinde **fiyat gösterilemiyor** (sözleşmede maliyet yok); düğme kuralı çağırır, yetmezse `reason` gösterilir.
- Tezgâhta "ürünü geri al" yok (imzada yok).

## İstekler (başkalarının dosyaları için)
- **Hesap 02 (shared/garden):** `upgradeSilo` ve `unlockField` maliyetini ekranda göstermek için `siloUpgradeCost(level)` ve `fieldUnlockCost(fieldCount)` gibi dışa açık işlevler. Ayrıca "hazır" ölçütümün `growthStage === 2` olduğunu doğrula.
- **Hesap 03 (shared/trade):** `StallSlot.soldAt` anlamını netleştir. Ekran iki yorumu da destekler: `soldAt > 0 && soldAt <= now` ⇒ satıldı; gelecekteyse kalan süre; `0` ⇒ satışta. Ayrıca bir fabrikada aynı anda kaç iş olabileceği ve `collectStall` altın miktarı (ekran farkı kayıttan okur, hesaplamaz).
- **Hesap 07 (art/garden):** `drawCrop` 128×128 tuvalde `cx=64, cy=107 (taban), size≈100` ile çağrılıyor. `itemIconUrl` boş dönerse emoji yedeği çıkıyor; gerçek ikonlar gelince otomatik değişir.
- **Hesap 08 (üs):** `shell.open('garden')` ve `shell.open('market')` kayıtlıdır. Kayıtlı ad olmadan çağrılırsa kabuk "yakında" bildirimi verir.
- **Hesap 10:** `tests/run.ts` içine `import './garden-view.test';` eklenmeli. İsteğe bağlı: `src/styles/main.css` içine `@import './garden.css';` (zorunlu değil; CSS zaten ui.ts'ten yükleniyor).
