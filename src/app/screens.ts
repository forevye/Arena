// Tüm ekran modüllerini kabuğa kaydeder.
import { register as farm } from '../screens/farm';
import { register as battle } from '../screens/battle';
import { register as cards } from '../screens/cards';
import { register as clan } from '../screens/clan';
import { register as profile } from '../screens/profile';
import { registerBattle as registerBattleLaunch } from './battle-launch';

export function registerScreens(): void { farm(); battle(); cards(); clan(); profile(); registerBattleLaunch(); }
