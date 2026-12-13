// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { registerAllStrings } from '../../i18n/index.js';
import { setLang, t } from '../../i18n.js';
import { h } from '../../dom.js';
import {
  KEYBOARD_ROWS,
  rowsFor,
  STABLE_KEYBOARD_ROWS,
  STABLE_TOUCH_ROWS,
  TOUCH_ROWS,
} from '../help-content.js';
import { createHelpPanel } from './help-panel.js';

registerAllStrings();
setLang('en');

const make = (options = {}) => {
  const onDone = vi.fn();
  const panel = createHelpPanel({
    h,
    t,
    sections: ['ride'],
    section: 'ride',
    toggle: false,
    mode: 'keyboard',
    titleKey: 'help.title',
    onDone,
    ...options,
  });
  document.body.replaceChildren(panel.el);
  return { panel, onDone };
};
const rowIds = (panel) =>
  [...panel.el.querySelectorAll('li.help-row')].map((li) => li.dataset.help);
const click = (el) => el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
const group = (panel, name) =>
  panel.el.querySelector(`[data-name="${name}"]`)?.closest('.setting-row');

describe('help panel', () => {
  it('shows the title, the rows of the section and "Got it"', () => {
    const { panel } = make();
    expect(panel.el.matches('section.panel.panel-help[data-help-section="ride"]')).toBe(true);
    expect(panel.el.querySelector('.help-head h2').textContent).toBe(t('help.title'));
    expect(rowIds(panel)).toEqual(KEYBOARD_ROWS.map((r) => r.id));
    const done = panel.el.querySelector('button.btn.btn-menu[data-action="help-done"]');
    expect(done.textContent).toBe(t('help.done'));
  });

  it('uses the title key it is given', () => {
    const { panel } = make({
      sections: ['stable'],
      section: 'stable',
      titleKey: 'help.stable.title',
    });
    expect(panel.el.querySelector('h2').textContent).toBe('Stable tips');
  });

  it('has the input type switch and no section switch without toggle', () => {
    const { panel } = make();
    expect(group(panel, 'helpMode')).not.toBeNull();
    expect(group(panel, 'helpSection') ?? null).toBeNull();
  });

  it('with toggle: a section switch before the input switch, value of `section` selected', () => {
    const { panel } = make({ sections: ['ride', 'stable'], toggle: true });
    const heads = [...panel.el.querySelectorAll('.help-head [data-name]')].map(
      (b) => b.dataset.name,
    );
    expect(heads).toEqual(['helpSection', 'helpSection', 'helpMode', 'helpMode']);
    const checked = panel.el.querySelector('[data-name="helpSection"][aria-checked="true"]');
    expect(checked.dataset.value).toBe('ride');
    expect(group(panel, 'helpSection').querySelector('.setting-label').textContent).toBe(
      'Tips for',
    );
    expect(
      [...group(panel, 'helpSection').querySelectorAll('button')].map((b) => b.textContent),
    ).toEqual(['Riding', 'Stable']);
    // both switches are option groups (rule 57): four option buttons in all
    const options = panel.el.querySelectorAll('.help-head [data-name]');
    expect(options).toHaveLength(4);
    for (const b of options) expect(b.classList.contains('btn-choice')).toBe(true);
  });

  it('starts on the given section', () => {
    const { panel } = make({ sections: ['ride', 'stable'], section: 'stable', toggle: true });
    expect(panel.section()).toBe('stable');
    expect(rowIds(panel)).toEqual(STABLE_KEYBOARD_ROWS.map((r) => r.id));
  });

  it('the stable rows show icons and, on the keyboard, key caps', () => {
    const { panel } = make({ sections: ['stable'], section: 'stable' });
    const boxes = panel.el.querySelector('[data-help="boxes"]');
    expect(boxes.querySelectorAll('.stable-icon').length).toBe(2);
    expect([...boxes.querySelectorAll('kbd.keycap')].map((k) => k.textContent)).toEqual(['←', '→']);
    expect(panel.el.querySelector('[data-help="open"] kbd').textContent).toBe('Enter');
    expect(panel.el.querySelector('[data-help="pet"] kbd')).toBeNull();
    expect(panel.el.querySelector('[data-help="pet"] .stable-icon')).not.toBeNull();
    expect(panel.el.querySelector('[data-help="ride"] .help-text').textContent).toBe(
      t('help.stable.ride'),
    );
  });

  it('switching the section changes the rows and keeps the input type', () => {
    const { panel } = make({ sections: ['ride', 'stable'], toggle: true, mode: 'touch' });
    expect(rowIds(panel)).toEqual(TOUCH_ROWS.map((r) => r.id));
    click(panel.el.querySelector('[data-name="helpSection"][data-value="stable"]'));
    expect(panel.section()).toBe('stable');
    expect(panel.mode()).toBe('touch');
    expect(panel.el.dataset.helpSection).toBe('stable');
    expect(rowIds(panel)).toEqual(STABLE_TOUCH_ROWS.map((r) => r.id));
    expect(panel.el.querySelector('kbd')).toBeNull();
    click(panel.el.querySelector('[data-name="helpMode"][data-value="keyboard"]'));
    expect(rowIds(panel)).toEqual(STABLE_KEYBOARD_ROWS.map((r) => r.id));
    click(panel.el.querySelector('[data-name="helpSection"][data-value="ride"]'));
    expect(panel.mode()).toBe('keyboard');
    expect(rowIds(panel)).toEqual(KEYBOARD_ROWS.map((r) => r.id));
  });

  it('"Got it" calls onDone with the shown section and saves nothing itself', () => {
    const { panel, onDone } = make({ sections: ['ride', 'stable'], toggle: true });
    click(panel.el.querySelector('[data-action="help-done"]'));
    expect(onDone).toHaveBeenLastCalledWith('ride');
    click(panel.el.querySelector('[data-name="helpSection"][data-value="stable"]'));
    click(panel.el.querySelector('[data-action="help-done"]'));
    expect(onDone).toHaveBeenLastCalledWith('stable');
  });

  it('lists its buttons for the caller', () => {
    const { panel } = make({ sections: ['ride', 'stable'], toggle: true });
    const controls = panel.controls();
    expect(controls.done).toBe(panel.el.querySelector('[data-action="help-done"]'));
    expect(controls.keyboard.dataset.value).toBe('keyboard');
    expect(controls.touch.dataset.value).toBe('touch');
    expect(Object.keys(controls.sections)).toEqual(['ride', 'stable']);
    expect(make().panel.controls().sections).toEqual({});
  });

  it('focuses the selected input type option when opened', async () => {
    const { panel } = make({ mode: 'touch' });
    await Promise.resolve();
    expect(document.activeElement).toBe(panel.controls().touch);
  });
});

describe('help panel: texts and rows per language, input type and section', () => {
  const caps = (panel) => [...panel.el.querySelectorAll('kbd.keycap')].map((k) => k.textContent);
  const rowTexts = (panel) =>
    [...panel.el.querySelectorAll('li.help-row')].map((li) => ({
      id: li.dataset.help,
      text: li.querySelector('.help-text').textContent,
      icons: li.querySelectorAll('.stable-icon').length,
      caps: [...li.querySelectorAll('kbd.keycap')].map((k) => k.textContent),
    }));

  for (const lang of ['en', 'de']) {
    for (const mode of ['keyboard', 'touch']) {
      for (const section of ['ride', 'stable']) {
        it(`${lang} ${mode} ${section}: every row shows its text, symbols and key caps`, () => {
          setLang(lang);
          const { panel } = make({ sections: [section], section, mode });
          const rows = rowsFor(mode, section);
          const shown = rowTexts(panel);
          expect(shown.map((r) => r.id)).toEqual(rows.map((r) => r.id));
          expect(shown.map((r) => r.text)).toEqual(rows.map((r) => t(r.textKey)));
          expect(shown.every((r) => r.text !== '')).toBe(true);
          if (section === 'stable') {
            // one symbol per stable button of the row, key caps only on the keyboard
            expect(shown.every((r) => r.icons >= 1)).toBe(true);
            expect(shown.find((r) => r.id === 'boxes').icons).toBe(2);
            expect(shown.find((r) => r.id === 'boxes').caps).toEqual(
              mode === 'keyboard' ? ['←', '→'] : [],
            );
            expect(shown.find((r) => r.id === 'open').caps).toEqual(
              mode === 'keyboard' ? ['Enter'] : [],
            );
            expect(shown.find((r) => r.id === 'items').caps).toEqual([]);
          }
          if (mode === 'touch') expect(caps(panel)).toEqual([]);
          setLang('en');
        });
      }
    }
  }

  it('de, keyboard: the rows and the key caps are exactly these', () => {
    setLang('de');
    const { panel } = make({ mode: 'keyboard' });
    expect(rowIds(panel)).toEqual([
      'faster',
      'slower',
      'steer',
      'gallop',
      'jump',
      'camera',
      'pause',
    ]);
    expect(caps(panel)).toEqual([
      'W',
      '↑',
      'S',
      '↓',
      'A',
      'D',
      '←',
      '→',
      'Shift',
      'Leertaste',
      'C',
      'Esc',
    ]);
    // switching to touch and back
    click(panel.el.querySelector('[data-name="helpMode"][data-value="touch"]'));
    expect(rowIds(panel)).toEqual(['speed', 'steer', 'gallop', 'jump', 'cameraPause']);
    expect(caps(panel)).toEqual([]);
    expect(panel.el.querySelector('.help-glyph-jump').textContent).toBe('Springen');
    click(panel.el.querySelector('[data-name="helpMode"][data-value="keyboard"]'));
    expect(caps(panel)[0]).toBe('W');
    setLang('en');
  });

  it('en: the title, "Got it" and the jump glyph of the touch controls', () => {
    setLang('en');
    const { panel } = make({ mode: 'touch' });
    expect(panel.el.querySelector('h2').textContent).toBe('Controls');
    expect(panel.el.querySelector('[data-action="help-done"]').textContent).toBe('Got it');
    expect(panel.el.querySelector('.help-glyph-jump').textContent).toBe('Jump');
  });

  it('the stable section shows the exact English texts on the keyboard', () => {
    setLang('en');
    const { panel } = make({
      sections: ['stable'],
      section: 'stable',
      mode: 'keyboard',
      titleKey: 'help.stable.title',
    });
    expect(panel.el.querySelector('h2').textContent).toBe('Stable tips');
    expect(rowIds(panel)).toEqual([
      'boxes',
      'open',
      'items',
      'orbit',
      'pet',
      'ride',
      'tackUp',
      'feedStand',
      'pasture',
      'bringIn',
      'rolling',
    ]);
    expect(panel.el.querySelector('[data-help="boxes"] .help-text').textContent).toBe(
      'Arrow buttons or arrow keys: change box',
    );
  });
});
