// Yapıların dünya birimi cinsinden yaklaşık yükseklikleri (balon/ikon yerleştirme + efekt merkezi için).
import type { BuildingKind } from '../../../shared/types';
import { BUILDING_MAP } from '../../../shared/rules/data';
import { BARRACKS_HEIGHT, CAMP_HEIGHT, CLAN_HEIGHT, KEEP_HEIGHT } from './structures-core';
import { LAB_HEIGHT, MINE_HEIGHT, VAULT_HEIGHT } from './structures-eco';
import { BOARD_HEIGHT, FENCE_HEIGHT, TOWER_HEIGHT } from './structures-def';
import { ARCHER_HEIGHT, MORTAR_HEIGHT, SHRINE_HEIGHT } from './structures-arms';

export function heightOf(kind: BuildingKind, level: number): number {
  const lv = Math.max(1, Math.min(BUILDING_MAP[kind].maxLevel, Math.floor(level) || 1));
  switch (kind) {
    case 'barn': return KEEP_HEIGHT[lv - 1];
    case 'shelter': return BARRACKS_HEIGHT[lv - 1];
    case 'camp': return CAMP_HEIGHT;
    case 'goldfield': return MINE_HEIGHT[lv - 1];
    case 'storage': return VAULT_HEIGHT[lv - 1];
    case 'lab': return LAB_HEIGHT[lv - 1];
    case 'tower': return TOWER_HEIGHT[lv - 1];
    case 'archer': return ARCHER_HEIGHT[lv - 1];
    case 'mortar': return MORTAR_HEIGHT[lv - 1];
    case 'shrine': return SHRINE_HEIGHT[lv - 1];
    case 'fence': return FENCE_HEIGHT[lv - 1];
    case 'board': return BOARD_HEIGHT;
    case 'clanhouse': return CLAN_HEIGHT;
  }
}
