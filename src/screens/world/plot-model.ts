// ARSA PANELİ MODELİ — DOM'suz, `npm test` ile Node'da sınanır.
// Üs ekranı ve Dünya haritası AYNI paneli kullanır: bir parsele dokununca ne gösterileceği ve hangi eylemlerin
// açılacağı yalnızca burada kararlaştırılır. Fiyat daima `landClaimView()` (= `canClaimLand()`) sonucundan gelir.
//
// Etkileşim modeli (talimat §4.1):
//   boş + bitişik  → "Satın Al"          boş + bitişik değil → kilit açıklaması
//   senin arsan    → "Geliştir" / "İncele"
//   rakip (BOT)    → "Rakibi Görüntüle" / "Saldır"
// Bir panelde en çok BİR başlık, BİR açıklama ve İKİ eylem bulunur (talimat §1.2).
import type { SaveData } from '../../../shared/types';
import type { WorldPlot } from '../../../shared/contract/v3';
import { LAND_DEVELOPMENTS, canAttack, landClaimView, landFrontier, nearestBuyableLand, type LandClaimView } from '../../../shared/world';
import { canShowAttack, rebuildLeftMs } from './layout';
import { fmtDur, fmtNum } from '../../ui/format';

export type PlotActionId = 'buy' | 'develop' | 'inspect' | 'attack' | 'home' | 'goBuyable';
export type PlotActionKind = 'primary' | 'neutral' | 'danger';
export interface PlotAction { id: PlotActionId; label: string; kind: PlotActionKind; disabled?: boolean }
export interface PlotPrice { cost: number; missing: number; affordable: boolean }
export interface PlotPanelModel {
  title: string;
  /** Başlığın yanındaki küçük etiketler (ör. BOT, SENİN, Sv 4, kupa). */
  tags: string[];
  description: string;
  price?: PlotPrice;
  /** Tek satırlık durum notu; `bad` ise uyarı rengi. */
  note?: { text: string; bad: boolean };
  /** En çok 2 eylem. */
  actions: PlotAction[];
}

/** Eksik altın metni: "150 altın eksik". Tam olduğunda boş döner. */
export const missingGoldText = (missing: number): string => missing > 0 ? `${fmtNum(missing)} altın eksik` : '';

export function plotPanelModel(save: SaveData, plot: WorldPlot, now: number): PlotPanelModel {
  switch (plot.kind) {
    case 'empty': return emptyModel(landClaimView(save, plot.id), nearestBuyableLand(save, plot.gx, plot.gy) !== null);
    case 'land': {
      const def = LAND_DEVELOPMENTS.find(d => d.id === plot.development);
      return {
        title: 'Senin Toprağın', tags: ['SENİN'],
        description: def ? `${def.icon} ${def.name}: ${def.description}` : 'Boş ve düzenlenebilir arsa. Tarla, mera, atölye, depo veya kasaba alanı kurabilirsin.',
        actions: def
          ? [{ id: 'inspect', label: 'İncele', kind: 'neutral' }]
          : [{ id: 'develop', label: 'Geliştir', kind: 'primary' }, { id: 'inspect', label: 'İncele', kind: 'neutral' }],
      };
    }
    case 'me':
      return {
        title: plot.name || 'Hisarım', tags: ['SEN', `Sv ${plot.level}`],
        description: 'Senin hisarın. Çevrendeki boş arsaları satın alarak üssünü genişlet.',
        actions: [{ id: 'home', label: 'Üssüme Git', kind: 'primary' }, { id: 'inspect', label: 'İncele', kind: 'neutral' }],
      };
    case 'bot': {
      const can = canAttack(save, plot.id, now), left = rebuildLeftMs(plot, now);
      const note = !can.ok ? { text: can.reason ?? 'Şu an saldıramazsın.', bad: true } : left > 0 ? { text: `Yeniden inşa ediliyor: ${fmtDur(left / 1000)}`, bad: false } : undefined;
      return {
        title: plot.name || 'Rakip', tags: ['BOT', `Sv ${plot.level}`, `🏆 ${fmtNum(plot.trophies)}`],
        description: 'Rakip üssü. Gerçek oyuncu değil, BOT ülkesidir.',
        note,
        actions: canShowAttack(plot)
          ? [{ id: 'inspect', label: 'Rakibi Görüntüle', kind: 'neutral' }, { id: 'attack', label: 'Saldır', kind: 'danger', disabled: !can.ok }]
          : [{ id: 'inspect', label: 'Rakibi Görüntüle', kind: 'neutral' }],
      };
    }
  }
}

function emptyModel(v: LandClaimView, hasBuyable: boolean): PlotPanelModel {
  if (v.state === 'buyable' || v.state === 'poor') {
    const cost = v.cost ?? 0, missing = v.missing ?? 0, affordable = v.state === 'buyable';
    return {
      title: 'Yeni Arsa', tags: [],
      description: 'Üssünü genişletmek için bu araziyi satın al.',
      price: { cost, missing, affordable },
      note: affordable ? undefined : { text: missingGoldText(missing), bad: true },
      actions: [{ id: 'buy', label: 'Satın Al', kind: 'primary', disabled: !affordable }],
    };
  }
  if (v.state === 'limit') return { title: 'Arazi Sınırı', tags: [], description: v.reason ?? 'Kayıtlı arazi sınırına ulaştın.', actions: [] };
  if (v.state === 'locked') {
    return {
      title: 'Kilitli Arsa', tags: [],
      description: 'Bu arsa kendi toprağına bitişik değil. Önce bitişik bir arsa satın almalısın.',
      actions: hasBuyable ? [{ id: 'goBuyable', label: 'Satın Alınabilir Arsaya Git', kind: 'neutral' }] : [],
    };
  }
  return { title: 'Arsa', tags: [], description: v.reason ?? 'Bu arsa satın alınamaz.', actions: [] };
}

/**
 * Çizim için: satın alınabilir parsel kimlikleri → fiyat ve yeterlilik. Fiyat `landClaimView()` (= `canClaimLand()`)
 * sonucundan alınır; ekrandaki etiket ile gerçekte kesilen altın aynı kaynaktan gelir. Tüm komşu parsellerin fiyatı aynıdır.
 */
export function buyableMap(save: SaveData): Map<string, { price: number; affordable: boolean }> {
  const map = new Map<string, { price: number; affordable: boolean }>();
  const ids = landFrontier(save);
  if (!ids.length) return map;
  const v = landClaimView(save, ids[0]);
  if (v.cost === undefined) return map;          // sınır dolu vb.: hiçbiri satın alınamaz
  const entry = { price: v.cost, affordable: v.state === 'buyable' };
  for (const id of ids) map.set(id, entry);
  return map;
}
