# RAPOR 08 — Yaşayan arazi ve üs ekranı

## Dosyalar
Değişen:
- `src/app/pure/farmview.ts` — yeni (mevcut dışa açık fonksiyonlara dokunulmadı): `buildWalkGrid`, `cellBlocked`, `findPath` (köşeden kesmeyen 8 yönlü A*), `reachableCells`, `nearestFreeCell`, `standCellsAround`, `walkSignature`, `resolveTap`.
- `src/screens/farm/index.ts` — canlı arazi bağlantısı, Tarla/Pazar düğmeleri, menzil halkası, yüzen yazı düzeltmesi.

Yeni:
- `src/art/life/tuning.ts` — tüm sayılar ve Türkçe sözler (kalite tablosu dahil).
- `src/art/life/sim.ts` — DOM'suz, tohumlu benzetim (birlik, işçi, karga, ateş böceği, kıvılcım). Kayda yazmaz.
- `src/art/life/draw.ts` — çizim (birlik `drawAnimalSprite` ile; işçi, karga, ateş böceği, kıvılcım, menzil halkası elle çizildi).
- `src/art/life/icons.ts` — Tarla ve Pazar ikonları (ortak ikon tablosuna dokunmamak için ayrı).
- `tests/life.test.ts` — 25 test.

## Ne yapıldı
- **Birlikler:** `army.reserve` kimliğe göre kararlı sırayla açılır, en çok 10. Bekler, yürür, saldırı provası yapar (2–3 savuruş, `attack` animasyonu). Kamp > kışla > hisar çevresinde dolaşır. Rezerv değişince mevcutlar sıfırlanmaz.
- **Yol bulma:** Bina, duvar ve inşaat alanları yürünemez kare sayılır. Birliklerin hepsi A* ile yürür. Yapı üstlerine kurulursa canlı en yakın boş kareye çıkar. Duvarla çevrili bölgede yalnızca erişebildiği karelere gider. Yürüyenler birbirinin içinden akar, durağan olan yolundan çekilir (kilitlenme olmasın).
- **Derinlik:** Canlılar yapılarla aynı boyama sırası eksenine konur (`creatureDepth`); uçan kargalar her şeyin üstünde.
- **İşçiler:** Toplam inşaatçı sayısı kadar işçi (`totalBuilders`). Her yükseltme/inşaata bir işçi, hisardan o yapının en yakın erişilebilir yan karesine yürür, yapıya dönüp çekiç vurur; vuruş anında 2–4 kıvılcım (300 ms). Bitince hisara döner. Ulaşılamayan inşaata işçi atanmaz.
- **Kargalar/ateş böcekleri:** Karga yere veya çatıya konar, gagalar, yaklaşan canlıdan ya da dokunuştan kaçar. Ateş böcekleri parlayarak süzülür.
- **Dokunma:** Canlıya dokununca zıplar/uçar ve kısa söz gösterir. Dokunuş yapıya da aynen geçer (`resolveTap` iki sonucu ayrı hesaplar): yapı seçimi, taşıma, duvar çizme canlılardan etkilenmez. Yerleştirme modunda canlı tepkisi kapalıdır.
- **reducedMotion:** Kimse yürümez/uçmaz, çekiç vurmaz, kıvılcım/ateş böceği/zıplama yok. İşçi, işi varsa iş yerinde sabit durur. Söz yine görünür.
- **Kalite:** düşük = 1 karga, ateş böceği yok, 2 kıvılcım; orta/otomatik = 2 karga, 6 ateş böceği, 3 kıvılcım; yüksek = 3 / 12 / 4. Çalışırken değişince anında uyar.
- **Tarla / Pazar:** Sol rafa iki düğme (52×56, `shell.open('garden')` ve `shell.open('market')`).
- **Kontrol edip düzelttiklerim:**
  - Menzil gösterme üs ekranında hiç yoktu: seçili ya da yerleştirilen kuleye menzil halkası (`levelDef('tower', sv).range`) eklendi.
  - Yüzen yazılar animasyon saatine bağlıydı; `reducedMotion`'da saat durunca hiç kaybolmuyordu. Ayrı gerçek-zaman saatine bağlandı, hareketsiz modda yükselmez.
  - Taşıma ve duvar çizme gerçek tarayıcıda denendi, bozuk bulunmadı: duvar sürüklemesi 4 kare/40 altınla eklendi, kışla taşındı.

## Test
- `tsc --noEmit -p tsconfig.json`: hatasız.
- `tsx tests/run.ts`: 152/152 geçti.
- `tsx --test tests/life.test.ts`: 25/25. `tsx --test tests/farmview.test.ts`: 16/16.
- Gerçek tarayıcı (Playwright Chromium, esbuild paketi; 390×780 ve 320×568): birlikler, işçinin çekiç vurması + kıvılcım, menzil halkası, canlı tepkisi, Tarla/Pazar düğmeleri, `reducedMotion` donması, düşük kalite sayıları ekranda/durumda doğrulandı. 320px'te yatay taşma yok, sol raf 360px'te biter, alt düğmeler 470px'te başlar.
- `?debug=1` kancasına (`__farm`) `life`, `save`, `tap`, `project` eklendi (yalnızca test için).

## Eksikler / dürüst notlar
- `tsc --noEmit -p tests/tsconfig.json` bu ortamda `@types/node` bulunmadığı için doğrudan çalışmıyor. `typeRoots` ile `/opt/npm-tools` altındaki tipler gösterilerek denendi: **`tests/farmview.test.ts(148)` ve `tests/rules.test.ts(222)`'de `string | undefined` hatası var, temel pakette de aynı hata mevcut** (benim değişikliğimden değil; iki dosya da benim değil). `tests/life.test.ts` hatasız.
- Ses efekti yok (dokunuşta mevcut `tap` sesi çalıyor).
- İşçi/karga çizimi tuvalde elle yapıldı; ayrı bir sanat kütüphanesi sprite'ı yok. Görünüm 2× ekranda bakıldı, telefonda gerçek cihazda bakılmadı.
- Hız ölçümü yazılım render'lı başsız tarayıcıda yapıldı (~34 kare/sn); gerçek cihaz performansı ölçülmedi.
- Troop sayısı zaten 10 ile sınırlı; sahnede en fazla 10 + işçi + 3 karga çizilir.

## İstekler
- `tests/farmview.test.ts` satır 148 ve `tests/rules.test.ts` satır 222: `string | undefined` tip hatası (muhtemelen `@types/node` sürümü). Sahipleri baksın.
- Hesap 10 (`run.ts`): `tests/life.test.ts` eklenebilir.
- `shell.open('garden')` / `shell.open('market')` çağrıları hazır; bu ekranların açıcıları (opener) ilgili hesaplarda kayıtlı olmalı. Kayıtlı değilken düğmelerin ne yaptığını ben görmedim.
