// Controls help (rule 56, stable rule 37): key caps or touch symbols with a short text. Shown once
// after the name question, again on demand from the main menu (there with the switch between
// "Riding" and "Stable") and from the pause menu. Which sections it shows and where "Got it"
// leads is decided by `application/help-sections.js`; the panel itself is `help/help-panel.js`.
import { helpSectionsFor } from '../../../application/help-sections.js';
import { nextStartScreen } from '../../../application/start-flow.js';
import { registerMenuEntry } from '../menu.js';
import { defaultHelpMode } from './help-content.js';
import { createHelpPanel } from './help/help-panel.js';

/** The origin of the help from the parameters of the screen. */
export const helpOrigin = (params) => {
  if (params?.origin === 'menu') return 'menu';
  return params?.fromPause ? 'pause' : 'firstStart';
};

/**
 * @param {object} ctx app context
 * @param {{ origin?: 'menu', fromPause?: boolean }} params origin `menu`: opened from the main
 *   menu; fromPause: opened on top of the paused ride (rule 56). The shown section and input type
 *   are local: nothing in the app changes the language while this screen is open (the settings
 *   cannot be reached from here), so there is nothing to keep across a rebuild.
 */
export function createControlsHelpScreen(ctx, params = {}) {
  const { t, h, app, store, settings, inputMode } = ctx;
  const origin = helpOrigin(params);
  const plan = helpSectionsFor(origin);

  const panel = createHelpPanel({
    h,
    t,
    sections: [...plan.sections],
    section: plan.initial,
    toggle: plan.toggle,
    mode: defaultHelpMode(inputMode.touch),
    titleKey:
      plan.sections.length === 1 && plan.initial === 'stable' ? 'help.stable.title' : 'help.title',
    onDone: (section) => {
      // "Got it" always sets the flag of the section that was shown (stable rule 37)
      settings.markHelpSectionSeen(section);
      if (plan.done === 'pause') app.pop();
      else if (plan.done === 'menu') app.go('menu');
      // the next step of the start sequence (the main menu once the name question and this help
      // are done)
      else app.go(nextStartScreen(store));
    },
  });
  return { el: panel.el, music: !params.fromPause };
}

export function registerControlsHelp(app) {
  app.register('controlsHelp', createControlsHelpScreen);
  registerMenuEntry({
    id: 'help',
    order: 45,
    labelKey: 'menu.help',
    onSelect: ({ app }) => app.go('controlsHelp', { origin: 'menu' }),
  });
}
