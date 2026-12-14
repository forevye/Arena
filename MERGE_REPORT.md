# MERGE REPORT (Hesap 10) — tüm parçalar

Temel: ARENA_TEMEL. Birleştirme sırası (geliş sırası): 01, 02, 03, 07, 09, 06, 05, 04, 08. Eksik hesap yok.

## Hesap 10 değişiklikleri
- "Klan" sekmesi "Görevler"; salon/üyeler/sohbet gizli (CLAN_ENABLED=false).
- "Harita" sekmesi; çubuk 6 sekmeye esnetildi (ikon geçici: Arena ikonu).
- world.css main.css'e eklendi.
- Saldırı hakkı yalnız savaş gerçekten açılırsa düşer (battle-launch.ts, world/index.ts).
- tests/garden-view.test.ts: bir test eski kayıt durumunu artık `delete s.ext` ile kuruyor.
- tests/run.ts'e yeni testler; tests/zincir.test.ts eklendi.

## Test
- tsc (kaynak) temiz; testler 304/304.
- tsc (tests): farmview.test.ts:148 ve rules.test.ts:222, temelde de var. (TS 6.0.3, @types/node 26.)
- Tarayıcı (esbuild, 360px): ek → biç → tezgâhta sat (altın 400→402) → yenileme; haritada bota saldırı açma; Görevler. Sayfa hatası yok.
- Üretim (işleme) yalnız kural testinde denendi (seviye 1'de ekranda başlatılamadı).

## Test edilemeyen
vite build, wrangler/gerçek D1, gerçek telefon, savaşın sonu ve ödülü.

## Açık kalanlar
- Sunucu saldırı sayacı/savaş sonucu doğrulaması; PBKDF2 yineleme sayısı ücretsiz Workers sınırı.
- Ambar/tarla genişletme fiyatı düğmede görünmüyor.
- src/art/palette.ts eski soluk renklerde; FACTORY_IDS/GOOD_IDS sözleşmede yok.
- Yayından önce yeni dalda db:migrate (0002) ve eski cc2 kaydıyla deneme.
