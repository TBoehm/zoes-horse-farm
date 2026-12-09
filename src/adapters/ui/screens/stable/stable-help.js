// The tips of the stable (STA-023, stable rule 37): the "?" button in the kept place of the aisle
// and the close view, and the view `help` with the section "Stable" of the controls help. The
// screen asks it whether the tips were seen (fact of the flow), gives it the kept place of the
// button (`mountButton`), the place for the view of the tips (`open` in the view `help`) and
// passes the effect `markHelpSeen`; `close()` ends the view `help` (the screen clears the place).
// Which section is shown comes from `application/help-sections.js`, the panel from
// `screens/help/help-panel.js`. "Got it" only tells the flow (`helpDone`); the flag is saved by the
// effect `markHelpSeen` of the flow.
import { helpSectionsFor } from '../../../../application/help-sections.js';
import { onLangChange } from '../../i18n.js';
import { defaultHelpMode } from '../help-content.js';
import { createHelpPanel } from '../help/help-panel.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

/** A ring in the colour of the text, decorative (the name of the button is its aria-label). */
function ringSymbol() {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'stable-help-ring');
  svg.setAttribute('aria-hidden', 'true');
  const ring = document.createElementNS(SVG_NS, 'circle');
  for (const [name, value] of Object.entries({
    cx: 12,
    cy: 12,
    r: 10,
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': 1.8,
  })) {
    ring.setAttribute(name, String(value));
  }
  svg.append(ring);
  return svg;
}

/** @param {object} deps flow, settings, t, h, inputMode */
export function createStableHelp(deps) {
  let button = null; // the entry of the "?" button
  let offButtonLang = null;
  let view = null; // { wrap, entries, offLang, panel } while the view `help` is open

  const nameButton = () => {
    const text = deps.t('help.stable.open');
    button?.el.setAttribute('aria-label', text);
    if (button) button.el.title = text;
  };

  function build(slot, previous) {
    const plan = helpSectionsFor('stable');
    const panel = createHelpPanel({
      h: deps.h,
      t: deps.t,
      sections: [...plan.sections],
      section: previous?.section() ?? plan.initial,
      toggle: plan.toggle,
      mode: previous?.mode() ?? defaultHelpMode(deps.inputMode?.touch === true),
      titleKey: 'help.stable.title',
      onDone: () => deps.flow.send({ type: 'helpDone' }),
    });
    const wrap = deps.h('div', { class: 'stable-help' }, panel.el);
    slot.el.append(wrap);
    const controls = panel.controls();
    const entries = [
      slot.register('helpDone', controls.done),
      slot.register('helpKeyboard', controls.keyboard),
      slot.register('helpTouch', controls.touch),
    ];
    return { wrap, entries, panel };
  }

  function teardown() {
    if (view === null) return;
    for (const entry of view.entries) entry.remove();
    view.wrap.remove();
    view = null;
  }

  return {
    helpSeen: () => deps.settings.get().stableHelpSeen === true,

    mountButton(slot) {
      button?.remove();
      offButtonLang?.();
      button = slot.add({
        id: 'help',
        icon: null,
        labelKey: 'help.stable.button',
        variant: 'help',
        onTap: () => deps.flow.send({ type: 'helpOpen' }),
      });
      // the symbol of this button is a ring around the "?" (drawn here: stable-icons.js is not ours)
      button.el.prepend(ringSymbol());
      nameButton();
      offButtonLang = onLangChange(nameButton);
    },

    open(slot) {
      this.close();
      view = { ...build(slot, null), slot };
      view.offLang = onLangChange(() => {
        // the texts are built once: build the panel again with the same section and input type
        const { slot: place, panel } = view;
        const offLang = view.offLang;
        teardown();
        view = { ...build(place, panel), slot: place, offLang };
      });
    },

    close() {
      if (view === null) return;
      view.offLang();
      teardown();
    },

    markHelpSeen() {
      deps.settings.markHelpSectionSeen('stable');
    },

    dispose() {
      this.close();
      offButtonLang?.();
      offButtonLang = null;
      button?.remove();
      button = null;
    },
  };
}
