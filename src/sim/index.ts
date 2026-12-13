// Savaş simülasyonunun dış API'si: ekranlar yalnızca buradan içe aktarır. DOM/Canvas yok.
export * from './types';
export { createArenaSim } from './arena';
export { createRaidSim } from './raid';
export { botSide, generateOpponents, botFarm } from './bots';
