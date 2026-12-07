// Registration of the stable screen and its menu entry (STA-016a). The entry takes the place of
// "My horse" in the main menu (rule 53).
import { registerMenuEntry } from '../../menu.js';
import { createStableScreen } from './stable-screen.js';

export function registerStable(app) {
  app.register('stable', createStableScreen);
  registerMenuEntry({
    id: 'stable',
    order: 30,
    labelKey: 'menu.stable',
    onSelect: ({ app: current }) => current.go('stable', { entry: 'menu' }),
  });
}
