# PATCH_NOTES_TR — 2. Geliştirici (Ekonomi, Bina Geliştirme, Ordu ve Savaş Döngüsü)

Dal: `task/02-core-gameplay` · Taban: `b8a1bd7` (verilen Arena-main_1.zip) · Commitler: `6c41845`, `1f75bc5`, `4ab249a`

> **DURUM: KISMİ TESLİM.** A, C ve D bölümleri tamamlandı; E/F'nin sunucu-tarafı doğrulama kısmı, arayüz (UI) ve tam ekonomi simülasyonu **yapılmadı** (aşağıda "Bilinen eksikler"). Hiçbir şey yapılmış gibi gösterilmemiştir.

## Önemli uyarılar (dürüst durum)
1. **PR açılamadı.** Çalışma ortamında GitHub deposuna bağlantı yok; ağ kapalı. Teslim: yerel dal + commit hash'leri + yama dosyası (`arena-dev2.patch`, `git apply` ile uygulanır).
2. **1. Geliştiricinin PR'ı zip'te yoktu** (PATCH_NOTES yok, UI dosyaları eski hâlinde). Değişiklikler dar/eklemeli tutuldu; Dev1'in görsel altyapısı **kullanılmadı**. Çakışma riski olan dosyalar: `src/screens/farm/index.ts` (yalnız `BUILDABLE` satırı), `src/art/*` (yeni yapı çizimleri/ikonlar), `src/screens/farm/hisar-text.ts`.
3. **`npm run build` (vite) çalıştırılamadı**: paket kurulumu (ağ) kapalı, `node_modules` yok. Yerine `esbuild --bundle src/main.ts` ile paketleme denendi: **başarılı, uyarısız** (bu bir vite build'i DEĞİLDİR). `npm run verify` da aynı nedenle birebir çalıştırılamadı; bileşenleri tek tek çalıştırıldı (`verify.log`).
4. **Tip denetimi:** `tsc -p tsconfig.json` temiz. `tests/tsconfig.json` ile **2 hata var ve ikisi de baştan beri var** (benim değişikliğimden değil): `tests/farmview.test.ts(148)`, `tests/rules.test.ts(222)` — `@types/node` sürüm uyuşmazlığı.
5. Testler: **394/394 geçiyor** (başlangıçta 335).
6. Ekran görüntüsü / UI kanıtı yok (UI yapılmadı).

## Yapılanlar
### A. Ekonomi
- `shared/rules/clock.ts` + `src/app/clock.ts` + `clock-sync.ts`: güvenilir oyun saati. Saat geri alınırsa zaman geri gitmez; oturum içinde yalnız monoton zaman ilerler (saati ileri almak üretim kazandırmaz); yeni oturumda boşluk **72 saat**e kadar sayılır; sunucu saati (`GET /api/time`) taze ise otorite (ileri sapma dondurulur).
- Öz (essence) deposu üst sınırı (`essenceCap`, taban 800 + Lab seviyesi); depo doluyken toplama kısmi olur, uyarı verir.
- `shared/rules/economy.ts`: kaynak özeti, Lanetli Kale (ana salon) kilit tablosu, seviye etki/fark metinleri (`upgradePreview`) — UI bunları gösterebilir (UI bağlanmadı).
- Ayarlar tek yerde: `shared/balance/game_balance.json` (`economy`, `training`).

### B/C. Ordu eğitimi
- `shared/rules/training.ts`: Birlik Kışlası'na bağlı eğitim kuyruğu (slot 4/6/8, hız %0/15/30), kapasite (hazır+kuyruk ≤ 10, taşma engelli), iptal/iade (sıradaki %100, eğitimdeki %75), çevrimdışı ilerleme, mücevherle hızlandırma, kayıpların (`applyCasualties`) bir kez uygulanması, NaN/negatif güvenli.
- Baskın yalnız **eğitilmiş** (`army.ready`) birlikle yapılır; plan (`reserve`) serbest düzenleme akışı bozulmadı. Eski kayıtlar: `ready/queue` yoksa plan eğitilmiş sayılır (otomatik göç, kayıp yok).
- Eğitilmemiş ordu ile saldırı denemesi anlamlı hata verir.

### D. Savunma
- Mevcut Gözetleme Kulesi = **tek hedef**. Yeni: **Gölge Okçu Kulesi** (uzun menzil, en az canlıyı seçer), **Kor Havanı** (alan hasarı, kalabalığı seçer, ölü bölge), **Rün Sunağı** (destek: yaralar + yavaşlatır + savunma birliğini iyileştirir). Hepsi veri güdümlü, deterministik (eşitlikte küçük id).
- `src/sim/raid.ts` sabit kodlu kule mantığı yerine genel `fireDefense`. **Regresyon:** yalnız kule içeren 60 baskın eski ve yeni simde olay olay **özdeş**.
- Savaş sonucuna `losses` (ölen birlikler) ve `defenses` (yapı başına atış/hasar/öldürme/yavaşlatma/iyileştirme) eklendi — savaş raporu verisi hazır (ekranda gösterilmedi).
- Bot hisarlarına yeni savunmalar en sona, yüksek güçte eklenir (önceki yerleşimler değişmez).
- Duvarlar zaten gerçek engel; "duvar yürüyüşü geciktirir" testi eklendi. **Tuzak/onarım yok** (kapsam dışı bırakıldı).
- Yeni yapılar inşa menüsünde (`BUILDABLE`) ve Kale seviyesine kilitli: okçu [0,1,2,3], havan [0,0,1,2], sunak [0,0,1,1].

## Ekonomi denge tablosu (veriden)
| Altın Madeni sv. | Maliyet | Süre | Üretim | Kapasite | Geri ödeme |
|---|---|---|---|---|---|
| 1 | 120 | 10 sn | 120/saat | 300 | 1.0 saat |
| 2 | 350 | 45 sn | 220/saat | 550 | 1.6 saat |
| 3 | 900 | 120 sn | 360/saat | 900 | 2.5 saat |
| 4 | 2200 | 240 sn | 540/saat | 1400 | 4.1 saat |
| 5 | 5000 | 480 sn | 800/saat | 2000 | 6.2 saat |

Kale sınırları (altın madeni adedi): [1,2,2,3]; Hazine [1,1,2,2] (2000/4000/8000/16000); Lab [0,1,1,1] (12/24/40 öz/saat, depo 60/120/200). Madeni her seviyede ≈2.5 saatte dolar (çevrimdışı 72 saat üst sınırı ile uyumlu). Eğitim örnekleri: veilarcher 20 altın/12 sn, dreadguard 30/18, oathknight 50/30, obsidiangolem 144/87.
**Gözlem:** Altın Madeni seviye sınırı Kale seviyesine bağlı değil (1. Kale'de sv.5 mümkün) — dengeyi hızlandırıyor; karar sahibine bırakıldı, değiştirilmedi. Tam erken/orta/geç oyun **simülasyonu yapılmadı**.

Eğitim/ödül/üretim değerleri tek yerde: `game_balance.json`.

## Örnek senaryolar (testlerde, `tests/defense.test.ts`)
- **Örnek saldırı:** güç-4 bot hisarı (4 savunma sınıfı da var) + 10 birlik; ganimet = yıkımla orantılı, savunmalar ateş eder, `losses` = `stats.animalsLost`.
- **Örnek savunma:** oyuncunun kalesi (okçu+havan+sunak) bota karşı `defense` modunda; ödül 0, ordu eksilmez, gerçek yapılar değişmez.

## Teknik not: sunucu doğrulaması ve kayıt uyumluluğu
- Eski kayıtlar açılır: `SaveData.v=2`, `CONTENT_REV=5` **değiştirilmedi**; yeni alanlar (`army.ready/queue`, `result.losses/defenses`) isteğe bağlı; `normalizeSave` + `reconcileArmy` eksikleri doldurur. `/api/save` değişmedi.
- Sunucu yalnız `GET /api/time` kazandı (kimlik/DB gerektirmez).
- **YAPILMADI:** savaş sonucunun sunucu/otorite tarafından yeniden doğrulanması, tek kullanımlık savaş bileti, aynı savaş kimliği için idempotent ödül, terk edilen savaş cezası, `POST /api/battle/settle`. Mevcut durumda ödül hesabı **istemcide** (`createSettlement` aynı oturumda ikinci ödülü engeller ama yeniden yükleme/sahte sonuç korunmaz). Not: 180 sn'lik savaş simülasyonu Node'da ≈100–250 ms CPU; Cloudflare Workers Free (10 ms) sınırını aşar, tam yeniden simülasyon için Paid plan veya katmanlı doğrulama gerekir.
- Saat koruması sınırı: tamamen çevrimdışı oyunda zincirleme yeniden başlatmalar tamamen engellenemez (tek sıçrama 72 saatle sınırlı).

## Nasıl test edilir
```
git apply arena-dev2.patch      # taban: b8a1bd7
npx tsx tests/run.ts            # 394 test
npx tsc --noEmit -p tsconfig.json
```
Elle: Kale'yi 2. seviyeye çıkar → inşa menüsünde Okçu Kulesi açılır; Savaş Kampı'ndan eğitim eksik birlik varsa saldırı hazır değil uyarısı verir (eğitim paneli UI'ı yok; kural katmanı testlidir).

## Bilinen eksikler
- Arayüz yok: eğitim paneli, savaş öncesi ordu gösterimi, yapı bilgi/menzil halkası (yeni yapılar için), savaş raporu ekranı. Veri/kural katmanı hazır.
- Otorite doğrulaması (yukarı bakın), tuzaklar, onarım, ekonomi simülasyonu, ekran görüntüleri.
- `npm run build/verify` birebir çalıştırılamadı.
- `src/screens/battle/raid.ts` ön izlemede yalnız "kule" sayısını gösterir; yeni savunmalar sayılmaz.

## Değişen / yeni dosyalar (b8a1bd7'ye göre)
- `server/api-types.ts` (M)
- `server/index.ts` (M)
- `shared/balance/game_balance.json` (M)
- `shared/rules/clock.ts` (A)
- `shared/rules/data.ts` (M)
- `shared/rules/economy.ts` (A)
- `shared/rules/farm.ts` (M)
- `shared/rules/index.ts` (M)
- `shared/rules/training.ts` (A)
- `shared/save.ts` (M)
- `shared/types.ts` (M)
- `src/app/clock-sync.ts` (A)
- `src/app/clock.ts` (A)
- `src/app/store.ts` (M)
- `src/art/icon-names.ts` (M)
- `src/art/icons.ts` (M)
- `src/art/world.ts` (M)
- `src/art/world/heights.ts` (M)
- `src/art/world/states.ts` (M)
- `src/art/world/structures-arms.ts` (A)
- `src/art/world/theme.ts` (M)
- `src/battle/setup.ts` (M)
- `src/main.ts` (M)
- `src/net/client.ts` (M)
- `src/screens/farm/hisar-text.ts` (M)
- `src/screens/farm/index.ts` (M)
- `src/sim/bots.ts` (M)
- `src/sim/raid.ts` (M)
- `tests/clock.test.ts` (A)
- `tests/defense.test.ts` (A)
- `tests/economy-rules.test.ts` (A)
- `tests/run.ts` (M)
- `tests/training.test.ts` (A)
