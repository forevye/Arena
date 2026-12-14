// Tüm ekran modüllerini kabuğa kaydeder.
import { register as farm } from '../screens/farm';
import { register as battle } from '../screens/battle';
import { register as cards } from '../screens/cards';
import { register as clan } from '../screens/clan';
import { register as profile } from '../screens/profile';
import { registerBattle as registerBattleLaunch } from './battle-launch';

import { register as garden } from '../screens/garden';
import { register as market } from '../screens/market';
import { register as world } from '../screens/world';

export function registerScreens(): void { garden(); market(); world(); farm(); battle(); cards(); clan(); profile(); registerBattleLaunch(); }
