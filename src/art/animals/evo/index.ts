// Birim kimliği → görsel evrim tanımı. Yeni birlik eklenirse buraya da bir kayıt eklenmelidir (yoksa seviye 1 çizimi kullanılır).
import type { UnitEvo } from './types';
import { dreadguardEvo } from './dreadguard';
import { veilarcherEvo } from './veilarcher';
import { sigilMageEvo } from './sigil_mage';
import { miregoblinEvo } from './miregoblin';
import { oathknightEvo } from './oathknight';
import { bonecallerEvo } from './bonecaller';
import { plaguealchemistEvo } from './plaguealchemist';
import { shadeassassinEvo } from './shadeassassin';
import { obsidiangolemEvo } from './obsidiangolem';
import { hellbruteEvo } from './hellbrute';

export const EVOS: Readonly<Record<string, UnitEvo>> = {
  dreadguard: dreadguardEvo,
  veilarcher: veilarcherEvo,
  sigil_mage: sigilMageEvo,
  miregoblin: miregoblinEvo,
  oathknight: oathknightEvo,
  bonecaller: bonecallerEvo,
  plaguealchemist: plaguealchemistEvo,
  shadeassassin: shadeassassinEvo,
  obsidiangolem: obsidiangolemEvo,
  hellbrute: hellbruteEvo,
};
