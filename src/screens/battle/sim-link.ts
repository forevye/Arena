// Savaş merkezi, Claude 10'un gerçek ve deterministik rakip üreticisini kullanır.
// Bu modül yalnızca rakip listesi/hisar önizlemesi ilk açıldığında yüklenen raid parçasından içe alınır.
import { botFarm, generateOpponents } from '../../sim';
import type { BotFarmSave, BuildingInst, SaveData } from '../../../shared/types';
import type { Rng } from '../../../shared/rng';

export interface SimApi {
  generateOpponents(save: SaveData, now: number, rng: Rng): BotFarmSave[];
  botFarm(farm: BotFarmSave): { buildings: BuildingInst[]; lootable: number };
}

const api: SimApi = { generateOpponents, botFarm };
let cached: Promise<SimApi> | null = null;

/** Gerçek simülasyon API'si derleme zamanında doğrulanır; kalıcı mock veya opsiyonel glob yoktur. */
export const simPresent = (): boolean => true;

export function loadSim(): Promise<SimApi> {
  cached ??= Promise.resolve(api);
  return cached;
}
