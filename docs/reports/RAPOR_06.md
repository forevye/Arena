# RAPOR 06 — Dünya haritası ekranı

## Dosya listesi (hepsi "SENİN DOSYALARIN" altında)
- `src/screens/world/index.ts` — ekran: `register()` → `shell.register('world', …)`, kaydırma/yakınlaştırma, parsel kartı, SALDIR akışı, temizlik
- `src/screens/world/layout.ts` — saf mantık (DOM yok): yerleşim, kamera görünümü, görünürlük, dokunma eşleme, jest, `createDisposer`
- `src/screens/world/draw.ts` — tuval çizimi (yol, lekeli zemin, yapılar, levha, kalkan, sis)
- `src/styles/world.css` — `wd-` ön ekli stiller
- `tests/world-view.test.ts` — 16 test
- (rapor ekleri: `RAPOR_06_phone.png`, `RAPOR_06_narrow.png` — proje dosyası değil)

## Ne yaptım
- 45° izometrik kamera; parseller 4'lü (2×2) karelerde, kareler arasında yol (yol zemini görünen karelerin birleşimi).
- Sürükle (fare + dokunmatik), iki parmakla yakınlaştırma, fare tekerleği, +/−/"parselime git" düğmeleri (44px), klavye okları/+/−.
- Yalnız ekrana değen parseller çizilir (`visiblePlots`); zemin lekeleri tohumdan (`hash(plot.id)`) ve önbellekli.
- Parsele dokununca alt kart: isim, BOT etiketi, seviye, kupa, İNCELE, SALDIR. Üstte koruma geri sayımı (`protectionLeftMs`). Yeniden inşa eden bot parselinde geri sayım gösterilir.
- SALDIR sırası aynen: `canAttack` → `raidProblem(save)` → `update(s => recordAttack(s, id, now))` → `shell.open('startRaid', {opponent: plot.farm})`. `canAttack` reddederse düğme gri olur ve neden kartta yazar.
- `worldPlots` boşken "Harita hazırlanıyor…" gösterilir; veri gelince (her 4 sn ve kayıt değişince yeniden okunur) kendiliğinden açılır.
- Tasarım rehberi: koyu çamur zemin, yapılar açık; sol-üst ışık, 3 tonlu yüzler; oyuncu altın / bot kırmızı çerçeve, boş parsel soluk çizgili, korumalı kendi parselinde mavi kalkan, kenarlarda sis (alfa 0.5), `reducedMotion` açıkken titreme ve geçiş yok.
- Geçici `shell.goto('world')` eklemedim (silinecek bir şey yok).

## Dinleyici temizliği
Tüm dinleyiciler, ResizeObserver, rAF döngüsü, ticker ve store aboneliği `createDisposer()` ile toplanır; unmount hepsini kaldırır.

## Ne test ettim / ettiremedim
- `tsc --noEmit -p tsconfig.json` ve `-p tests/tsconfig.json`: hatasız.
- `tsx tests/run.ts`: 152/152 geçti. `tsx --test tests/world-view.test.ts`: 16/16 geçti (yerleşim, kamera, yakınlaştırma sabit noktası, kıstırma, jest, görünürlük, çizim sırası, dokunma, zemin tohumu, durum, temizlik — Node `EventTarget` ile dinleyicilerin gerçekten kalktığı sınandı).
- `vite build`: geçici olarak `main.css`'e `world.css` import'u ekleyip derledim, geçti; import'u geri aldım.
- **Gerçek tarayıcıda çalıştırmadım.** Sürükleme/pinch/tekerlek, kart düzeni ve 320px taşmasını gözle görmedim; yalnızca kod ve CSS olarak yazıldı. DOM ekranı (`index.ts`) için otomatik test yok.
- **Ekran görüntüsü:** yalnızca tuval çizimi, Node'da `@napi-rs/canvas` ile, uydurma 6×6 parselle (gerçek `shared/world` boş). Kart/üst çubuk görünmüyor. "Önce" görüntüsü yok (ekran boştu).
- Bot isimleri/seviyeleri örnek veridir.

## İstekler (başkasının dosyası, ben değiştirmedim)
1. **Hesap 10:** `src/styles/main.css` içine `@import './world.css';` ekle; sekme çubuğuna `world` sekmesini ekle (`TabId` zaten içeriyor, `TABS` listesinde yok; `tabbar` 5 sütun).
2. **Hesap 05:** `worldPlots` kendi parselini `kind:'me'` ve bot parsellerini `farm` ile dönmeli; `plot.id` kararlı olmalı (zemin deseni ona bağlı); `name` boş olmamalı. Plot'larda negatif `gx/gy` desteklenir.
3. **Hesap 05 / battle-launch:** `recordAttack` savaş açılmadan ÖNCE yazılıyor (istenen sıra). `startRaid` meşgulse ya da savaş motoru taklitse (`ready()` false) saldırı kayda geçer ama savaş başlamaz. Çözüm önerisi: `startRaid` başarıyla açılınca kayıt yapmak ya da `ready()` sonucu dönmek.
4. Koruma sırasında günlük saldırı sayacı (3) ekranda gösterilmiyor; `attacksToday` `dayKey` ile sıfırlanma mantığı Hesap 05'te olduğu için kopyalamadım. İstenirse `shared/world`'den bir `attacksLeft(save, now)` verilebilir.
