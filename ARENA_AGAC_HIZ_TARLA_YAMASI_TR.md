# Arena yaması — ağaçlar, asker hızı, açık tarla

Üç şikâyetin üçü de bu yamada giderildi. Yama zipinde yalnızca değişen/yeni dosyalar var; proje köküne çıkarıp
üzerine yazmanız yeter (`Arena-main/` klasörünün içine). Yeni bağımlılık yok, veritabanı göçü yok.

## 1) Ağaçlar (kalitesiz, mantar gibi görünüyordu)
- **Yeni `src/art/world/trees.ts`**: ağaçlar artık yaprak öbeklerinden kurulan, üç tonlu (koyu taban / orta / ışık) gölgelenmiş,
  tek bir koyu dış hatla çevrili gerçek ağaçlar. Gövde sivrilir, kök ve dal çıkıntıları var. Şekiller: yuvarlak, meşe, uzun, söğüt (sarkan dallar),
  çam (kat kat). Mevsime göre renk, çiçek/meyve (kiraz, elma, şeftali, armut, portakal, erik); kışın çıplak dallar ve karlı uçlar. Çalı da yenilendi.
- Ağaçlar bir kez çizilip önbelleğe alınıyor (kare başına ağır çizim yok), hafif rüzgâr sallanması ve zemin gölgesi var.
- `src/art/world/scenery.ts`: yalnızca **canlı (living)** dünya stilinde yeni ağaçlar kullanılır; **gotik** stil aynen korunur.

## 2) Asker hızı (çok hızlı koşuyorlardı)
- **Hisar ekranı** (`src/art/life/tuning.ts`): dolaşan birlik 1.0 → 0.62 hücre/sn, işçi 1.35 → 0.9 hücre/sn. Yürüyüş adımı animasyonla uyumlu.
- **Savaş** (`shared/balance/game_balance.json`): birlik hızları ~%40 düşürüldü (tile/sn).

  | Birlik | Eski | Yeni |
  |---|---|---|
  | Dreadguard | 1.6 | 0.95 |
  | Sigil Mage | 1.6 | 0.9 |
  | Oathknight | 1.0 | 0.6 |
  | Veil Archer | 1.8 | 1.0 |
  | Mire Goblin | 2.8 | 1.5 |
  | Bone Caller | 1.6 | 0.9 |
  | Plague Alchemist | 1.5 | 0.85 |
  | Hell Brute | 3.2 | 1.7 |
  | Shade Assassin | 2.6 | 1.45 |
  | Obsidian Golem | 1.1 | 0.62 |

  Denge koşusu (`tests/balance-run.ts`): acemi %83 (aynı), usta %19 (önceden %17) — brifteki hedef aralığında.
- `tests/sim.test.ts` içindeki sözleşme tablosu yeni hızlara göre güncellendi.

## 3) Açık tarla (Hay Day düzeni)
Eskiden tarla, bina ve askerlerin arasında kaybolan 3×4'lük minik bir yamaydı ve dokununca ayrı bir pencere açıyordu.
Şimdi hisar haritasının güneydoğusunda (9..13 × 9..13) **sabit 5×5'lik açık tarla alanı** var:

- Her parsel yükseltilmiş, sıra sıra sürülmüş bir toprak yatağı; ekinler (gotik tarla ekinleri) 4'lü öbek halinde büyür (filiz → büyüyen → olgun).
- Başlangıçtaki 6 parsel ortada 3×2 blok; sonraki parseller dışa doğru açılır. Boş yerler kesik çizgili gölge parsel, sıradaki açılacak parsel
  fiyatıyla yanıp sönen **“+ 100”** balonu. Arkada ahşap çit, öndeki köşede **TARLA** tabelası, çevrede toprak zemin.
- **Dokunuş**: hazır (altın ışıltılı, ekin ikonlu balon) parsele dokun → biçilir. Boş parsele dokun → tarla modu açılır, seçili tohum eker.
  Büyüyen parsele dokun → kalan süre hapı.
- **Sürükle**: boş parselden başlayıp sürükle → yol üstündeki boşlara eker; hazır parselden başlayıp sürükle → hepsini biçer
  (Hay Day’deki gibi). Büyüyen parselden sürüklemek haritayı kaydırır.
- **Tohum çubuğu** (sol rayda “Tarla” düğmesi ya da boş parsele dokununca): 5 tohum, “Boşlara ek”, “Hepsini biç”, “Ambar” (eski tarla/depo penceresi
  hâlâ durur; 25’ten fazla parseli ve satışı oradan yönetebilirsiniz), ✕.
- Kamera “Tarla” düğmesine basınca alana yumuşakça yaklaşır.
- Alan **yapı, dekor ve yürüyen canlılar için kapalıdır**: yapı yerleştirirken alan kırmızı gösterilir; ağaç/çalı/dekor alanın çevresinden temizlenir;
  nehir ve orman alana taşmaz; asker ve işçiler tarlaya basmaz. Eski kayıtlar bozulmaz (alana düşmüş eski yapı varsa tarla üstüne çizilir, yapı silinmez).
- Ekme/biçme/parsel açma **mevcut `shared/garden` kurallarıyla** yapılır; kayıt biçimi ve sunucu aynı. Gotik ve canlı stil ikisinde de çalışır.

## Test / doğrulama
- `tsc --noEmit` temiz. `npm test`: **341/341** (önceden 335; 6 yeni test: tarla alanı sırası/eşlemesi, arazi güvencesi, dekor engeli, yürüme ızgarası).
- `tests/life.test.ts` “Duvarla çevrili birlik dışarı çıkamaz” testinin halkası, artık kapalı olan tarla alanının dışına (kuzeybatıya) taşındı; davranış aynı.
- Tarayıcıda (390×844) canlı ve gotik stilde ekran görüntüleriyle denendi: dokunarak ekme, sürükleyerek ekme/biçme, parsel açma onayı, yerleştirme engeli. Konsolda hata yok.
- `npm run build` (vite) bu ortamda çalıştırılamadı (ağ kapalı); oyun esbuild ile paketlenip tarayıcıda denendi. Siz `npm run verify` ile bir kez doğrulayın.

## Değişen dosyalar
Yeni: `src/art/world/trees.ts`, `src/art/world/field.ts`, `shared/rules/field-zone.ts`, `tests/field-zone.test.ts`
Değişen: `src/art/world/scenery.ts`, `src/screens/farm/index.ts`, `src/styles/farm.css`, `src/app/pure/farmview.ts`, `src/art/life/sim.ts`,
`src/art/life/tuning.ts`, `shared/living-world/index.ts`, `shared/balance/game_balance.json`, `tests/sim.test.ts`, `tests/life.test.ts`, `tests/run.ts`
