# CLAUDE 01 — KARAKTER VE BİRLİK GÖRSELLERİ · TESLİM RAPORU

Görev: `src/art/animals.ts` ve `src/art/animals/**` (sahiplik alanı). Başka hiçbir dosyaya dokunulmadı
(orijinal `Arena-main` ile `diff -rq` karşılaştırması: yalnızca `src/art/animals.ts` değişti, `src/art/animals/` yeni).

## 1. Değiştirilen / eklenen dosyalar

| Dosya | Durum | Ne işe yarar |
|---|---|---|
| `src/art/animals.ts` | **değişti** | Dış API (imzalar eskisiyle aynı) + kart/portre üretimi + ön hazırlama |
| `src/art/animals/kit.ts` | yeni | Ortak fırçalar: kalın kontur, 2 tonlu gölge + üst-sol vurgu, parlama, göz/ağız/kaş (ifade 0–3), kıvrımlı gövde (`tube`) |
| `src/art/animals/rig.ts` | yeni | Parça tabanlı iskelet motoru: matris çözümü, LOD'lu parça önbelleği (bake), sprite/kart çizimi, flash/alfa grubu |
| `src/art/animals/motion.ts` | yeni | Prosedürel animasyon: idle / walk / attack (9 saldırı türü) / hit / die / cheer |
| `src/art/animals/skel.ts` | yeni | Tüm birliklerin paylaştığı standart iskelet pivotları |
| `src/art/animals/registry.ts` | yeni | 10 birlik kaydı + eski kimlikler için GEÇİCİ uyumluluk katmanı |
| `src/art/animals/dreadguard.ts` `veilarcher.ts` `sigil_mage.ts` `miregoblin.ts` `oathknight.ts` `bonecaller.ts` `plaguealchemist.ts` `shadeassassin.ts` `obsidiangolem.ts` `hellbrute.ts` | yeni | 10 özgün Dark Fantasy birliğinin parça boyayıcıları (+ canlı efektler) |
| `src/art/animals/_lab.ts` | yeni | Geliştirme laboratuvarı (üretimde import edilmez): kontak şeması, savaş boyutu, sınır denetimi |
| `src/art/animals/_preview/*.jpg` | yeni | Önizleme görüntüleri (kontak şeması, gerçek savaş boyutu) — silinebilir |

## 2. Tamamlanan işler

- **10 birlik**, hepsi sıfırdan çizildi (hayvan çizimi yok): Kara Muhafız (boynuzlu miğfer, kılıç, mühürlü kalkan), Peçe Okçusu (kapüşon+peçe, yay/ok), Mühür Büyücüsü (sivri şapka, sakal, küreli asa, dönen mühür halkası), Bataklık Goblini (dev kulak, çivili sopa), Yeminli Şövalye (kapalı miğfer+tüy, kule kalkanı, savaş çekici), Kemik Çağıran (kafatası maske, geyik boynuzu, kafatası asa, zeminde iyileştirme halkaları), Veba Simyacısı (gagalı maske, gözlük, sırtta kaynayan tanklar, zehir şişesi), Gölge Suikastçısı (kapüşon, parlayan gözler, çift hançer, eşarp), Obsidyen Golem (kristal dikenli volkanik cam, parlayan çatlaklar+çekirdek), Cehennem Celladı (alev yeleli iblis, dev satır baltası).
- Stil: stylized 3D-cartoon, kalın koyu kontur (`INK`), degrade + 2 tonlu gölge + üst-sol vurgu, ifadeli yüz (4 ifade: sakin/öfke/acı/sevinç → başlar 4 varyant), mor/kızıl/altın vurgular. Her birlik farklı siluet ve renk ailesinde.
- **Savaş sprite'ı** (`drawAnimalSprite`): idle, walk, attack (`atk` 0.5 = darbe anı; hazırlık→darbe→toparlanma), hit (geri sekme + beyaz flash), die (geriye düşme, küçülme, solma), cheer (zıplama, kollar havada). `team` 0/1 → zemin halkası + kol bandı (mavi/kırmızı). `facing -1` ayna. `flash`, `alpha` desteklenir.
- **Kart illüstrasyonu** (`getCardArtUrl`): 256×256 şeffaf PNG, birlik kareyi ≈%90 doldurur, kahramanca poz + ifade, zemin gölgesi. **Portre** (`getPortraitUrl`): 128×128, baş+omuz kırpması (silah/bacak çizilmez).
- **Performans**: parçalar bir kez yüksek ayrıntıyla önbelleğe alınır (LOD: ekrandaki gerçek piksel boyutuna göre 5 kademe) → kare başına birim başı ≈10 `drawImage`. Math.random kullanılmadı; tüm hareket `t`'den türetilir (deterministik).
- `initAnimalArt`: kart + portre + sprite parçaları ≤8 ms'lik dilimlerle, `setTimeout` zinciriyle hazırlanır; ilerleme bildirir. DOM yoksa (Node) güvenle atlar.
- Eski API korundu: `SpriteOpts`, `AnimalAnim`, `drawAnimalSprite`, `animalScale`, `getCardArtUrl`, `getPortraitUrl`, `initAnimalArt` — `src/art/index.ts` değişmeden çalışır.

### Birlik tablosu
| ID | Ad | Saldırı hareketi | `animalScale` |
|---|---|---|---|
| dreadguard | Kara Muhafız | kılıç (slash) | 1.00 |
| veilarcher | Peçe Okçusu | yay çekme/bırakma (shoot) | 0.92 |
| sigil_mage | Mühür Büyücüsü | asa + mühür halkası (cast) | 0.95 |
| miregoblin | Bataklık Goblini | sopa (club) | 0.80 |
| oathknight | Yeminli Şövalye | çekiç (overhead) | 1.20 |
| bonecaller | Kemik Çağıran | asa savurma (thrust) | 0.95 |
| plaguealchemist | Veba Simyacısı | şişe fırlatma (throw; şişe elden çıkar) | 0.90 |
| shadeassassin | Gölge Suikastçısı | çift hançer (stab) | 0.90 |
| obsidiangolem | Obsidyen Golem | yumruk ezme (smash) | 1.35 |
| hellbrute | Cehennem Celladı | satır baltası (overhead) | 1.15 |

## 3. Kullanılan API'ler

- **Dış (değişmedi):** `drawAnimalSprite(ctx,id,o)`, `animalScale(id)`, `getCardArtUrl(id)`, `getPortraitUrl(id)`, `initAnimalArt(onProgress?)`, tipler `SpriteOpts`, `AnimalAnim`.
- **Yeni dışa aktarımlar (`animals.ts`):** `TROOP_ART_IDS`, `TroopArtId`, `isKnownTroopArt(id)` (`art/index.ts` yeniden dışa aktarmıyor; gerekirse index'e eklenebilir).
- **Bağımlılık:** yalnızca `src/art/palette.ts` (`INK`, `alpha`, `darken`, `lighten`, `mix`). Canvas 2D: `getTransform`, `ellipse`, radyal/lineer degrade, `toDataURL`.
- **Çağrı örneği:** `drawAnimalSprite(ctx, 'hellbrute', { x, y, h: 72 * animalScale('hellbrute'), anim: 'attack', atk: 0.5, t, team: 1, facing: -1, flash: 0 })` — `y` = ayak hizası, `h` = temel yükseklik (miğfer/şapka/boynuz bunun biraz üstüne taşar).

## 4. Çalıştırılan testler ve sonuçları

| Test | Sonuç |
|---|---|
| `tsc --noEmit -p tsconfig.json` | ✅ 0 hata (ayrıca `--noUnusedLocals` ile `src/art/animals*` temiz) |
| `tsx tests/run.ts` (`npm test`) | ✅ 56/56 geçti |
| `tsc --noEmit -p tests/tsconfig.json` | ⚠️ **ortam sınırı**: `TS2688 @types/node bulunamadı` (node_modules yok, ağ kapalı). Benim değişikliğimle ilgisiz; doğrulanamadı |
| `vite build` | ⚠️ **çalıştırılamadı** (vite kurulu değil). Yerine `esbuild` ile `src/main.ts` es2020 minify paketlendi: başarılı |
| Headless Chromium (Playwright) görsel doğrulama | ✅ 10 birim × (kart, portre, idle, walk, attack 5 kare, hit, die, cheer, düşman) çizildi, gerçek savaş boyutunda (h=72, dpr=2) iki takım kontrol edildi (`_preview/`) |
| Sınır denetimi (`_lab ?mode=bounds`) | ✅ tüm parça/varyantlarda boyanan alan bake kutusuna sığıyor (kırpılan parça yok) |
| Performans (headless Chromium, **yazılım render**, yalnızca JS/CPU süresi) | 30 birim/kare ort. **1.1 ms** (p95 1.5); flash+alfa'lı birimler dahil ort. 5.3 ms (p95 9.7); ilk çizim (bake) birim başı 5–9 ms; kart+portre 10 birim toplam ≈140 ms; `initAnimalArt` toplam ≈100 ms |
| Node (DOM yok) içe aktarma | ✅ çökmez; `getCardArtUrl` boş string döner, `initAnimalArt` ilerleme 1 bildirir |
| Eski/bilinmeyen kimlik | ✅ `goat…bear` yeni birliğe yönlenir; bilinmeyen/boş kimlik → Kara Muhafız (asla hayvan/boş çizim yok) |

## 5. Yapılamayanlar / bilinen sorunlar / riskler

1. **JS paket boyutu bütçesi aşılıyor (önemli).** esbuild ölçümü (`src/main.ts`, minify, es2020, CSS hariç): **54.4 KB → 78.7 KB gzip (+24.3 KB)**; sanat modülü tek başına 74.8 KB min / 26.4 KB gzip. `KALITE.md` hedefi ≤60 KB. Vite/Rollup ölçümü birebir aynı çıkmayabilir. Çözüm seçenekleri (sahiplik alanım dışında, ben uygulamadım): (a) bütçeyi güncellemek, (b) `src/art/index.ts` içinde animals modülünü `import()` ile ayrı parçaya alıp `initArt`'ın beklemesini sağlamak ve `drawAnimalSprite/animalScale/getPortraitUrl` yeniden dışa aktarımlarını ince sarmalayıcıya çevirmek (yükleme ekranı zaten var).
2. **Işık yönü:** `facing: -1` sprite'ı aynaladığı için sola bakanlarda vurgu sağ üstte kalır (bake edilmiş parçalar; çift bake yapılmadı).
3. **Gerçek cihaz yok:** yalnızca masaüstü headless Chromium denendi; iOS Safari/Android doğrulanmadı (kullanılan API'ler Safari 11+ destekli).
4. **Durum efektleri** (zehir, donma, öfke vb.) için `SpriteOpts`'a alan eklenmedi; bu halkalar/görseller görünüm katmanında ayrı çizilmeli. Spawn animasyonu yok (çağıran `alpha`/ölçekle yapar). `die` kendi solmasını uygular (`alpha` verilirse çarpılır).
5. **Uyumluluk katmanı:** `registry.ts` içindeki `LEGACY_ART_ALIAS` (goat→dreadguard, pig→sigil_mage, cow→oathknight, chicken→veilarcher, zebra→miregoblin, sheep→bonecaller, duck→plaguealchemist, horse→hellbrute, fox→shadeassassin, bear→obsidiangolem; `ID_MAPPING.md` ile aynı). Ekranlar ve balance verisi yeni kimliklere geçince **silinebilir**. Hiçbir yerde hayvan çizilmez.
6. Sprite gövdesi hit-testten bağımsızdır; çarpışma yarıçapları sim tarafındadır.

## 6. Diğer görevlerden gereken bağımlılıklar / entegrasyon notları

- **10 numaralı hesap (shared/balance):** yeni 10 kimliğin `CARD_MAP`/balance'a eklenmesi. `art/index.ts` `getCardArtUrl` içinde spell olmayan her kimliği bu modüle yönlendirir; yeni kimlikler `CARD_MAP`'te henüz yokken de doğru çalışır. Sim yarıçaplarının `animalScale` değerleriyle görsel uyumu 10 numarada kontrol edilmeli.
- **Savaş / kart / profil ekranları:** `drawAnimalSprite` çağrılarında `team` (0/1), `facing`, `atk` (0..1), `die` (0..1), `flash`, `alpha` ve `h * animalScale(id)` kullanılmalı. Kart `<img>` 256×256 şeffaf PNG, `object-fit: contain` ile uyumlu; avatar 128×128.
- **`src/art/index.ts` sahibi:** isteğe bağlı olarak `TROOP_ART_IDS`/`isKnownTroopArt` yeniden dışa aktarımı ve (madde 5.1) kod bölme.

## 7. Laboratuvarı çalıştırmak (isteğe bağlı)
Geçici olarak herhangi bir sayfada: `import('./art/animals/_lab').then(m => m.mountLab(document.body, location.search))`.
Parametreler: `?mode=sheet` (varsayılan) `&u=hellbrute,sigil_mage` `&h=100` `&dpr=2` `&cols=0-3,9`; `?mode=sizes`; `?mode=bounds` (sonuç `window.__labInfo`).
