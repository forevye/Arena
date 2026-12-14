# RAPOR 02 — Tarım kuralları

## Dosyalar
- `shared/garden/index.ts` (taslak dolduruldu)
- `shared/balance/garden.json` (yeni)
- `tests/garden.test.ts` (yeni)

## Yapılan
| Bitki | Süre | Tohum | Ürün | XP | Seviye |
|---|---|---|---|---|---|
| Kül Buğdayı | 1 dk | 0 | 2 | 1 | 1 |
| Kemik Kabağı | 5 dk | 10 | 2 | 4 | 2 |
| Ay Mantarı | 30 dk | 25 | 2 | 10 | 3 |
| Kan Gülü | 2 sa | 60 | 2 | 22 | 5 |
| Gölge Üzümü | 4 sa | 120 | 3 | 35 | 7 |

- Büyüme zaman damgasıyla hesaplanır (oyun kapalıyken de). Aşamalar: 0 (ilk yarı), 1 (ikinci yarı), 2 (hazır).
- Ambarda ürünün tamamına yer yoksa hasat reddedilir, ekin tarlada kalır.
- Ambar yükseltme: 150 / 350 / 700 / 1400 / 2800 altın (en çok 5).
- Tarla 7–12: seviye 2/4/6/8/10/12, bedel 100/200/400/700/1100/1600.
- Başarısız işlem kaydı değiştirmez.

Sözleşmedeki imzalar aynı kaldı. Ek fonksiyonlar: `remainingMs`, `siloUpgradeCost`, `nextFieldUnlock`.

## Test
- `tsc -p tsconfig.json`: hatasız.
- `tsc -p tests/tsconfig.json`: **2 hata**, ikisi de dokunmadığım dosyalarda (`tests/farmview.test.ts:148`, `tests/rules.test.ts:222`) ve temel pakette de aynen var. Burada `@types/node` 26.6.3 kullanıldı (proje ^22 istiyor, internet olmadığı için kurulamadı); sürüm farkından olduğunu tahmin ediyorum, 22 ile denenmedi.
- `tsx tests/run.ts`: 152/152 geçti.
- `tsx --test tests/garden.test.ts`: 10/10 geçti.

## Eksikler
- Ekran ve çizim bu görevde yok; tarayıcıda denenmedi.
- Denge sayıları oynanarak sınanmadı.

## İstekler
- Hesap 03: Kül Buğdayı bedava. Sonsuz para döngüsünü tezgâh/bot satış hızı sınırlamalı.
- Hesap 04 / 10: Sayaç ve düğme bedelleri için `remainingMs`, `siloUpgradeCost`, `nextFieldUnlock` kullanılsın. Toplu ek/biç için `plant` / `harvest` tek tek çağrılabilir.
- Hesap 10: `tests/garden.test.ts` dosyasını `tests/run.ts`'e ekle.
- Hesap 01 bitmeden `ext` yeniden yüklemede silinir (mevcut `normalizeSave` korumuyor); birleşimde "ek → sayfayı yenile" denensin.
