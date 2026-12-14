# RAPOR 01 — Kayıt sistemi

## Dosyalar
- **Değişen:** `shared/save.ts`
- **Yeni:** `tests/ext-save.test.ts`
- Başka dosyaya dokunulmadı (`v3.ts`, `types.ts`, `package.json`, `wrangler.toml`, `run.ts` aynen).

## Ne yaptım
- `newSave` artık `ext: defaultExt(seed)` üretir (aynı `seed` ile `raid.seed` gibi).
- `normalizeSave` ve `migrateLegacy` `ext`'i siler değil, **temizleyip korur**. Yeni dışa açık fonksiyon: `cleanExt(raw, fallback)` (saf, girdiyi değiştirmez, idempotent) ve sabit `EXT_LIMITS`.
- `ext` yoksa ya da bozuksa varsayılan gelir; kısmi `ext`'te eksik parçalar (garden/trade/world) ayrı ayrı varsayılanla tamamlanır. Tohum, `ext`'i olmayan eski kayıtta `createdAt >>> 0` (yani `ensureExt` ile aynı); v0.1 göçünde `newSave`'in tohumu.
- `v` 2 kalır, `SAVE_KEY` = `'cc2'`, `CONTENT_REV` ve `inspectSave`/`SaveBlockedError` davranışı aynen.

### Alt alan kuralları
| Alan | Kural |
|---|---|
| garden.fields | en çok 12 (`MAX_FIELDS`), en az 6 (`START_FIELDS`, `null` ile tamamlanır); tanınmayan bitki / eksik `plantedAt` → o tarla `null` |
| garden.siloLevel | tam sayı 0..`MAX_SILO_LEVEL` |
| garden.inventory | yalnız `ITEM_IDS` anahtarları; sayı tam sayı ≥ 0; toplam `siloCapacity(siloLevel)`'ı aşamaz (fazlası kırpılır) |
| trade.jobs | en çok 30; `factory`/`output` tanınmalı, `readyAt` sayı; geçersiz ve tekrarlı `id` atılır |
| trade.orders | en çok 10; `need` yalnız bilinen eşya ve 1..175; boş `need` → sipariş atılır; `gold` 0..1e6, `xp` 0..1e5; tekrarlı `id` atılır |
| trade.stall | tam 4 yuva; tanınmayan eşya / `qty`<1 / `price`<1 → `null`; `qty` ≤175, `price` ≤1e6 |
| trade.caravan | geçerli sipariş + `endsAt` yoksa `null` |
| trade.nextId | tam sayı 1..1e9 |
| world | `seed` uint32; `day` ≤12 karakter; `attacksToday` 0..1000; `lastAttackAt` en çok 200 anahtar (sınır aşılırsa **en yeni** saldırılar kalır), anahtar ≤64 karakter, `__proto__` vb. atılır |
| zaman değerleri | sonlu sayı, 0..8.64e15 |

Sayılar `EXT_LIMITS` ile dosya başında toplandı.

## Test
- `tsc --noEmit -p tsconfig.json`: **hatasız**.
- `tsc --noEmit -p tests/tsconfig.json`: benim dosyalarımda hata yok. Kalan 2 hata **bu görevden önce de vardı** ve bana ait olmayan dosyalarda: `tests/farmview.test.ts(148)` ve `tests/rules.test.ts(222)` (`string | undefined` → `string`). Ortamdaki `tsc` sürümü 7.0.2 (proje `^5.6` ister); proje sürümüyle çıkıp çıkmadığını doğrulayamadım.
- `tsx tests/run.ts`: **152/152 geçti** (değişiklik öncesi ve sonrası aynı).
- `tsx --test tests/ext-save.test.ts`: **15/15 geçti** — varsayılan, eski kayıt (ext yok), v0.1 göçü, geçerli ext korunumu, bozuk tür, tanınmayan bitki/eşya, sayı sınırları, depo kapasitesi, 12/30/10/4/200 sınırları, tekrarlı kimlik, `__proto__`, girdinin değişmemesi, idempotans, gidiş-dönüş, bozuk/gelecek sürüm koruması.
- Çalıştırılmayanlar: `vite build` ve tarayıcıda elle deneme (bu görevin kapsamı dışı, yapılmadı).

## Eksikler / bilinçli kararlar
- Sıfır miktarlı envanter girdisi (`flour: 0`, `takeItems` sonrası kalan) **korunur**; atmak gidiş-dönüşte veriyi değiştirirdi.
- Bilinmeyen ek anahtarlar `ext` içinde saklanmaz (sözleşmedeki alanlar dışı temizlenir).
- `trade.nextId` mevcut `id` soneklerinden büyük mü diye kontrol **edilmez** (kimlik biçimini Hesap 03 belirliyor).
- Limitleri (`gold` 1e6, `xp` 1e5, `price` 1e6, `qty` 175) ben seçtim; oyun dengesi bunları aşarsa `EXT_LIMITS` güncellenmeli.

## İstekler
1. **Hesap 10:** `tests/ext-save.test.ts` dosyasını `tests/run.ts`'e ekle (`import './ext-save.test';`).
2. **Sözleşme (v3.ts):** `FACTORY_IDS` ve `GOOD_IDS` dizileri yok; `save.ts` içinde yerel kopya var (`['mill','bakery','cauldron']`, `['flour','bread','potion']`). Fabrika/ürün eklenirse iki yer birlikte güncellenmeli ya da sözleşmeye dışa aktarılmalı.
3. **Hesap 03:** sipariş/tezgâh/kervan değerleri `EXT_LIMITS` içinde kalmalı; kimlik ≤32 karakter ve kayıtta tekrarsız olmalı.
4. **Yayın:** canlıya almadan önce eski bir `cc2` kaydıyla (ext'siz) açılış elle denensin.
