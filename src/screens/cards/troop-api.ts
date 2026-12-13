// Kart ekranının birlik API adaptörü. Ana proje v2 sözleşmesini zaten uyguladığı için
// doğrudan kanonik shared API'lerini yeniden dışa aktarır; eski hayvan takma adlarına dayanmaz.
import type { TroopDef, AttackType } from '../../../shared/types';
import { MAX_TROOPS, isTroop } from '../../../shared/rules/data';
import { troopStats } from '../../../shared/rules/cards';

export type TroopCard = TroopDef;
export type { AttackType };
export { MAX_TROOPS, isTroop, troopStats };

export function attackTypeOf(def: TroopCard): AttackType {
  return def.attackType;
}
