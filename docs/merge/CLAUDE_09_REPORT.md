# CLAUDE 9 — KLAN, PROFİL VE AYARLAR — TESLİM RAPORU

Kapsam: `src/screens/clan/**`, `src/screens/profile/**` ve sahip olunan CSS (`src/styles/social.css`).
Ortak dosyalara (`shared/**`, `src/app/store.ts`, `src/app/shell.ts`, `src/art/**`, kit CSS'leri) **dokunulmadı**; ihtiyaçlar §6'da.

## 0. Tek bakışta

- **Yapıldı:** Klan (4 sekme), Profil, Profili Düzenle ve Ayarlar ekranları Dark Fantasy görünümüne çevrildi; gerçek sunucu gerektiren hiçbir şey çalışıyormuş gibi gösterilmiyor.
- **Test:** tip denetimi temiz · mevcut 56 test geçti · yeni 29 birim testi geçti · gerçek tarayıcıda 87–89 doğrulama (320×568, 360×740, 390×844) geçti · konsolda hata yok. Ayrıntı §4.
- **Dikkat edilmesi gereken 3 şey (ayrıntı §6):**
  1. Eski `clan` sekmesi aslında **Ödüller/Görevler** ekranıydı (günlük giriş, ücretsiz sandık, sandık yuvaları, günlük görevler) ve Üs ekranındaki "Görev" kısayolu oraya gidiyor. Bu işlevler kaybolmasın diye klan ekranına **GÖREVLER sekmesi** olarak taşındı.
  2. Alt çubuktaki sekme etiketi hâlâ **"Görevler"** (`src/app/shell.ts:20`) — bu dosya benim değil; "Klan" yapılması gerekiyor.
  3. Paket boyutu: JS ≈ **+10 KB gzip**, CSS ≈ **+4,7 KB gzip** (KALITE.md bütçesini aşabilir). Önlemler §5'te.

## 1. Değiştirilen / eklenen dosyalar

| Dosya | Durum | Ne yapıyor |
|---|---|---|
| `src/screens/clan/index.ts` | DEĞİŞTİ (yeniden yazıldı) | Klan ekranı: SALON · ÜYELER · SOHBET · GÖREVLER sekmeleri. `register()` imzası aynı. |
| `src/screens/clan/model.ts` | YENİ | Saf mantık: rütbeler, ÖRNEK veri, kart isteği, yerel sohbet, ödül bekleyenleri. |
| `src/screens/clan/rewards.ts` | YENİ | GÖREVLER sekmesi (eski clan sekmesinin işlevleri, aynı kural işlevleriyle). |
| `src/screens/profile/index.ts` | DEĞİŞTİ (yeniden yazıldı) | Profil ekranı; ayrıca `settings` ve `profileEdit` pencerelerini `shell.registerOpener` ile kaydeder. |
| `src/screens/profile/model.ts` | YENİ | Saf mantık: kanonik avatar listesi, ad denetimi, seviye/istatistik/başarım, yedek denetimi. |
| `src/screens/profile/sx.ts` | YENİ | Üç ekranın ortak Dark Fantasy arayüz parçaları (düğme, panel, sekme, avatar, anahtar…). |
| `src/screens/profile/edit.ts` | YENİ | "Profili Düzenle" penceresi (ad + avatar). |
| `src/screens/profile/settings.ts` | YENİ | "Ayarlar" penceresi. |
| `src/styles/social.css` | DEĞİŞTİ | Önceden 40 baytlık yer tutucuydu; tüm sınıflar `sx-` önekli. |
| `tests/social.test.ts` | YENİ — **sahiplik listesi dışında** | 29 birim testi (§5, madde 12). Silinirse hiçbir şey etkilenmez. |

## 2. Tamamlanan işler

### Klan (`clan` sekmesi)
- **Dürüstlük kuralı:** klan/üye/sohbet sunucusu yok. SALON, ÜYELER ve SOHBET'te kalıcı bir **ÖNİZLEME** şeridi var; örnek satırların hepsi **ÖRNEK** etiketli. Dostluk savaşı ve bağış düğmeleri pasif ("Yakında").
- **SALON:** Klan Salonu ipucu (oyuncunun üssünde `clanhouse` yoksa/inşa ediliyorsa) · klan kartı (amblem `getEmblemUrl`, ad/üye/kupa ÖRNEK) · **Birlik İsteği** (gerçekten çalışır, yereldir: kart seç → `save.clan.requestCard/requestAt`, 8 saatlik görsel sayaç, süre dolunca "Yeni İstek", iptal) · Etkinlik Akışı (ilk satır gerçek `stats`'tan "Sen", diğer 3 satır ÖRNEK).
- **ÜYELER:** 4 rütbe (Lider, Yardımcı Lider, Kıdemli Üye, Üye) + 5 ÖRNEK üye (kanonik birlik portreleri).
- **SOHBET:** yalnızca **yerel notlar** ("Şimdilik yalnızca sen görürsün"). 140 karakter, 2 sn hız sınırı, son 50 not, kontrol karakteri temizleme, kişisel bilgi uyarısı, onaylı silme. Metin `textContent` ile gösterilir; HTML enjeksiyonu tarayıcıda denendi (çalışmadı).
- **GÖREVLER:** günlük giriş (7 günlük şerit), ücretsiz sandık (geri sayım), 4 sandık yuvası (aç/bekle, ödül penceresi, yeni kart işareti), günlük görevler. Ödül bekliyorsa sekmede kırmızı nokta çıkar ve klan ekranı doğrudan bu sekmeyle açılır.

### Profil (`profile` sekmesi)
- Avatar (kanonik birlik portresi) + **arma** (oyuncu etiketinden türetilen amblem), ad, oyuncu etiketi (kopyala), seviye + XP çubuğu, kupa / en iyi kupa / altın / mücevher / öz, bölge ve sonraki bölgeye kalan kupa.
- **Savaş istatistikleri** (13 satır; ilk üçü büyük kutu: savaş, zafer, zafer oranı) ve **başarımlar** (ilerleme çubuğu, tamamlanan işaretli).
- **Profili Düzenle:** ad denetimi (yalnızca harf/rakam/boşluk/`. _ ' -`, en çok 16 UTF-16 birimi, kayıt temizleyicisiyle uyumlu); avatar seçici (10 kanonik birlik; sahip olunmayan **kilitli**, kart verisinde olmayan **seçilemez**).
- **Avatar kuralı:** avatar yalnızca 10 kanonik birlikten seçilir (liste `profile/model.ts` içinde, ORTAK_TALİMAT ile aynı). Eski hayvan kimlikleri bu ekranlarda hiçbir koşulda gösterilmez; tanınmayan/eski kayıt değeri `dreadguard`'a düşer (SAVE_MIGRATION_PLAN ile aynı geri dönüş).

### Ayarlar (`settings` penceresi; profildeki dişli/düğmeyle ya da `shell.open('settings')`)
- Ses efektleri · Titreşim · Grafik kalitesi (Otomatik/Düşük/Orta/Yüksek) · Hareketi azalt.
- **Kayıt ve yedek:** bulut eşitleme durumu + "Şimdi Eşitle" · yedeği indir (`arena-kayit-yedegi-YYYY-AA-GG.json`) · panoya kopyala · dosyadan yükle · metin yapıştır. Yükleme akışı: **doğrula → yedeğin özetini göster (ad/seviye/kupa) → onay → `importSave`**; hata mesajı satır içinde görünür.
- **Oyunu sıfırla:** iki aşamalı onay; sonuç doğrulanır (kayıt değişmediyse "kayıt korundu" der).
- Depolama yazılamıyorsa (`isStorageOk()` false) kırmızı uyarı. Hakkında: oyun/dil/kayıt sürümü, **BOT politikası** notu, "hesap ve çevrimiçi özellikler yakında".
- **Gösterilmeyenler (oyunda yok):** müzik ve dil seçimi (§5, §6).

### Eskiye göre davranış değişiklikleri (bilerek)
1. Yedek yükleme artık **onay ister** (eskiden dosya seçilir seçilmez kaydın üzerine yazıyordu).
2. Sıfırlama iki aşamalı (eskiden tek onay).
3. Ad temizleme daha sıkı (HTML işaretleri, emoji, kontrol karakterleri atılır).
4. Sandık açarken `store.rng` kullanılır (eskiden her açışta `mulberry32(Date.now() ^ index)`); `Math.random` hiçbir yerde yok.
5. Sandık adları veriden gelir (eskiden "WOOD sandığı" gibi İngilizce tür adı görünüyordu).
6. Avatar seçici artık hayvan değil kanonik birlik listeler.

## 3. Kullanılan API'ler (yalnızca mevcut olanlar; yeni API/mock uydurulmadı)

- `shell`: `register`, `registerOpener`, `sheet`, `confirm`, `toast`, `reward`.
- `store`: `getSave`, `update`, `subscribe`, `now`, `rng`, `exportSave`, `importSave`, `resetSave`, `isStorageOk`. `cloud`: `cloudStatus`, `onCloudStatus`, `syncNow`. `audio`: `sfx`, `haptic`. `ticker`: `onTick`.
- `ui`: `h`, `icon`, `fmtNum`, `pct`, `fmtAgo`, `fmtClockTime`, `fmtDur`. `art`: `avatarUrl`, `getCardArtUrl`, `getEmblemUrl`, `EMBLEM_COUNT`, `getChestUrl`.
- `shared`: `B`, `CARD_MAP`, `CARDS`, `SPELLS`, `isSpell`, `CHEST_MAP`, `RARITIES`, `regionOf`, `nextRegion`, `statValue`, `xpForNext`, `dailyStatus`, `claimDaily`, `freeChestReady`, `claimFreeChest`, `chestReady`, `openChest`, `claimQuest`, `hashStr` (testlerde ayrıca `newSave`, `normalizeSave`).
- `SaveData` alanları yalnızca mevcutlar: `profile`, `res`, `stats`, `achievements`, `cards`, `chests`, `quests`, `daily`, `clan.{chat,requestCard,requestAt}`, `settings.{sound,vibrate,quality,reducedMotion}`, `farm.buildings`. Yeni alan eklenmedi.

## 4. Çalıştırılan testler ve gerçek sonuçları

**Ortam notu (önemli):** sandıkta ağ yok, Vite kurulu değil → `npm run build` / `npm run dev` **çalıştırılmadı**. Bunun yerine: TypeScript 6.0.3 (projede `^5.6.0` yazıyor; 5.6 ile denenmedi), `tsx`, `esbuild` ile paketleme ve **gerçek Chromium (Playwright)** kullanıldı.

| Kontrol | Sonuç |
|---|---|
| `tsc --noEmit -p tsconfig.json` | temiz (çıkış 0); `--noUnusedLocals/Parameters` da benim dosyalarımda temiz |
| Mevcut paket `tsx tests/run.ts` | **56/56** geçti |
| Yeni `tsx tests/social.test.ts` | **29/29** geçti (kanonik birlik verisi taklidinde de 29/29) |
| Test dosyasının tip denetimi | temiz — ama `@types/node` sandıkta yok; `node:test`/`node:assert` için geçici bildirimlerle denendi |
| Tarayıcı akışları, kanonik birlik verisi taklidi | **87/87** — 390×844, 360×740 ve 320×568'de |
| Tarayıcı akışları, mevcut (göç öncesi) veri | **89/89** — 390×844 ve 320×568'de |
| Yeniden yükleme sonrası kalıcılık | **8/8** (ad, avatar, ayarlar, sohbet notu, kart isteği) |
| Tarayıcı konsolu | hata/uyarı yok (tüm koşularda) |

**Tarayıcıda gerçekten tıklanıp doğrulananlar:** günlük ödül · ücretsiz sandığın süre dolunca açılması · sandık açma + ödül penceresi · görev ödülü · kart isteği (seç → sayaç → süre dolunca "doldu" → yeni istek → iptal) · sohbet (gönderme, hız sınırı, 140 sınırı, boş mesaj, HTML enjeksiyonu, onaylı silme) · profil düzenleme (boş/temizlenen ad, kilitli avatar, avatar kaydı) · ayar anahtarları ve kalite seçimi · yedek indirme/panoya kopyalama · geçersiz yedek (`abc`, `{"v":1}`, `[]`, boş → onay penceresi açılmaz) · geçerli yedekte Vazgeç/Yükle · dosyadan yükleme + bozuk dosya · sıfırlamada her iki aşamada Vazgeç ve gerçek sıfırlama · depolama yazılamıyorken kırmızı uyarı ve yine de yedek indirme.

**Görsel kontrol:** 320/360/390 px genişliklerde tüm sekmeler ve pencereler ekran görüntüsüyle elle incelendi (uzun ad, dolu sohbet, aktif istek, hata durumu dahil). Görüntüler zip'e **konmadı** (yalnızca proje dosyaları var).

**Taklit veri hakkında:** "kanonik birlik verisi" testleri, 10 numaranın göçünü taklit eden bir **test kopyası** üzerinde (eski kart kimlikleri ID_MAPPING'e göre yeniden adlandırıldı) yapıldı — 10 numaranın gerçek teslimi değildir. O görüntülerde portre/sandık/amblem çizimleri hâlâ **eski hayvan sanatı** (sanat modülleri bu görevin dışında); benim kodum yalnızca kanonik kimlikleri çağırır.

## 5. Yapılamayanlar / bilinen sınırlar / riskler

1. **Gerçek cihaz testi yok:** gerçek dokunma, ses/titreşim, iOS safe-area, pano izinleri ve ekran okuyucu denenmedi. Erişilebilirlik temel düzeyde (aria rolleri, odak halkası, 44 px hedef); sekmelerde ok tuşu gezinmesi yok.
2. **Kabuk/kit hâlâ ahşap tema:** üst çubuk, alt sekme çubuğu, `confirm`/ödül pencereleri ve toast eski tema. Benim ekran ve pencerelerim koyu; bu fark kit yeniden temalanınca kapanır. (`tokens/base/ui/cards/main.css`, `index.html` `theme-color` kimseye atanmış görünmüyor.)
3. **Müzik ve dil ayarı yok:** `SaveData.settings`'te alan ve ses motorunda müzik yok. Göstermedim; "Dil: Türkçe" yalnızca bilgi satırı.
4. **Engelli kayıt (`init().blocked`) ekranı yok:** mevcut `store.ts` böyle bir durum döndürmüyor, kabukta da ekran yok → eklenmedi, sahte API yazılmadı. Ayarlar şunlara karşı savunmalı: `exportSave()` boş dönerse dosya indirilmez; `resetSave()` kaydı değiştirmezse "kayıt korundu" denir; `importSave()` sonucu okunur.
5. **Seçilebilir arma yok:** `SaveData`'da alan olmadığı için arma etikete göre türetilir (gösterim amaçlı). `profile.avatar` alanına amblem yazılamaz (temizleyici reddeder).
6. **Eklenmeyenler (görev dışı/sunucu gerektirir):** öğretici (`tutorial`) penceresi · "Arkadaş Ara" · "en iyi kartlar" paneli · lisans metni.
7. **Başarım/görev/bölge/bina adları veriden** geliyor ve şu an çiftlik temalı ("Çiftlik Kahramanı", "Hasat Zamanı", "Donmuş Çiftlik"): `game_balance.json` değişince otomatik güncellenir. Oyuncu etiketi önekü `CF-` (`shared/save.ts:14`) de ekranda görünür.
8. **Kalite metni** ("Düşük seçeneği Üs ekranını daha düşük çözünürlükle çizer") şu anki Üs davranışına dayanır; 8 numara değiştirirse metin güncellenmeli (`settings.ts`, tek cümle).
9. **Kart isteği süresi (8 saat)** yalnızca bu cihazdaki görsel sayaçtır (`REQUEST_TTL_MS`, `clan/model.ts`); sunucu gelince sunucu belirler. Kimse bağış yapamaz ve kart eklenmez.
10. **Paket boyutu** (esbuild minify + gzip ölçümü; Vite sayıları farklı çıkar, fark yönü aynı): JS 55,7 → 65,9 KB (**+10,2 KB**), CSS 8,4 → 13,1 KB (**+4,7 KB**). KALITE.md hedefleri JS ≤ 60 KB, CSS ≤ 12 KB. Azaltma yolları:
    - `arena-ui.css` içinde yeniden yazımımla **kullanılmayan kalan 25 kural** var (≈0,8 KB gzip; benim dosyam değil): `.quest-info`, `.quest-info small`, `.quest-progress`, `.quest-progress i`, `.quest-row>.arena-button`, `.empty-slot`, `.profile-hero`, `.profile-avatar`, `.profile-avatar img`, `.profile-hero-info` (+ `.eyebrow`, `small`), `.profile-name-input`, `.avatar-picker`, `.avatar-option` (+ `.on`, `img`, `small`), `.cloud-state` (+ `small`, `.synced`, `.offline/.error`), `.file-input`, `.file-label`, `.setting-row`.
    - Savaş merkezi (7) ödül arayüzünü alırsa `rewards.ts` silinir (≈ −1,3 KB gzip JS).
    - `settings.ts` + `edit.ts` (≈ −2,7 KB gzip) `import()` ile ayrılabilir; **ama** `public/sw.js` ağ-öncelikli + çalışma anı önbelleği kullanıyor, yani ayrılan parça ilk kullanımda çevrimdışıysa yüklenemez (yedek indirme gibi güvenlik özelliği için istenmeyen). Bu yüzden yapmadım.
11. Her depo değişikliğinde açık sekme yeniden çiziliyor (küçük DOM; ölçülmedi). Sohbet kutusu ve girdiler yeniden çizimden korunur (yazı kaybolmaz).
12. **`tests/social.test.ts` sahiplik listemin dışında** (yeni, ek dosya; mevcut hiçbir dosya değişmedi). `npm test`'e girmesi için `tests/run.ts`'e `import './social.test';` eklenmeli — o dosyaya dokunmadım. Şimdilik: `npx tsx tests/social.test.ts`.

## 6. Diğer görevlerden gereken bağımlılıklar / birleştirme notları

**Önemli**
1. **7 (savaş merkezi) ↔ GÖREVLER sekmesi.** Günlük giriş/sandık/görev arayüzü şu an yalnızca bu sekmede var ve Üs ekranındaki "Görev" kısayolu (`src/screens/farm/index.ts:83`, `shell.goto('clan')`) oraya gider. 7'nin teslimi bunu kendi ekranına alırsa: `clan/index.ts`'ten `'tasks'` sekmesini, `rewards.ts`'i ve `rewardsPending` kullanımını sil; 8'in kısayolunu yeni yere yönlendir. 7 almazsa dokunma. *(Başka hesabın işini varsaymamak için silmedim.)*
2. **Kabuk sahibi (atanmamış) — `src/app/shell.ts:20`:** `{ id: 'clan', label: 'Görevler' }` → `'Klan'`. Ayrıca rozet mantığı (`shell.ts:180-182`) ödülleri `battle` sekmesine bağlıyor, `clan` hep `false`; GÖREVLER sekmesi kalacaksa `b.clan` da ödül koşuluna bağlanmalı.
3. **10 (`shared/**`):**
   - **Avatar kalıcılığı:** `shared/save.ts:112` avatarı yalnızca `isAnimal(CARD_MAP[id])` kartlarında kabul eder, aksi hâlde `'pig'`'e düşer (varsayılan da `:25`'te `'pig'`). Kanonik birlikler `isAnimal`'ı geçmeli ve varsayılan `dreadguard` olmalı; aksi hâlde avatar seçimi kalıcı olmaz.
   - Kanonik kimlikler (`dreadguard`, `veilarcher`, `sigil_mage`, `miregoblin`, `oathknight`, `bonecaller`, `plaguealchemist`, `shadeassassin`, `obsidiangolem`, `hellbrute`) `game_balance.json`'a girmeden avatar seçici hepsini "kullanılamıyor" gösterir (profilde gri yedek portre çizilir; çökme yok). Yalnızca ben değil, **tüm klan ekranı** bu kimliklere dayanır.
   - Opsiyonel: `profile.emblem` (0…`EMBLEM_COUNT`−1) eklenirse arma seçilebilir; `settings.music` / `settings.language` eklenirse ayarlara satır eklenir; `init().blocked` + `confirmNewSave` benzeri akış gelirse kabukta engelli-kayıt ekranı gerekir.
4. **Sanat (1/4/5):** şu işlevlerin adları ve imzaları korunmalı: `avatarUrl(id)`, `getCardArtUrl(id)`, `getEmblemUrl(i)` + `EMBLEM_COUNT`, `getChestUrl(type, open)`, `icon(name)` adları. Kullandığım ikon adları: `b-clanhouse friends chat quest send trash eye info warning clock check close copy edit gear crown shield star sword trophy skull flag m-arena m-raid tower bolt deck sp-lightning gold gem essence castle lock achievement download upload refresh daily chest clan`.
5. **6 (bot politikası):** Ayarlar → Hakkında'daki "Arena rakipleri BOT'tur…" paragrafı (`settings.ts`) 6'nın etiket politikasıyla çelişirse tek paragraf güncellenir.

## 7. Birleştirme kontrol listesi (kullanıcı için)

1. Zip içeriğini proje köküne kopyala (10 dosya; hiçbir mevcut dosyanın üzerine bu listenin dışında yazmaz).
2. `npx tsc --noEmit -p tsconfig.json` · `npm test` · `npx tsx tests/social.test.ts` · `npm run build` (bu sandıkta çalıştırılamadı).
3. Uygulamada sırayla bak: Klan → 4 sekme · Profil → avatar/ad düzenle · Ayarlar → yedek indir/yükle · 320 px'te kaydır.
4. §6'daki 1–3. maddeler (GÖREVLER/Üs kısayolu, sekme etiketi, `shared/save.ts` avatar kontrolü) diğer teslimlerle birlikte karara bağlanmalı.
