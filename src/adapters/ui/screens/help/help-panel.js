// The panel of the controls help (rule 56, stable rule 37): title, optional switch between the
// sections "Riding" and "Stable", switch between keyboard and touch, the rows of the shown section
// and "Got it". It renders what `application/help-sections.js` decided and saves nothing: the
// caller gets the shown section from `onDone(section)` and does what the origin of the help says.
import { clear } from '../../dom.js';
import { choiceGroup } from '../../settings-screen.js';
import { createIcon } from '../stable/stable-icons.js';
import { HELP_MODES, rowsFor } from '../help-content.js';

/**
 * @param {object} options
 * @param {Function} options.h DOM helper
 * @param {Function} options.t translation
 * @param {string[]} options.sections the sections on offer (`ride`, `stable`)
 * @param {string} options.section the section shown first
 * @param {boolean} options.toggle show the switch between the sections
 * @param {'keyboard'|'touch'} options.mode the input type shown first
 * @param {string} options.titleKey text key of the title
 * @param {(section: string) => void} options.onDone "Got it" was pressed
 * @returns {{ el: HTMLElement, section(): string, mode(): string,
 *   controls(): { done: HTMLElement, keyboard: HTMLElement, touch: HTMLElement,
 *     sections: Record<string, HTMLElement> } }}
 */
export function createHelpPanel({ h, t, sections, section, toggle, mode, titleKey, onDone }) {
  let shownSection = section;
  let shownMode = mode;

  const keyCap = (key) => h('kbd', { class: 'keycap' }, key.labelKey ? t(key.labelKey) : key.label);

  function visual(row) {
    const parts = [];
    if (row.icons) {
      parts.push(
        h(
          'span',
          { class: 'help-icons' },
          row.icons.map((id) => createIcon(id)),
        ),
      );
    }
    if (row.keys) {
      const alternatives = row.keys.map((group) =>
        h('span', { class: 'keycap-group' }, group.map(keyCap)),
      );
      parts.push(
        ...alternatives.flatMap((group, i) =>
          i === 0 ? [group] : [h('span', { class: 'help-or', 'aria-hidden': 'true' }, '/'), group],
        ),
      );
    }
    if (row.glyphs) {
      parts.push(
        ...row.glyphs.map((glyph) =>
          h(
            'span',
            {
              class: `help-glyph help-glyph-${glyph.kind}`,
              // a symbol without a label is named for screen readers; labeled ones are read as text
              ...(glyph.nameKey
                ? { role: 'img', 'aria-label': t(glyph.nameKey) }
                : { 'aria-hidden': 'true' }),
            },
            glyph.labelKey ? t(glyph.labelKey) : glyph.symbol,
          ),
        ),
      );
    }
    return parts;
  }

  const list = h('ul', { class: 'help-list' });
  function renderList() {
    clear(list);
    list.append(
      ...rowsFor(shownMode, shownSection).map((row) =>
        h(
          'li',
          { class: 'help-row', dataset: { help: row.id } },
          h('span', { class: 'help-visual' }, visual(row)),
          h('span', { class: 'help-text' }, t(row.textKey)),
        ),
      ),
    );
  }

  const modeSwitch = choiceGroup({
    name: 'helpMode',
    label: t('help.mode'),
    value: shownMode,
    options: HELP_MODES.map((value) => ({ value, label: t(`help.mode.${value}`) })),
    onChange: (next) => {
      shownMode = next;
      renderList();
    },
  });
  modeSwitch.classList.add('help-switch');

  let sectionSwitch = null;
  if (toggle) {
    sectionSwitch = choiceGroup({
      name: 'helpSection',
      label: t('help.stable.switch'),
      value: shownSection,
      options: sections.map((value) => ({ value, label: t(`help.section.${value}`) })),
      onChange: (next) => {
        shownSection = next;
        el.dataset.helpSection = next;
        renderList();
      },
    });
    sectionSwitch.classList.add('help-switch');
  }

  const done = h(
    'button',
    { class: 'btn btn-menu', type: 'button', dataset: { action: 'help-done' } },
    t('help.done'),
  );
  done.addEventListener('click', () => onDone(shownSection));

  const el = h(
    'section',
    {
      class: 'panel panel-help',
      'aria-labelledby': 'help-title',
      dataset: { helpSection: shownSection },
    },
    h(
      'div',
      { class: 'help-head' },
      h('h2', { id: 'help-title' }, t(titleKey)),
      sectionSwitch,
      modeSwitch,
    ),
    h('div', { class: 'help-body' }, list),
    h('div', { class: 'panel-actions' }, done),
  );
  renderList();

  const option = (root, name, value) =>
    root.querySelector(`[data-name="${name}"][data-value="${value}"]`);
  // keyboard users start on the input type switch (Enter / Tab from there)
  queueMicrotask(() =>
    modeSwitch.querySelector('[aria-checked="true"]')?.focus({ preventScroll: true }),
  );

  return {
    el,
    section: () => shownSection,
    mode: () => shownMode,
    controls: () => ({
      done,
      keyboard: option(modeSwitch, 'helpMode', 'keyboard'),
      touch: option(modeSwitch, 'helpMode', 'touch'),
      sections: Object.fromEntries(
        (sectionSwitch ? sections : []).map((value) => [
          value,
          option(sectionSwitch, 'helpSection', value),
        ]),
      ),
    }),
  };
}
