// Registration of "Badges", the name question and "Delete progress" (SRT-005). "My horse" is gone:
// the stable screen takes its place in the menu (STA-016a).
import { registerMenuEntry, registerMenuHeader } from '../../menu.js';
import { registerSettingsSection } from '../../settings-screen.js';
import { createBadgesScreen } from './badges-screen.js';
import { createNamePromptScreen } from './name-prompt.js';
import { renderResetSection } from './reset-section.js';
import { boostIcon } from '../../boost-icon.js';
import { displayName } from '../../../../application/horse-service.js';
import { selectedHorse } from '../../../../application/stable-service.js';

export function registerProfile(app) {
  app.register('namePrompt', createNamePromptScreen);
  app.register('badges', createBadgesScreen);
  registerMenuEntry({
    id: 'badges',
    order: 40,
    labelKey: 'menu.badges',
    onSelect: ({ app }) => app.go('badges'),
  });
  registerMenuHeader(({ h, t, store }) => {
    const selected = selectedHorse(store);
    const text = t('menu.greeting', { name: displayName(selected, t(selected.nameKey)) });
    // an unused concentrate feed (R46): the symbol next to the name, so Zoe sees it before riding
    if (!selected.boost)
      return h('p', { class: 'menu-greeting', dataset: { field: 'greeting' } }, text);
    const icon = boostIcon(h, t('boost.label'));
    icon.dataset.field = 'boost';
    return h('p', { class: 'menu-greeting', dataset: { field: 'greeting' } }, text, icon);
  });
  registerSettingsSection({ id: 'reset', order: 90, render: renderResetSection });
}
