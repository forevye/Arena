// Ekranın sabit Türkçe metinleri ve sıralı etiket sözlükleri. Kart adı/açıklaması BURADA YOKTUR: hepsi shared verisinden gelir.
import type { RaidTargetMode, SpellFx, TargetMode } from '../../../shared/types';
import type { IconName } from '../../ui/widgets';
import type { AttackType } from './troop-api';

export const TARGET_LABEL: Record<TargetMode, string> = { nearest: 'En yakın düşman', building: 'Önce kuleler', weakest: 'En zayıf düşman' };
export const RAID_TARGET_LABEL: Record<RaidTargetMode, string> = { nearest: 'En yakın yapı', defense: 'Savunma yapıları', resource: 'Kaynak yapıları' };
export const ATTACK_LABEL: Record<AttackType, string> = { melee: 'Yakın dövüş', ranged: 'Menzilli' };

/** Büyünün ana değerinin etiketi (spellValue). `unit`: değerin yanına yazılır. */
export const SPELL_POWER: Record<SpellFx, { label: string; unit: string }> = {
  heal: { label: 'Şifa gücü', unit: '/sn' },
  lightning: { label: 'Hasar', unit: '' },
  haste: { label: 'Hız artışı', unit: '%' },
  shield: { label: 'Kalkan', unit: '' },
  poison: { label: 'Zehir hasarı', unit: '/sn' },
  freeze: { label: 'Etki gücü', unit: '' },
};

export const SPELL_ICON: Record<SpellFx, IconName> = {
  heal: 'sp-heal', lightning: 'sp-lightning', haste: 'sp-haste', shield: 'sp-shield', poison: 'sp-poison', freeze: 'sp-freeze',
};

/** "Bölge N'de açılır" yerine ek uyumu sorunu çıkarmayan biçim. */
export const unlockText = (region: number): string => `${region}. Bölge'de açılır`;
export const CHEST_TEXT = 'Sandıklardan çıkar';
