// Evrim efektleri için kalite ölçeği: düşük kalite modunda parçacıklar kapanır, ışımalar azalır.
import { perfTier } from '../../../app/perf';

/** 0 = efekt yok (düşük kalite), 0.6 = orta, 1 = yüksek. */
export function fxScale(): number {
  const t = perfTier();
  return t === 'low' ? 0 : t === 'medium' ? 0.6 : 1;
}
