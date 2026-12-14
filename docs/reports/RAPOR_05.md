# RAPOR 05 — Dünya haritası ve bot kuralları

## Dosya listesi (hepsi "SENİN DOSYALARIN" içinde)
- `shared/world/index.ts` (taslak dolduruldu; dört dışa açık fonksiyonun imzası aynı)
- `shared/world/map.ts` (yeni: sabit harita düzeni, önbellek)
- `shared/balance/world.json` (yeni: ızgara, halka başına bot sayısı, 10 botun verisi)
- `tests/world.test.ts` (yeni, 16 test)
- `RAPOR_05.md`

## Ne yaptım
- **Harita**: `worldPlots(s, now)` tohuma göre sabit 10×10 parsel (gx, gy = -4..5) üretir. Oyuncu `(0,0)`. Mahalle = `(floor(gx/2), floor(gy/2))` → 5×5 mahalle, 25'inin her biri tam 2×2. Oyuncunun mahallesi ortadadır; halka = merkez mahalleden Chebyshev uzaklığı (0, 1, 2). Tohum `ext.world.seed`; `ext` yoksa `createdAt` (yani `ensureExt` varsayılanıyla aynı). Okuma kaydı DEĞİŞTİRMEZ.
- **Botlar**: 10 bot, 10 ayrı isim, güç 1–5, kupa 30–1800 (±15 tohumlu sapma). Halkalara 2 / 4 / 4 dağıtılır: dışa doğru güç ve kupa azalmaz (testle doğrulandı). Halka içindeki yerleri ve sırası tohumla değişir. Diğer parseller `empty` ("Boş Parsel").
- **`farm: BotFarmSave`**: `botId` mevcut 5 profilden (`acemi`, `savunmaci`, `hucumcu`, `dengeli`, `usta`; normalizeSave bilinmeyen botId'yi `acemi`ye çevirdiği için yeni botId eklemedim), `avatar` kanonik 10 birlikten, `power` 1–5, `id` = parsel id'si (`w-4_3` biçimi, ≤ 24). Her bot için `src/sim/bots.ts`'teki `botFarm()` hatasız hisar üretiyor (testte çağrılıyor). Kupa, botun profilinin `minRegion` kupa alt sınırının üstünde.
- **Koruma**: `protectionLeftMs` = `createdAt + 3 gün − now` (0..3 gün arası sıkıştırılır). Korumadayken SALDIRILABİLİR ama günde en fazla `PROTECTED_DAILY_ATTACKS` (3); koruma bitince sınır yok. Ek fonksiyon: `attacksLeftToday(s, now)` → kalan hak, korumasızsa `null` (arayüz için).
- **`canAttack`**: sırayla bilinmeyen parsel, kendi parseli, boş parsel, bot yeniden kuruluyor, günlük sınır → `{ok:false, reason:'Türkçe …'}`. Kaydı hiç değiştirmez.
- **`recordAttack`**: günlük sayaç (gün değiştiyse 1'den başlar) ve `lastAttackAt[plotId] = now`. Bot olmayan / bilinmeyen parselde hiçbir şey yapmaz. Sayaç sınırını burada tekrar denetlemez (arayüz `canAttack`'i önce çağırır).
- **Yeniden kurulma**: sözleşmede `rebuildUntil` için ayrı saklama alanı yok; `worldPlots` onu `lastAttackAt + BOT_REBUILD_MS > now` ise türetir. Süre dolunca alan kalkar, `canAttack` tekrar izin verir (bitiş anı dahil).
- Kural dosyalarında `Date.now()` / `Math.random()` yok (testle taranıyor). Gün anahtarı için mevcut `dayKey(now)` kullanıldı.

## Ne test ettim (çalıştırıldı)
- `tsc --noEmit -p tsconfig.json`: hatasız.
- `tsx tests/run.ts`: **152/152 geçti** (değişmedi).
- `tsx --test tests/world.test.ts`: **16/16 geçti**; TZ = UTC, Europe/Istanbul, America/Los_Angeles, Pacific/Auckland için ayrı ayrı da geçti.
- Kapsam: aynı tohum = aynı harita, farklı tohum farklı, yapı (100 parsel, tam 2×2 mahalleler, merkez, 10 bot, benzersiz isim/zorluk/id), halka zorluk sırası, `botFarm` uyumu, okumanın kaydı değiştirmemesi, önbellek sızıntısı yok, koruma süresi ve sıkıştırma, günde 3 sınırı, gün değişince sıfırlanma, koruma bitince sınırsız, yeniden kurulma (+ bitiş anı), geçersiz çağrıların kaydı değiştirmemesi.

## Eksikler / doğrulayamadıklarım
- **`tsc --noEmit -p tests/tsconfig.json` BU ORTAMDA ÇALIŞTIRILAMADI**: `@types/node` kurulu değil ve ağ kapalı (`Cannot find type definition file for 'node'`). Yerine yalnızca kendi test dosyamı, geçici bir `node:*` tip taslağıyla ayrı bir tsconfig üzerinden denetledim: hatasız. Hesap 10 gerçek komutu `npm install` sonrası çalıştırmalı.
- Gerçek tarayıcıda/Worker'da denemedim (görsel işim yok, ekranı Hesap 06 yapıyor).
- `tests/run.ts`'e ekleme yapmadım (kural gereği Hesap 10 ekler): `import './world.test';`

## İstekler (başkasının dosyası; ben dokunmadım)
1. **Hesap 01 (`shared/save.ts`)**: `newSave` `ext: defaultExt(seed)` üretmeli. Şu an temel sürümde `ext` yok; o zamana kadar harita tohumu `createdAt`'tir. Gerçekten farklı tohum istenirse `ext.world.seed` korunmalı (normalizeSave `ext`i atmamalı). `lastAttackAt` sınırı: en fazla 100 anahtar kullanıyorum (200 sınırı yeterli).
2. **Hesap 06 (harita ekranı)**: Koordinatlar −4..5; mahalle = `floor(g/2)`; `plot.id`, `farm.id`'ye eşit (`save.raid.cooldowns` bu anahtarla çalışır). Ek yardımcılar `shared/world`'den: `attacksLeftToday`, `ringOf`, `blockOf`, `plotId`, `WORLD_MIN/MAX`, `BLOCK_SIZE`. `worldPlots` her çağrıda yeni nesne döner; yine de `farm`'ı `startRaid`'e vermeden önce değiştirmemeli.
3. **Hesap 10**: `tests/run.ts`'e `import './world.test';`. Yayından önce not: `dayKey` yerel takvim gününü kullanır, yani günlük sayaç oyuncunun yerel gece yarısında sıfırlanır (sunucu doğrulaması gelirse UTC/yerel farkı düşünülmeli).
4. **Sözleşme notu** (değiştirmedim): `WorldPlot.rebuildUntil` kayıtta tutulmuyor, `lastAttackAt`'ten türetiliyor; `BOT_REBUILD_MS` sonradan değişirse eski saldırılar yeni süreyle hesaplanır.
