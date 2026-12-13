# CLAUDE 03 — Savaş Arenası Görselleri (v2)

## Değiştirilen dosyalar
- `src/art/arena.ts` (başka dosyaya dokunulmadı)

## Tamamlananlar
- Koyu taş zemin (kabartmalı karolar, lekeler, kenar karartması), takım yarıları, iki şerit, rün halkaları.
- Derinlikli, hareketli yarık ve kıyılara vuran ışık; gölgeli iki köprü; mangallar; sancaklar; gotik dekor. Hayvan yok.
- Yan kule: balista, payandalar, taş sıraları. Kale: gül pencere, sivri tepe, top, kapı.
- Hasar (<%66, <%33), vuruş parlaması, geri tepme, harabe, uyuyan kale.
- 5 tema (`ThemeId` aynı): meadow = Kadim Mezarlık, wheat = Kül Çorağı, forest = Cadı Bataklığı, snow = Buz Mezarı, kingdom = Kan Tahtı.
- Koordinatlar ve mevcut imzalar aynı. Ek dışa aktarım: `fitArenaCamera`. `Math.random` yok.

## Kullanılan API'ler
`iso/draw`, `art/palette` (INK, mix, alpha), `ARENA`, `mulberry32`, `hashStr`.

## Testler
- `tsc --noEmit -p tsconfig.json`: geçti.
- `tsx tests/run.ts`: 56/56 geçti (arena çizimine özel test yok).
- Headless Chromium: 5 tema, 360×640 ve 320×568; JS hatası yok.
- Hız: arka plan + 6 kule, dpr 2, ortalama ~10 ms/kare (yazılım tabanlı ortam; telefon ölçümü değildir).
- Çalışmayan/çalıştırılmayan: `tsc -p tests/tsconfig.json` (`@types/node` kurulu değil), `vite build`, gerçek cihaz testi.

## Entegrasyon notları (Claude 11)
**Arena henüz oyunda görünmez:** hiçbir ekran bu kodu çağırmıyor.

```ts
import { ArenaBackdrop, drawArenaTower, fitArenaCamera } from '../../art/arena';
import { makeArenaCamera } from '../../iso/camera';

const cam = makeArenaCamera();
fitArenaCamera(cam, w, h, ustHudPx, altHudPx);
const bg = new ArenaBackdrop(theme, cam, w, h, dpr);
// her kare: önce zemin, sonra kuleler ve birlikler (küçük y önce)
bg.draw(ctx, tSaniye);
drawArenaTower(ctx, cam, 'side', 1, 3, 5.5, { hp01, t: tSaniye, theme, atk, hit });
// boyut değişince dispose() edip yeniden kurun
bg.dispose();
```

- Takım 0 = oyuncu (alt, mavi), 1 = rakip (üst, kırmızı).
- Konumlar: yan kuleler x=3/9, y=5.5 ve 16.5; kaleler x=6, y=2 ve 20.
- `theme` her kuleye verilmeli (yoksa `meadow`).
- Kale yalnızca `awake === false` iken uyur.
- Can barı yüksekliği: yan z≈3.6, kale z≈5. Mermi çıkışı: balista z≈2.6, top z≈2.05.
- Dokunma noktasını dünyaya çevirmek için `cam.unproject(sx, sy)`.
- Mangallar (x=0.4 / 11.6) yalnızca dekordur, çarpışması yoktur.

## Diğer bağımlılıklar
- Arayüzdeki eski bölge/tema adlarının değiştirilmesi bu görevin dışında.
- Birlik simülasyonu (Claude 10) bu görsel dosya için gerekli değil.

## Birleştirme
ZIP'teki `src/art/arena.ts` dosyasını projedeki aynı yolun üzerine kopyalayın; ardından `npm install && npm run verify` çalıştırın.
