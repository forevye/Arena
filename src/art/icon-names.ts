// Arayüz ikonlarının TAM listesi. Her ad src/art/icons.ts içinde bir SVG olarak bulunmak zorundadır.
// Arayüz kodu yalnızca bu adları kullanır (derleyici yanlış adı yakalar).
export const ICON_NAMES = [
  // kaynak ve istatistik
  'gold', 'gem', 'essence', 'trophy', 'star', 'star-empty', 'xp', 'heart', 'sword', 'shield', 'bolt', 'energy',
  'clock', 'hourglass', 'lock', 'check', 'cross', 'plus', 'minus', 'info', 'warning', 'bell', 'paw', 'crown', 'skull',
  // alt gezinme
  'tab-farm', 'tab-battle', 'tab-cards', 'tab-clan', 'tab-profile', 'tab-world',
  // eylemler
  'build', 'hammer', 'upgrade', 'collect', 'move', 'rotate', 'trash', 'speed', 'play', 'pause', 'flag',
  'refresh', 'share', 'copy', 'edit', 'search', 'filter', 'sort', 'back', 'close', 'chevron-right', 'chevron-down', 'gear',
  'sound', 'sound-off', 'vibrate', 'download', 'upload', 'send', 'eye', 'target',
  // oyun
  'chest', 'daily', 'quest', 'achievement', 'friends', 'chat', 'clan', 'tower', 'castle', 'deck', 'army', 'shop', 'bot', 'home',
  // modlar
  'm-arena', 'm-raid', 'm-test',
  // binalar
  'b-barn', 'b-shelter', 'b-camp', 'b-goldfield', 'b-storage', 'b-lab', 'b-tower', 'b-archer', 'b-mortar', 'b-shrine', 'b-fence', 'b-board', 'b-clanhouse',
  // büyüler
  'sp-heal', 'sp-lightning', 'sp-haste', 'sp-shield', 'sp-poison', 'sp-freeze',
  // nadirlik
  'r-normal', 'r-ender', 'r-destansi', 'r-efsanevi', 'r-ozel',
] as const;

export type IconName = typeof ICON_NAMES[number];
