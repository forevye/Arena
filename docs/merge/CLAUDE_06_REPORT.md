# CLAUDE_06 — Kart Koleksiyonu ve Deste Ekranı: Teslim Raporu

Hesap: **6** · Görev: `GOREVLER/CLAUDE_06.md` · Brief: `docs/briefs/20-ui-cards.md`

## 1. Özet

Eski tek sayfalık kart ekranı, Dark Fantasy görünümlü bir **Birlik Koleksiyonu** ile dört pencereye dönüştürüldü:

| Parça | Ne yapar |
|---|---|
| Ana ekran (`'cards'` sekmesi) | 3 sütun kart ızgarası, arama, tür (Tümü/Birlikler/Büyüler), nadirlik ve "Geliştirilebilir" süzgeçleri, 5 sıralama, deste ve ordu kutucukları (sayaç + 8/10 parçalı ölçer), geçersiz deste/ordu için "Düzelt" uyarı bandı, boş durum |
| Kart penceresi (`'card' {id}`) | Büyük kart, seviye, istatistikler, hedefler, yetenek/büyü etkisi, geliştirme paneli, destede ise ordu adedi, büyüyse baskın yuvası, alt düğme: desteye ekle / çıkar / "Koleksiyonunda yok" (kilit nedeniyle) |
| Geliştirme (`'upgrade' {id}`) | Kopya çubuğu, bedel (✓/✗), önce→sonra farkları, engel nedenleri; `upgradeCard` + `questEvent(save,'cardUpgrade')` + `sfx('upgrade')` + `checkAchievements` |
| Arena destesi (`'deck'`) | 8 yuva (boşlar görünür), iki adımlı değiştirme (kart seç → yuvaya dokun / yuva seç → Çıkar·Ayrıntı·Vazgeç), tür süzgeçli seçici, birlik/büyü/ort. enerji, "Otomatik tamamla" |
| Baskın ordusu (`'army'`) | Her zaman görünen sayaç + ölçer (10 birlik), birlik başına adımlayıcı (en az 1, üst sınır 10), "Otomatik dağıt", toplamlar, uyarılar ve ipuçları, baskın büyü yuvaları (en çok 3) |

Tasarım ilkeleri: veri güdümlü (kodda **hiç kart kimliği/adı yok**), mobil öncelikli 320–480 px, her etkileşimli öğe ≥ 44×44 px, `prefers-reduced-motion` ve oyun içi `reducedMotion` ayarına saygı, yalnızca `src/screens/cards/**` içinde çalışıldı.

## 2. Teslim edilen dosyalar (zip içindeki yollar özgün yollarla aynı)

Hepsi `src/screens/cards/` altında:

| Dosya | Durum | Boyut | İçerik |
|---|---|---|---|
| `index.ts` | değişti | 7,9 KB | Ana ekran, `register()` (sekme + 4 açıcı) |
| `windows.ts` | yeni | 24,4 KB | Kart / geliştirme / deste / ordu pencereleri |
| `model.ts` | yeni | 20,4 KB | Saf mantık: satırlar, süzgeç, sıralama, deste raporu, deste/ordu/büyü işlemleri, geliştirme görünümü |
| `parts.ts` | yeni | 8,6 KB | Ortak DOM parçaları (hücre, çip, düğme, adımlayıcı, ölçer…) |
| `copy.ts` | yeni | 1,6 KB | Etiket ve metin sözlükleri |
| `troop-api.ts` | yeni | 1,7 KB | **Geçici köprü** (bkz. §6) |
| `cards.css` | yeni | 23,0 KB | Ekrana özel `ct-` önekli Dark Fantasy stilleri |
| `cards.test.ts` | yeni | 22,0 KB | 17 birim testi (DOM'suz, kimlikten bağımsız) |

Başka hiçbir dosyaya dokunulmadı: özgün ağaç ile `diff -rq` yalnızca bu klasörü gösteriyor. `shared/**`, `src/sim/**`, `src/app/store.ts`, `tests/**`, `src/ui/**`, kit CSS'leri, `src/app/shell.ts` ve `src/art/**` değişmedi.

## 3. Kullanılan gerçek API'ler (uydurma yok)

`shared/rules/data` (`CARDS, CARD_MAP, B, DECK_SIZE, RARITIES, RARITY_ORDER, isSpell, MAX_ANIMALS, isAnimal`), `army` (`addToReserve, armyTotal, checkArmy, checkDeck, checkDeckArmy, removeFromReserve, suggestReserve, sanitizeReserveToDeck`), `cards` (`copiesNeeded, levelOf, owns, regionIndex, spellValue, upgradeCard, upgradeCheck, animalStats, grantCard`), `progress` (`questEvent, checkAchievements`), `save` (`repairDeckAndArmy, newSave`), `rng`. Yeni veri modeli veya kimlik icat edilmedi.

## 4. Testler: ne koştu, sonuç

| Kontrol | Sonuç |
|---|---|
| `tsc --noEmit -p tsconfig.json` | temiz (çıkış 0) |
| `tsx tests/run.ts` (mevcut) | 56/56 geçti |
| `tsx src/screens/cards/cards.test.ts` | **17/17 geçti** (veri sağlığı, satırlar/kilitler, Türkçe arama katlaması, süzgeç, sıralama, deste raporu, deste/ordu/büyü işlemleri, geliştirme + görev olayı, 4000 adımlık rastgele işlem yürüyüşü, kaynak hijyeni: hayvan/çiftlik sözcüğü, eski kimlik, `Math.random`, `innerHTML` yok) |
| `tests/run.ts` sonuna §7'deki tek satır eklenince (geçici kopyada denendi) | **73/73 geçti** (56 + 17) |
| `tsc -p tests/tsconfig.json` | 2 hata var, ikisi de **önceden mevcut ve benim dosyalarım değil**: `tests/farmview.test.ts(148,28)` ve `tests/rules.test.ts(222,33)` (`string \| undefined` → `string`). Benim test dosyam hata eklemiyor |
| Tarayıcı (Chromium + Playwright) | 320×568, 360×640, 390×844, 480×854 genişliklerinde 3 etkileşim senaryosu (deste+ordu, ana ekran, kart↔deste/ordu), genişlik başına 70 kontrol: **toplam 280 kontrol geçti, 0 başarısız, 0 konsol/sayfa hatası**. Ek betikler: geliştirme akışı, klavye (5 kontrol), dokunma hedefi taraması, hareket azaltma |
| Dokunma hedefi taraması | Ana ekran + 4 pencerede tüm etkileşimli öğeler ≥ 44×44 px (320/360/480'de ölçüldü) |
| Hareket azaltma | Sistem ayarı açıkken geliştirme animasyonu `none`; kapalıyken 0,8 sn çalışıyor |
| Klavye | Odaktaki karta görünür 2 px çizgi; Enter pencereyi açar; Tab/Shift+Tab odağı pencerenin içinde döndürür (odak tuzağı `windows.ts`'te, arkadaki sayfaya kaçmaz); Escape yalnız üstteki pencereyi kapatır ve odak açan öğeye döner |
| v2 biçimli yapay veri | Geçici kopyada 10 birlik kimliği ve adı yeniden adlandırıldı (ör. `dreadguard`, `sigil_mage`…): **ekran kodunda tek satır değişmeden** 17 test ve deste/ordu senaryosu geçti |

Tarayıcı senaryolarında denenenler: arama (büyük/küçük harf, i/İ), boş durum ve "Süzgeçleri temizle", tür/nadirlik/geliştirilebilir çipleri, 5 sıralama, kilitli kart penceresi, deste doluyken bekleyen kartla değiştirme, yuva seç → Çıkar/Ayrıntı/Vazgeç, "Otomatik tamamla", üst üste pencereler (Escape yalnız üsttekini kapatır), odak geri dönüşü, ordu ± sınırları ve mesajları, "Otomatik dağıt", baskın büyü yuvası sınırı (3), kart penceresinden ordu/büyü/deste işlemleri, geçersiz deste/ordu uyarı bandı + "Düzelt", `shell.open('card'|'upgrade'|'deck'|'army')` açıcıları, bilinmeyen kimlik, geliştirme akışı (seviye, başarım, elmas).

### Çalıştırılamayan / yapılamayan ve nedeni

- **`vite build` / `npm run dev` çalıştırılamadı:** ortamda ağ kapalı ve `vite` kurulu değil. Bunun yerine `esbuild` (kurulu) ile ana paket derlenip Chromium'da çalıştırıldı. Paket boyutu da `esbuild` ile ölçüldü (§8); Vite çıktısı biraz farklı olur.
- **Gerçek cihaz, ekran okuyucu, sabit CI:** denenmedi. Pencereler `role="dialog"` + `aria-modal` + `aria-label` taşır, adımlayıcı ve düğmelerde okunur adlar vardır; ama ekran okuyucu ile dinlenmedi.
- **Tarayıcı senaryo betikleri teslim paketinde yok** (yalnızca değişen/yeni dosyalar istendi; betikler `esbuild`+Playwright'a bağlı geçici koşum). Elle deneme adımları §9'da.
- **`tests/run.ts` düzenlenemedi** (yalnızca 10 numaralı hesap değiştirebilir): tek satır eklenmesi gerek (§7).

## 5. Veri katmanından kalan görünür izler (benim değiştiremeyeceğim)

Ekranın **kendi metinleri** (başlıklar, düğmeler, uyarılar, kilit metinleri) hayvan/çiftlik sözcüğü içermez; test bunu denetler ("Birlik", "Arena destesi", "Baskın ordusu", `N. Bölge'de açılır`, `Sandıklardan çıkar`). Ancak ekran **veriyi olduğu gibi gösterdiği** için, v2 verisi gelene kadar şunlar kullanıcıya görünür (sahibi: 10 numara, `shared/balance/game_balance.json`):

- 10 birlik adı: Keçi, Domuz, İnek, Tavuk, Zebra, Koyun, Ördek, At, Tilki, Ayı
- Yetenek adları: "Yün Şifası", "Ayı Öfkesi"; Koyun açıklamasında "yün"
- Büyü açıklamaları: "dost hayvanlar / hayvana" (Şifa, Hız, Koruyucu Kalkan ve etki metni)
- Başarım adları (geliştirme sonrası mesajda çıkabilir): "Çiftlik Kahramanı", "Efsane Çiftçi", "Altın Tarlalar"
- **Görseller:** birlik resimleri hâlâ `src/art/animals.ts` hayvan çizimleri; büyü resimleri `cards-art` yer tutucusu (harfli daire). Sahipleri 1, 4 ve 5 numaralı hesaplar

Bunları ekranda süzgeçle gizlemedim veya eşlemedim: bu, eksik v2 API'sini kalıcıymış gibi taklit etmek olurdu. Veri v2'ye geçince ekran koduna dokunmadan temizlenir (yapay veriyle doğrulandı).

## 6. TROOP_API v2 durumu ve geçici köprü

`shared/` içinde v2 (`TroopDef`, `isTroop`, `troopStats`, `MAX_TROOPS`, yeni kimlikler) **henüz uygulanmamış**. Ekran bu yüzden mevcut gerçek API'leri kullanır; eski adları bilen **tek dosya** `troop-api.ts`'tir ve yalnızca mevcut fonksiyonları v2 adlarıyla yeniden dışa aktarır (`isTroop = isAnimal`, `troopStats = animalStats`, `MAX_TROOPS = MAX_ANIMALS`, `attackTypeOf` v1'de `projSpeed` varlığına bakar, v2'de `attackType` alanını kullanır).

**v2 uygulanıp geçici adlar silinince yapılacak tek iş:** `troop-api.ts` içeriğini şuna indirmek:

```ts
export { isTroop, troopStats, MAX_TROOPS } from '<shared yolları>';
export type TroopCard = TroopDef;
```

(`attackTypeOf` aynı kalabilir.) Ekranın geri kalanı v2 adlarıyla yazıldı ve eski kimlik/ad içermez.

## 7. Diğer hesaplardan/sahiplerden istekler

1. **10 numara — `tests/run.ts`:** sonuna şu satırı ekleyin: `import '../src/screens/cards/cards.test';` (73/73 geçtiği geçici kopyada doğrulandı).
2. **10 numara — veri:** §5'teki adlar, açıklamalar ve başarım adları v2 verisiyle değişmeli; `isTroop`/`troopStats`/`MAX_TROOPS` gelince §6'daki köprü indirilir.
3. **1 / 4 / 5 numara — görsel:** birlik resimleri ve büyü resimleri v2 çizimleriyle değişmeli (ekran `cardEl`'i olduğu gibi kullanır).
4. **Kit sahibi — `src/styles/cards.css` 2. satır:** `.card { font-size: calc(var(--cw) / 92 * 12px) }` geçersizdir (uzunluk × uzunluk); tarayıcı yok sayıp 16 px'e düşer (Chromium'da doğrulandı). Benim ekranımda yalnız `.ct`/`.ct-sheet` kapsamında `calc(var(--cw) * .13)` ile geçersiz kıldım; `cardEl` kullanan diğer ekranlar (savaş eli, sandık sonucu…) hâlâ etkilenir. Öneri: kitte aynı düzeltme.
5. **Kit/kabuk:** üst çubuk ve alt sekme çubuğu ahşap temalı kaldı (Dark Fantasy ekranla uyumsuz; benim alanım dışında). Üst katman (z-index 50) açıkken bildirimler (toast) görünmez; bu yüzden pencereler kendi satır içi mesaj bandını kullanır.
6. **Kurallar (bilgi):** `spellValue` Hız büyüsünde seviyeyle ölçeklenmez (kodda bilinçli not var). Geliştirme paneli bunu "Bu büyünün gücü seviyeyle artmıyor." diye açıkça söyler; Hız büyüsünü geliştirmenin oyuncuya bir faydası olmayacağı tasarım kararı olarak teyit edilmeli.
7. **Bilgi:** statik test koşumunda konsolda `/api/health` 404 görünür (bulut eşitleme isteği, sunucu yok); ekranımla ilgisiz.

## 8. Paket boyutu (esbuild `--minify`, aynı koşulda önce/sonra)

| | JS | JS gzip | CSS | CSS gzip |
|---|---|---|---|---|
| Özgün ağaç | 156,7 KB | 54,9 KB | 34,4 KB | 8,3 KB |
| Bu teslimat | 188,4 KB | 65,5 KB | 53,3 KB | 12,4 KB |
| **Fark** | +31,7 KB | **+10,5 KB** | +18,9 KB | **+4,1 KB** |

`KALITE.md` bütçesi: ana paket JS gzip ≤ 60 KB, CSS gzip ≤ 12 KB. Belgede "şu an ≈ 49 KB" yazıyor; aynı ağaç benim `esbuild` ölçümümde 54,9 KB çıktığı için iki ölçüm doğrudan karşılaştırılamaz. **Entegrasyonda `vite build` ile yeniden ölçülmeli.** Benim payım (küçültülmüş JS, toplam 32,6 KB): `windows.ts` 14,1 KB, `model.ts` 9,4 KB, `index.ts` 4,2 KB, `parts.ts` 4,1 KB, `copy.ts` 0,7 KB. CSS tek başına 18,9 KB küçültülmüş / 4,8 KB gzip. Bütçe aşılırsa en kolay kazanç `windows.ts`'i (açıcılar zaten tek giriş noktası) `import()` ile tembel yüklemek; bu durumda servis çalışanının o parçayı önbelleğe aldığından emin olunmalı (çevrimdışı çalışma).

## 9. Elle deneme

1. `npm run dev`, adresin sonuna `?debug=1` ekleyin (konsolda `__cc` açılır).
2. Çiftlik ekranındaki **Kart** düğmesiyle sekmeye girin (çiftlik ekranı alt çubuğu gizler).
3. Kart ekleyip denemek için konsolda: `__cc.update(s => { s.cards['<kart_kimliği>'] = { lv: 1, n: 40 }; })`; bakiye için `s.res.gold = 5000`.
4. Başka ekranlardan pencereleri açmak için (entegrasyon): `shell.open('deck')`, `shell.open('army')`, `shell.open('card', { id })`, `shell.open('upgrade', { id })` (kimlik düz metin de olabilir; `'deck'` açıcısına kimlik verilirse kart bekleyen seçim olarak gelir).
5. Testler: `npx tsc --noEmit` ve `npm test` (§7'deki satır eklendikten sonra 73 test).

## 10. Tasarım kararları

- **Terim:** "Hayvan" yerine "Birlik"; arena destesi 8 kart, baskın ordusu 10 birlik, baskın büyü yuvası en çok 3.
- **Kilit metinleri bölge adı kullanmaz:** `N. Bölge'de açılır` / `Sandıklardan çıkar` (bölge adları çiftlik sözcüğü taşıyabilir).
- **Sıralama:** sahip olunan kartlar önce, kilitliler listenin sonunda; ad sıralaması Türkçe alfabeyle (`localeCompare('tr')`).
- **Pencerelerde canlı yenileme:** kayıt değişince (`saveSig` imzası) açık pencere kendini yeniler; mesajlar pencere içinde 4,5 sn görünür.
- **Hareket:** geliştirme animasyonu yalnızca başarıdan sonra bir kez; azaltılmış harekette kapalı.
- **Dayanıklılık:** `cardEl` çizimi hata verirse hücre boş kalmaz (`safeCard` yedek çizim).
