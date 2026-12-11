# Ortak kurallar (tüm ajanlar önce bunu okur)

Proje: **Arena** — dikey (portrait) mobil tarayıcı oyunu, Vite + TypeScript (strict), düz DOM/CSS + Canvas 2D (Three.js YOK).
Dil: arayüz metinleri **Türkçe**. Kod yorumları Türkçe olabilir. Oyun tasarımı: `docs/GDD.md` (ilgili bölümleri oku). Tüm sayılar `shared/balance/game_balance.json` içindedir (koda sabit sayı gömme; `shared/rules/*` yardımcılarını kullan).

## Dizin
- `shared/` ortak saf kurallar + tipler + kayıt (DOKUNMA; eksik gördüğün kural için raporda söyle). `shared/rules/index.ts` hepsini dışa açar (kartlar, ordu, çiftlik, sandık, günlük, görev, başarı, XP).
- `src/app/store.ts`: `getSave()`, `update(fn)`, `subscribe(fn)`, `now()`, `rng`, `on/emit`. Kayıt DEĞİŞİKLİĞİ yalnızca `update(s => …)` ile (otomatik kaydedilir, arayüz bildirilir).
- `src/app/shell.ts`: `shell.goto(tab)`, `shell.toast`, `shell.modal/sheet/confirm/reward/fullscreen`, `shell.register(tab, mount)`, `shell.registerOpener(name, fn)` + `shell.open(name, arg)`. `src/app/audio.ts`: `sfx(name)`, `haptic()`. `src/app/ticker.ts`: `onTick(fn)` (1 Hz).
- `src/ui/`: `dom.ts` (`h()`, `clear`, `loop`, `fitCanvas`), `widgets.ts` (`icon, btn, chip, bar, panel, segmented, countdown, botTag, demoTag, costRow`), `card.ts` (`cardEl`), `format.ts` (Türkçe sayı/süre). Stiller: `src/styles/{tokens,base,ui,cards}.css` (kit — DEĞİŞTİRME; ihtiyaç varsa kendi alan CSS'ine yaz).
- `src/art/index.ts`: sanat için TEK giriş (`icon`, `getCardArtUrl`, `avatarUrl`, `getChestUrl`, `getEmblemUrl`, `drawAnimalSprite`, `drawSpellFx`…). `src/art/palette.ts`, `src/iso/{camera,draw}.ts`: izometrik çizim ilkelleri.
- `src/sim/types.ts`: savaş simülasyonu sözleşmesi.
- Ekranlar: `src/screens/<alan>/…` her alanın kendi klasörü. Kabuk sekme ekranı: `shell.register('farm', root => unmount)` (kendi `register()` fonksiyonun zaten `src/app/screens.ts` tarafından çağrılır).

## Sahiplik (ÇOK ÖNEMLİ)
Birçok ajan AYNI ANDA aynı klasörde çalışır. **Yalnızca kendi dosyalarını yaz/düzenle.** Başkasının dosyasını (özellikle `shared/`, `src/app/*`, `src/ui/*`, `src/iso/*`, `src/styles/{tokens,base,ui,cards,main}.css`, `src/art/index.ts`) değiştirme. Gerekirse raporda iste. Her alanın kendi CSS dosyası var (farm.css, battle.css, social.css, arena.css) — yalnızca kendi dosyana yaz; ekran CSS sınıflarına alan öneki ver (ör. `.fm-…`).

## Başka modüllerin pencerelerini açma (isim → sahip)
`shell.open('card', {id})`, `'army'`, `'deck'`, `'upgrade'` (cards ajanı) · `'chests'`, `'chestOpen', {index}`, `'daily'`, `'quests'`, `'achievements'`, `'result', {result, rewards}`, `'raidList'`, `'raidPrep', {opponent}`, `'shop'` (battle ajanı) · `'buildMenu'`, `'building', {id}` (farm ajanı) · `'settings'`, `'profileEdit'`, `'tutorial'` (social ajanı) · `'startArena', {botId?}`, `'startRaid', {opponent}`, `'startDefense'` (görünüm ajanı). Sahibi olmadığın bir pencereyi doğrudan import etme; sadece `shell.open` kullan. Kendi sahip olduklarını `register()` içinde `shell.registerOpener` ile kaydet.

## Stil
Çizgi film, KALIN koyu mürekkep dış çizgi (`INK='#34222B'`), 2 tonlu gölge, ışık sol-üstten, ahşap/krem arayüz, yuvarlak köşeler. Başlıklarda `.txt-outline` sınıfı. Dokunma hedefi ≥ 44px. Genişlik 320px'e kadar taşma YOK. `safe-area` hesaba kat. Yeni DOM API'leri (ctx.roundRect, structuredClone vb.) yerine `roundRectPath` (src/iso/draw.ts) kullan. Kullanıcı girdisi `textContent` ile (innerHTML sadece kod içindeki SVG için).
Kurallar: bir savaşta en çok 10 hayvan (ölünce geri dolmaz, çağırma da dahil, büyüler dahil değil); arena destesi 8 kart; BOT'lar her yerde `botTag()` ile açıkça etiketli; sahte oyuncu/sahte sohbet YOK (klan ekranı = "ÖRNEK" etiketli görsel prototip).

## Doğrulama (ZORUNLU, bitirmeden)
1. `cd /home/claude/Arena && tsc --noEmit -p tsconfig.json` — KENDİ dosyalarında hata kalmasın (başkalarının hatalarını görmezden gel; çok görünürse raporla).
2. Paketleme: `node /home/claude/devtools/build.mjs src/main.ts /home/claude/devbuild/<kendi-adın> --app` (yalnızca kendi klasörüne). Gerçek ekran görüntüsü: `cd /home/claude/devtools && node shot.mjs "file:///home/claude/devbuild/<kendi-adın>/index.html?debug=1" out.png 360 640 2 1500` (genişlik yükseklik dpr beklemeMs). Görüntüyü `Read` ile AÇIP gerçekten BAK; hatalı/çirkinse düzelt, tekrar bak. Ayrıca 320×568 ve 390×844'te kontrol et. Konsol hatası olmamalı (Google Fonts 403 hatası beklenir, yok say). Etkileşim için Playwright: `/home/claude/devtools/pw.mjs` (`open(url,{w,h,dpr})` → `{page, errors, done}`). Hata ayıklama: sayfada `window.__cc` (`?debug=1`): `save()`, `update(fn)`, `skip(ms)`, `reset()`.
3. Ağ YOK (npm/pip kurulumu yapılamaz); yalnızca kurulu araçlar: esbuild, tsc, tsx, Playwright/Chromium.
4. Dosya yollarını bozma; `src/art/index.ts`'in beklediği dışa açık imzaları koru.

## Rapor
Bitince KISA rapor ver (en çok ~25 satır): yazdığın dosyalar, dışa açık API'ler/pencere adları, doğrulama sonucu, bilinen eksikler. Yalan yok: yapmadığını yaptım deme.
