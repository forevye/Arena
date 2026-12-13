// TEK BAĞLANTI NOKTASI — savaş ekranları simülasyona yalnızca bu dosyadan ulaşır.
// Bu Main sürümünde Claude 10'un gerçek, deterministik simülasyon API'si mevcuttur.
export { createArenaSim, createRaidSim, botSide, botFarm } from '../sim';
export const SIM_IS_MOCK = false;
