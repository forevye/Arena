# REPORT — CLAUDE 08 · Oyuncu Hisarı ve Bina Yönetimi

**Özet.** Hisar ekranının (`src/screens/farm/**` + `src/styles/farm.css`) kullanıcıya görünen **metinleri, uyarıları ve HUD/pencere görünümü** Lanetli Hisar'a çevrildi. Yerleştirme, taşıma, döndürme, yükseltme, hızlandırma, üretim toplama, alan genişletme ve duvar/kule düzeni aynı kural fonksiyonlarıyla çalışıyor (gerçek tarayıcıda doğrulandı).

**Önemli uyarı.** Sahne resimleri (zemin, arka plan, bina ve dekor çizimleri) `src/art/world.ts` içinde ve **2 numaranın** dosyası. Bu teslimde ekranda hâlâ eski çiftlik görseli var: kırmızı ahır, ekin sıraları, kışlada domuz, çayır/buğday temaları. Ben o dosyaya dokunmadım; 2 numara teslim edince görünür.

## 1. Değiştirilen / eklenen dosyalar

ZIP içinde orijinal yollar korunmuştur; `Arena-main/` klasörünün üstüne kopyalanır. Başka hiçbir dosya değişmedi (`diff -rq` ile doğrulandı).

| Dosya | Durum |
|---|---|
| `Arena-main/src/screens/farm/index.ts` | değişti (+42 / −40 satır) |
| `Arena-main/src/screens/farm/hisar-text.ts` | **yeni** (95 satır; görünen metinler) |
| `Arena-main/src/styles/farm.css` | değişti (+28 / −20 satır) |

Klasör adı, `farm` kayıt alanı, bina `kind` kimlikleri, CSS sınıf adları ve `window.__farm` hata ayıklama kancası değişmedi.

## 2. Tamamlanan işler

**Bina adları (kanon).** Seçim çubuğu, bilgi penceresi (başlık + açıklama), yerleştirme çubuğu ve mağaza kartlarında görünür.

| kind | Görünen ad |
|---|---|
| barn | Lanetli Kale |
| shelter | Birlik Kışlası |
| camp | Savaş Kampı |
| goldfield | Altın Madeni |
| storage | Hazine Mahzeni |
| lab | Rün Laboratuvarı |
| tower | Gözetleme Kulesi |
| fence | Savunma Duvarı |
| board | Görev Dikilitaşı |
| clanhouse | Karanlık Klan Salonu |

- **Ad kaynağı (TROOP_API §9: yalnızca `BUILDING_MAP[kind].name`).** `shared/balance` hâlâ eski adları taşıyor ve yalnızca 10 numara değiştirebilir. Bu yüzden `buildingName()/buildingDesc()` önce `BUILDING_MAP` metnine bakar; metin eski bir ad ise ya da çiftlik/hayvan/tarla/saman sözcüğü içeriyorsa `hisar-text.ts` içindeki Lanetli Hisar metnine düşer. 10 numara adları güncelleyince kendiliğinden onun metni kullanılır (yedek tablo silinebilir).
- **Açıklamalar yalnızca gerçek mekaniği anlatır.** Balance'taki "dokununca koleksiyonu/görevleri/klan ekranını açar" cümleleri bu ekranda uygulanmış değil (dokunma yapıyı seçer); yeni mekanik uydurmamak için çıkardım. Kamp açıklamasındaki "kapasite 10" cümlesini, geçici `MAX_ANIMALS` takma adına bağımlı olmamak için çıkardım.

**Kural mesajları.** `shared/rules/farm.ts` mesajlarından eski terim taşıyan 7 tanesi ekranda çevrilir (`hisarText()`): "Büyük Ahır seviyen…", "Önce Büyük Ahır'ı geliştir…", "Üs alanın en geniş seviyede.", "Depo dolu! Depoyu geliştir…", "Döşenecek çit yok.", "En fazla N çit kurabilirsin.", "Çit kurulamadı." Mesajlar zaten temizse olduğu gibi geçer. 10 numara metinleri güncelleyince bu çeviri etkisiz kalır.

**Diğer görünen metinler.** Harita erişilebilirlik etiketi "Lanetli Hisar haritası"; "Üs alanı…" → "Hisar alanı…" (kart, onay penceresi, bildirim); "Üste boş alan kalmadı" → "Hisarda boş alan kalmadı"; "çit" → "duvar" (yerleştirme çubuğu, uyarılar); "Ahır Sv N gerekir" → "Lanetli Kale Sv N gerekir".

**Dekor.** "Saman yığını" adı kaldırıldı; bilinmeyen dekor türü genel "Kalıntı" adını alır. Eski saman dekoru sahnede **kaya olarak** çizilir (`LEGACY_SCENERY_DISPLAY`, geçici). Kural türü ve sökme ödülü aynen kalır: gerçek tür `haystack` ile 12 altın verir, kayıttaki kimlik değişmez, ekonomi değişmez. `art/world.ts` saman çizimini hisara uygun hale getirince `LEGACY_SCENERY_DISPLAY` boşaltılabilir.

**Görünüm (`farm.css`).** Çayır yeşili/ahşap/krem renkleri taş + mühür moruna çevrildi: seviye rozeti, HUD plakaları, kısayol rayı, seçim/yerleştirme çubukları, SALDIR!/MAĞAZA düğmeleri, mağaza kartları, küçük resim zemini, alan genişletme kartı, bilgi penceresi satırları. Hisar renkleri bu dosyanın kendi `--hs-*` değişkenleridir; kit (`tokens.css`/`ui.css`) değişmedi. Yerleşim ve boyutlar aynı. Ek olarak uzun adlar (ör. "Karanlık Klan Salonu") 320 px'te kesilmesin diye seçim çubuğu başlığı en çok 2 satıra sarar.

**Mevcut hata düzeltmesi (kendi dosyamda).** Orijinal kodda alan genişletme onayından sonra `shell.closeTopOverlay()` onay penceresi hâlâ açıkken çağrıldığı için üstteki onayı kapatıyor, mağaza penceresi açık ve eski bilgiyle kalıyordu (genişletme gerçekleşiyor ama kart "1/2" gösteriyordu). Mağaza penceresi artık kendi tutamağıyla kapatılır. Bu davranışı geri almak isterseniz `openShop` içinde `sheet?.close()` yerine `shell.closeTopOverlay()` yazmanız yeterli.

**Korunan akışlar (e2e ile doğrulandı).** Yeni bina yerleştirme (duvar hattı), taşıma, döndürme (dikdörtgen yapı), yükseltme başlatma, "önce Lanetli Kale'yi geliştir" sınırı, mücevherle hızlandırma, üretim toplama, alan genişletme, dekor sökme. Savunma düzeni için ekranda ayrı bir mod yok: kule ve duvar yerleştirme + taşıma akışı korunuyor.

## 3. Kullanılan API'ler

Yeni dış API eklenmedi. `shell.register('farm')`, `shell.toast/confirm/modal/sheet/setChrome`, `getSave/update`, `shared/rules/farm` (canBuild, canPlace, build, moveBuilding, startUpgrade, speedUp, collect, expansionInfo, expandFarm, clearDecor, buildFencePath…), `src/art/world` çizim fonksiyonları ve `src/app/pure/farmview` aynen kullanılıyor. Yeni: `hisar-text.ts` (`buildingName, buildingDesc, hisarText, decorName, LEGACY_SCENERY_DISPLAY`) — `BUILDING_MAP`'i yalnızca okur; başka ekranlar da kullanabilir. Hayvan kimliği, `AnimalDef`, `MAX_ANIMALS` kullanılmaz; 10 numaranın yeniden adlandırmalarından bu ekran etkilenmez.

## 4. Çalıştırılan testler ve sonuçları

| Kontrol | Sonuç |
|---|---|
| `tsc --noEmit -p tsconfig.json` | hatasız (değişiklik öncesi de sonrası da) |
| `tsx tests/run.ts` (mevcut paket) | 56/56 geçti, öncesi ve sonrası aynı (bu testler hisar ekranını kapsamaz) |
| Node kontrolü: `hisar-text.ts` | 92 kontrol geçti: 10 bina adı, paylaşılan verinin kazanması, `farm.ts`'teki 26 `reason` metninin hiçbirinde çeviri sonrası eski sözcük kalmaması |
| Uçtan uca: esbuild paketi + Playwright/Chromium, 390×844, 320×568, 360×640 | 65 kontrol geçti; 52 ekran durumunda (seçim, bilgi, mağaza, yerleştirme, onay, bildirimler…) eski çiftlik sözcüğü taraması 0 bulgu; konsol/sayfa hatası yok; yatay taşma yok; HUD çakışması yok |
| Uzun ad ölçümü (320 px) | "Karanlık Klan Salonu" 2 satıra sarıyor, kesilmiyor |

Üç dosyalık teslim, orijinal ağaca uygulanarak da `tsc` ve 56 test ile doğrulandı (bkz. §7).

**Çalıştırılamayanlar.** `npm run build` (vite kurulu değil; yerine esbuild ile paketledim), `tsc -p tests/tsconfig.json` (`@types/node` yok), gerçek cihazda dokunma/sıkıştırma hareketleri ve başarım. Uygulama testleri `tests/**` içindedir ve 10 numaranındır; bu yüzden birim testi eklemedim (doğrulama betikleri teslime dahil değil).

## 5. Yapılamayanlar / engeller

1. **Sahne görselleri** (kırmızı ahır, ekin tarlası sıraları, kışla küçük resmindeki domuz, saman dekoru, `wheat`/`meadow` zeminleri): `src/art/world.ts`, 2 numara.
2. **Alt sekme etiketi "Üs"** ve sekme ikonu: `src/app/shell.ts:17` (kabuk sahibi). Hisar ekranında sekme çubuğu gizli olduğu için burada görünmüyor, diğer sekmelerde görünür.
3. **Brief ile gerçek kod farklı.** `docs/briefs/22-ui-farm.md` `FarmScene.ts` ve `'buildMenu'`/`'building'` pencerelerinden söz ediyor; gerçek ekran tek `index.ts` ve yerel `openShop/openInfo`. Sahiplik alanı doğrulandı, farklı değil; yeni pencere adı eklemedim.
4. **Adlandırma farkı.** Sözleşme "Karanlık Hisar" diyor, görev dosyası "Lanetli Hisar". Görev dosyasını izledim.
5. **Karar sizde:** "MAĞAZA" düğmesi ve sayfa başlığı nötr olduğu için aynen bırakıldı (başka hesapların öğretici/görev metinleri bu etikete atıf yapıyor olabilir). "İNŞA" yapmak tek satırlık değişiklik. Kışla→kart, dikilitaş→görev, klan salonu→klan ekranı dokunma bağlantıları bu ekranda yok; eklemek mekanik kararıdır.

## 6. Diğer görevlerden gereken bağımlılıklar

- **2 (`art/world.ts`)**: bina/zemin/dekor çizimleri. `SceneryKind` içinden `tree, pine, pond, lamp, banner, sign, snowman` çıkarılırsa `pickedDecor`/`doClearDecor` derlenmez; türler korunmalı ya da değişirse bana bildirilmeli. `haystack` hisara uygun çizilirse `LEGACY_SCENERY_DISPLAY` boşaltılmalı.
- **4 (`art/icons.ts`)**: HUD'daki "mağaza" ikonu hâlâ tezgâhlı dükkân; çekiç/altın/öz ikonları da onların.
- **10 (`shared/**`)**: `game_balance.json` bina `name/desc` alanları ve `farm.ts` `reason` metinleri hâlâ eski; güncellenince `hisar-text.ts` içindeki `FALLBACK`, `LEGACY_*`, `LEGACY_TERMS` ve `hisarText` çağrıları kaldırılabilir (bırakılırsa zararsız). Bölge adları ("Altın Tarlalar", "Donmuş Çiftlik", "Büyük Hayvan Krallığı") da orada; bu ekranda görünmüyor.
- **Belgeler** (`README`, `KALITE`, `GDD`) hâlâ "Üs ekranı" diyor; bu ekranın işi değil.

## 7. Birleştirme notu

Bu ZIP'in `Arena-main/` klasörünü ana projenin üstüne kopyalayın: 2 dosya üzerine yazılır, 1 dosya eklenir, başka bir şey değişmez. Orijinal ağaç üzerine uygulandığında `tsc` hatasız ve 56 test geçti.
