// Registration of the stable screen and its menu entry (STA-016a). The entry takes the place of
// "My horse" in the main menu (rule 53).
import { pendingMoveIns } from '../../../../application/stable-service.js';
import { newHorseIcon } from '../../announce-toast.js';
import { registerMenuEntry } from '../../menu.js';
import { createStableScreen } from './stable-screen.js';

export function registerStable(app) {
  app.register('stable', createStableScreen);
  registerMenuEntry({
    id: 'stable',
    order: 30,
    labelKey: 'menu.stable',
    onSelect: ({ app: current }) => current.go('stable', { entry: 'menu' }),
    // a horse waits to move in: a small mark at the entry (rule 53, STA-022b)
    mark: ({ store }) =>
      pendingMoveIns(store).length > 0
        ? { id: 'newHorse', textKey: 'menu.stableNew', icon: newHorseIcon }
        : null,
  });
}
