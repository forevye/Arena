# CLAUDE #4 — SVG İKON KÜTÜPHANESİ — TESLİM RAPORU

**Sahip olunan dosya:** yalnızca `src/art/icons.ts` (zip içinde özgün yolunda). `icon-names.ts`, `index.ts` ve başka hiçbir dosyaya dokunulmadı.
**Sonuç:** 99 `ICON_NAMES` girdisinin tamamı + 10 birlik madalyonu = **109 ikon**, hepsi Dark Fantasy stilinde sıfırdan çizildi. `icon(name): string` API'si, `viewBox="0 0 48 48"` ve ad sözleşmesi korundu; var olan çağıran kodlar değişmeden çalışır.

---

## 1. Ne değişti

- `src/art/icons.ts` baştan yazıldı. Tek ortak stil sistemi: kalın koyu mor-siyah mürekkep dış çizgi (`#1A1225`), orta tonlu çelik/altın/kemik/ahşap gövdeler, sol-üstten ışık (açık yüz + sağ-alt gölge), mor/kızıl/buz-mavisi/zehir-yeşili vurgular, kıvılcımlar ve altın halkalı "mühür" rozetleri.
- **Gradyan, filtre, metin, CSS değişkeni, `url()` ve `id` yok** — yalnızca düz renk. Böylece satır içi SVG, `<img src="data:image/svg+xml">` ve tuval (`drawImage`) yolu birebir aynı görünür; kimlik çakışması ve `display:none` gradyan hatası oluşmaz.
- Eski hayvan/çiftlik sembolleri görünür olarak kalmadı. Uyumluluk için duran adlar (`tab-farm`, `b-barn`, `paw` …) artık hisar/birlik temalı çizim gösterir.
- `paw` adı korundu ama `army` ile aynı çizimi (tüylü zırhlı savaş miğferi) gösterir; pati sembolü yok.
- Prosedürel üreteçler kullanıldı (dişli çark, yıldız, mazgal, alev, kukuletalı büst, birlik madalyonu) → ikon başına bayt düşük.

### Zorunlu kapsam → ikon adı

| İstenen | İkon |
|---|---|
| 10 birlik | `u-dreadguard … u-hellbrute` (bölüm 3) |
| 10 bina | `b-barn, b-shelter, b-camp, b-goldfield, b-storage, b-lab, b-tower, b-fence, b-board, b-clanhouse` |
| 6 büyü | `sp-heal, sp-lightning, sp-haste, sp-shield, sp-poison, sp-freeze` |
| altın / kristal / öz | `gold` (altın sikke), `gem` (buz-mavisi elmas = kristal), `essence` (mor ruh alevi = öz) |
| kupa, enerji | `trophy`, `energy` (pembe damla — maliyet rengi `#D8318C` ile uyumlu) |
| sandık, görev, klan, profil, ayarlar | `chest`, `quest`, `clan` (+ `tab-clan`), `tab-profile`, `gear` |
| saldırı, savunma | `sword`, `shield` |
| zafer, yenilgi | `crown` (zafer), `skull` (yenilgi) |

Bina adları (TROOP_API/ID_MAPPING ile uyumlu): barn=Lanetli Kale (zikzak tepeli taş kale, mor parlayan kapı), shelter=Birlik Kışlası (kızıl çatılı kışla, altın arma), camp=Savaş Kampı (savaş çadırı + kamp ateşi), goldfield=Altın Madeni (kaya tepe, ahşap giriş, altın yığını), storage=Hazine Mahzeni (yuvarlak çelik kasa kapısı), lab=Rün Laboratuvarı (mor iksirli imbik), tower=Gözetleme Kulesi (sivri çatılı, gözlü pencereli kule), fence=Savunma Duvarı (çelik kazıklı taş duvar), board=Görev Dikilitaşı (mor rünlü dikilitaş), clanhouse=Karanlık Klan Salonu (boynuzlu çatı, parlayan kapı, iki flama).

**Renk tek anlam taşıyıcısı değil:** büyüler (haç / bulut+yıldırım / rüzgâr dolanları / altıgen mühür / bulut+kafatası / buz yıldızı), nadirlikler (eşkenar dörtgen taş / sekizgen zümrüt / kristal kümesi / 8 köşeli yıldız / 4 köşeli parıltı) ve 10 birlik (her biri ayrı siluet) renk körü dahil birbirinden şekille ayrılır.

---

## 2. Yapılan kontroller ve sonuçlar

| Kontrol | Sonuç |
|---|---|
| `tsc --noEmit -p tsconfig.json` | **çıkış 0, hata yok** (başlangıçta da 0). Negatif kontrol: kopyada bilerek eklenen tip hatası yakalandı → denetim gerçekten çalışıyor. |
| `tsx tests/run.ts` | **56/56 geçti** (başlangıç 56/56). `tests/rules.test.ts:232` → `placeholderIcons()` boş. |
| Katı XML doğrulaması (`xml.etree`, 109 ikon) | **109/109 geçerli**; hepsi `<svg ` ile başlar, `viewBox="0 0 48 48"`. Eski kütüphanede **6 ikon geçersizdi** (bölüm 5). |
| Yasak içerik taraması (çıktı SVG) | `<text>`, `<image>`, `foreignObject`, `<script>`, `<style>`, `<filter>`, gradyan, `url()`, `var()`, `NaN`, `id=` → **hiç yok**. |
| Tuval yolu (`farm/index.ts` `iconImg` ile aynı: `data:image/svg+xml` + `width/height` enjeksiyonu + `drawImage`, Chromium) | **109/109 yüklendi ve boyandı**; viewBox kenarına taşan/kırpılan ikon **yok** (kenar-piksel denetimi). Doluluk %19–%79. |
| API testi (özel betik) | 99 adın hepsi boş değil, önbellek aynı dizgeyi döner; `unitIcon()` 10 kimlik için birbirinden farklı çizim döner; bilinmeyen kimlik → `army`, bilinmeyen ad → çökmeden yedek mühür; `paw` ile `army` dışında iki ikon aynı çizimi paylaşmıyor. |
| Görsel inceleme | Tüm ikonlar 24 / 48 / 96–128 px'te koyu (`#241A33`) ve krem (`#F3E4BF`) zeminde temas levhalarıyla tek tek gözden geçirildi; okunabilirlik sorunları düzeltildi. |
| Kaynak taraması | Kaynakta hayvan/çiftlik sözcüğü yalnızca uyumluluk adlarında ve açıklama satırlarında; çizimde metin yok. |
| `diff -rq` (orijinal ağaç ↔ çalışma ağacı) | **Yalnızca `src/art/icons.ts` farklı.** |

---

## 3. Birlik ikonu API'si

Birlik kimlikleri `ICON_NAMES` listesinde olmadığı ve `icon-names.ts`'e dokunulmaması istendiği için ayrı bir ad alanı (`u-<kimlik>`) eklendi. `icon()` parametresi **genişletildi** (geriye uyumlu: eski `IconName` çağrıları aynen derlenir).

```ts
// src/art/icons.ts dışa aktarımları (yeni)
export const UNIT_ICON_IDS: readonly ['dreadguard','veilarcher','sigil_mage','miregoblin','oathknight',
                                      'bonecaller','plaguealchemist','shadeassassin','obsidiangolem','hellbrute'];
export type UnitIconId   = typeof UNIT_ICON_IDS[number];
export type UnitIconName = `u-${UnitIconId}`;
export type AnyIconName  = IconName | UnitIconName;
export function icon(name: AnyIconName): string;      // icon('u-dreadguard') da çalışır
export function unitIcon(id: string): string;         // unitIcon('dreadguard'); bilinmeyen kimlik → army miğferi
```

Birlikler yuvarlak madalyondur (çelik halka + temalı fon + büst; kafa/boynuz/şapka halkaya taşar):

| Kimlik (eski) | Çizim / ayırt edici siluet |
|---|---|
| `dreadguard` (goat) | kızıl fon, kara dikenli miğfer, kızıl göz yarığı, omuz dikenleri |
| `veilarcher` (chicken) | mavi fon, mor kukuletalı figür, buz-mavisi peçe, yay + ok |
| `sigil_mage` (pig) | altın fon, sivri mor şapka + altın mühür, beyaz sakal, altın gözler |
| `miregoblin` (zebra) | pas fon, yeşil goblin yüzü, iki yana uzun kulak, iri sarı göz, sivri diş |
| `oathknight` (cow) | mavi fon, parlak çelik miğfer, haç siperlik, altın şerit, kızıl tüy |
| `bonecaller` (sheep) | koyu fon, boynuzlu kafatası, yeşil göz ateşi, kemik asa |
| `plaguealchemist` (duck) | yeşil fon, geniş şapka, yeşil gözlük, uzun gaga maske |
| `shadeassassin` (fox) | açık fon, kara kukuleta, mor eğik gözler, çapraz iki hançer |
| `obsidiangolem` (bear) | lav-turuncu fon, açılı kara kafa, lav çatlakları |
| `hellbrute` (horse) | çelik fon, kızıl boynuzlu kafa, uzun dişler, kemik boynuzlar |

### icon-names.ts / index.ts için gereken (başkasının) değişiklikler — bu teslimatta YAPILMADI

1. **`src/art/index.ts` (zorunlu, arayüzün birlik ikonunu kullanabilmesi için):** arayüz yalnızca `../art` üzerinden içe aktardığından 6. satır şöyle genişletilmeli:
   ```ts
   export { icon, unitIcon, ICON_NAMES, UNIT_ICON_IDS, type IconName, type UnitIconId, type UnitIconName, type AnyIconName } from './icons';
   ```
2. **`src/art/icon-names.ts` (isteğe bağlı):** `u-*` adlarını `ICON_NAMES`'e eklemek isteyen olursa `'u-dreadguard', … 'u-hellbrute'` yeterli; `icons.ts` zaten bunları çizer (ek iş yok) ve testler `placeholderIcons()` ile onları da denetler. Eklenmezse de her şey çalışır.
3. **`src/ui/widgets.ts` (öneri):** `ico(name: IconName)` yalnızca `IconName` alır; birlik rozeti için şu yardımcı yeterli: `h('span', { class: 'icon unit-icon', html: unitIcon(id), 'aria-hidden': 'true' })`.
4. Yeni bir `IconName` eklenirse `ART` tablosuna çizimi de eklenmeli; eklenmezse `placeholderIcons()` listeler (test bilerek başarısız olur) ve ekranda yedek "mühür" simgesi görünür.

---

## 4. Boyut (gzip) — önce / sonra

Ölçüm: `esbuild src/art/icons.ts --bundle --minify --format=esm` çıktısına `gzip -9` (modülün tek başına; `icon-names.ts` dahil).

| | küçültülmüş | **gzip** | kaynak |
|---|---|---|---|
| Önce (99 ikon, hayvan/çiftlik) | 24.615 B | **6.714 B** | 25,4 KB |
| Sonra (99 ikon + 10 birlik) | 34.236 B | **13.606 B** | 45,5 KB |
| Fark | +9.621 B | **+6.892 B (≈ +6,7 KB)** | |

- Ana JS tahmini: ≈ 49 KB − 6,7 KB + 13,6 KB ≈ **55,9 KB (bütçe ≤ 60 KB içinde)**. Gerçek `vite build` bu ortamda yoktu (ağ/`node_modules` yok); sayı modül bazında ölçüm + brifteki ≈ 49 KB tabanından türetilmiş bir tahmindir.
- Dökümü: ortak yardımcılar/yedek ≈ 1,8 KB; 10 birlik madalyonu ≈ 2,2 KB; kalan 99 ikon ≈ 9,6 KB (ikon başına ≈ 97 B).
- Boyut için yapılanlar: ortak `fire`, `BUST`, `medal`, `cren`, `starIcon`, `gearP` üreteçleri; tekrar eden yollar `Q` ile tek kez yazıldı; fazladan vurgular/kıvılcımlar kırpıldı (−0,6 KB).
- Daha fazla kırpma gerekirse (entegratör için seçenekler): (a) birlik madalyonları (≈ 2,2 KB gzip) ayrı bir modüle taşınıp tembel yüklenebilir — ama bu `unitIcon()`'u eşzamansız yapar, API kararı gerektirir; (b) ince vurgu çizgileri (`L(...)`, ≤ 2 kalınlık) toptan kaldırılırsa tahminen ≈ 1 KB daha kazanılır, görünüm biraz düzleşir (ölçülmedi).

---

## 5. Düzeltilen hatalar

1. **6 geçersiz XML ikon:** `clock`, `lock`, `tab-farm`, `collect`, `rotate` (yinelenen öznitelik) ve `target` (kapanmamış `<` etiketi). Katı ayrıştırıcıda (`<img>`/tuval yolu) yüklenmezlerdi. Yeni kütüphanede 0 hata.
2. **`energy` ikonu `bolt` ile aynı anlamdaydı** (sarı şimşek). Artık pembe damla (`#D8318C` maliyet rengi), `bolt` altın şimşek olarak ayrı.
3. **`paw` hayvan patisiydi** → zırhlı miğfer (ordu). `tab-farm`, `b-barn` vb. çiftlik çizimleri hisar/kale çizimleriyle değiştirildi.
4. **Yer tutucu:** eski yedek simge harfli bir daireydi (`<text>` içeriyordu; metin yasağına aykırı, ayrıca `EXTRA_ART` adlı ikinci bir tablo vardı). Yeni yedek harfsiz bir "mühür" simgesidir ve tek `ART` tablosu kullanılır; `placeholderIcons()` eksik adları yine listeler, test yine yakalar.

## 6. Notlar

- Tüm çizimler temel geometri ile sıfırdan yapıldı (özgünlük kuralı); ortak görsel referansı yalnızca renk/atmosfer için bakıldı, hiçbir mevcut oyun/marka sembolü kopyalanmadı. Çizimlerde harf/metin yoktur.
- Tüm ikonlar koyu (`#241A33`) ve krem (`#F3E4BF`) zeminde okunur olacak şekilde ayarlandı: açık dolgu + koyu dış çizgi + ince açık vurgular. Koyu zeminde mürekkep çizgisi seçilmez, bu yüzden gövde dolguları orta/açık tonlardadır.
- Doğrulama komutları: `tsc --noEmit -p tsconfig.json` ve `tsx tests/run.ts` (proje kökünde); ikon başına katı XML denetimi için her `icon(ad)` çıktısı bir XML ayrıştırıcıdan geçirilebilir.
