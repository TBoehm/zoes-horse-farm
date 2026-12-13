// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { registerAllStrings } from '../../i18n/index.js';
import { setLang, t } from '../../i18n.js';
import { h } from '../../dom.js';
import { createButtonRegistry, createButtonSlot } from './stable-hud.js';
import { createStableHelp } from './stable-help.js';

beforeEach(() => {
  registerAllStrings();
  setLang('en');
  document.body.replaceChildren();
});

function setup({ stableHelpSeen = false, touch = false } = {}) {
  const flags = { stableHelpSeen };
  const settings = {
    get: () => ({ ...flags }),
    markHelpSectionSeen: vi.fn((section) => {
      if (section === 'stable') flags.stableHelpSeen = true;
    }),
  };
  const flow = { state: () => ({ view: 'help' }), send: vi.fn() };
  const registry = createButtonRegistry();
  const helpEl = h('div', { class: 'stable-slot' });
  const tipsEl = h('div', { class: 'stable-slot' });
  document.body.append(helpEl, tipsEl);
  const helpSlot = createButtonSlot(helpEl, registry);
  const tipsSlot = createButtonSlot(tipsEl, registry);
  const app = { go: vi.fn(), push: vi.fn(), pop: vi.fn() };
  const help = createStableHelp({ flow, settings, t, h, app, inputMode: { touch } });
  const ids = () => registry.list().map((e) => e.id);
  return { help, flow, settings, app, registry, helpSlot, tipsSlot, tipsEl, helpEl, ids };
}
const click = (el) => el.dispatchEvent(new MouseEvent('click', { bubbles: true }));

describe('stable help: the seen flag', () => {
  it('reads stableHelpSeen from the settings', () => {
    expect(setup({ stableHelpSeen: false }).help.helpSeen()).toBe(false);
    expect(setup({ stableHelpSeen: true }).help.helpSeen()).toBe(true);
  });

  it('markHelpSeen sets only the stable section flag', () => {
    const { help, settings } = setup();
    help.markHelpSeen();
    expect(settings.markHelpSectionSeen).toHaveBeenCalledTimes(1);
    expect(settings.markHelpSectionSeen).toHaveBeenCalledWith('stable');
    expect(help.helpSeen()).toBe(true);
  });
});

describe('stable help: the "?" button', () => {
  it('sits in the kept place with the id "help" and a name', () => {
    const { help, helpSlot, helpEl, ids } = setup();
    help.mountButton(helpSlot);
    expect(ids()).toEqual(['help']);
    const button = helpEl.querySelector('[data-stable-button="help"]');
    expect(button.textContent).toBe('?');
    expect(button.getAttribute('aria-label')).toBe('Show stable tips');
    expect(button.title).toBe('Show stable tips');
    expect(button.classList.contains('stable-btn-help')).toBe(true);
  });

  it('has a drawn ring as its symbol and "?" as its label (every stable button has both)', () => {
    const { help, helpSlot, helpEl } = setup();
    help.mountButton(helpSlot);
    const button = helpEl.querySelector('button');
    expect(button.querySelector('svg')).not.toBeNull();
    expect(
      button.querySelector('[aria-hidden="true"] svg, svg[aria-hidden="true"]'),
    ).not.toBeNull();
    expect(button.querySelector('.stable-btn-label').textContent).toBe('?');
  });

  it('a tap sends helpOpen', () => {
    const { help, helpSlot, helpEl, flow } = setup();
    help.mountButton(helpSlot);
    click(helpEl.querySelector('button'));
    expect(flow.send).toHaveBeenCalledWith({ type: 'helpOpen' });
  });

  it('the name follows the language', () => {
    const { help, helpSlot, helpEl } = setup();
    help.mountButton(helpSlot);
    setLang('de');
    const button = helpEl.querySelector('button');
    expect(button.getAttribute('aria-label')).toBe('Stall-Tipps zeigen');
    expect(button.title).toBe('Stall-Tipps zeigen');
    help.dispose();
  });
});

describe('stable help: the view of the tips', () => {
  it('opens only the stable section, no section switch, with the veil', () => {
    const { help, tipsSlot, tipsEl } = setup();
    help.open(tipsSlot);
    const veil = tipsEl.querySelector('.stable-help');
    expect(veil).not.toBeNull();
    const panel = veil.querySelector('.panel-help');
    expect(panel.dataset.helpSection).toBe('stable');
    expect(panel.querySelector('h2').textContent).toBe('Stable tips');
    expect(panel.querySelector('[data-name="helpSection"]')).toBeNull();
    expect([...panel.querySelectorAll('li')].map((li) => li.dataset.help)).toEqual([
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
  });

  it('preselects the input type of the device', () => {
    for (const [touch, mode] of [
      [false, 'keyboard'],
      [true, 'touch'],
    ]) {
      const { help, tipsSlot, tipsEl } = setup({ touch });
      help.open(tipsSlot);
      expect(
        tipsEl.querySelector('[data-name="helpMode"][aria-checked="true"]').dataset.value,
      ).toBe(mode);
      help.dispose();
    }
  });

  it('lists "Got it" and the two input types under their ids', () => {
    const { help, tipsSlot, ids, registry } = setup();
    help.open(tipsSlot);
    expect(ids()).toEqual(['helpDone', 'helpKeyboard', 'helpTouch']);
    expect(registry.list().find((e) => e.id === 'helpDone').el.textContent).toBe('Got it');
  });

  it('"Got it" sends helpDone and saves nothing itself', () => {
    const { help, tipsSlot, flow, settings, tipsEl } = setup();
    help.open(tipsSlot);
    click(tipsEl.querySelector('[data-action="help-done"]'));
    expect(flow.send).toHaveBeenCalledWith({ type: 'helpDone' });
    expect(settings.markHelpSectionSeen).not.toHaveBeenCalled();
  });

  it('opening, "Got it" and closing never change the app screen, so its ambience stays', () => {
    const { help, tipsSlot, tipsEl, app } = setup();
    help.open(tipsSlot);
    click(tipsEl.querySelector('[data-action="help-done"]'));
    help.close();
    expect(app.go).not.toHaveBeenCalled();
    expect(app.push).not.toHaveBeenCalled();
    expect(app.pop).not.toHaveBeenCalled();
  });

  it('a language change rebuilds the panel and keeps the input type', () => {
    const { help, tipsSlot, tipsEl, ids } = setup();
    help.open(tipsSlot);
    click(tipsEl.querySelector('[data-name="helpMode"][data-value="touch"]'));
    setLang('de');
    expect(tipsEl.querySelectorAll('.stable-help').length).toBe(1);
    expect(tipsEl.querySelector('h2').textContent).toBe('Tipps für den Stall');
    expect(tipsEl.querySelector('[data-name="helpMode"][aria-checked="true"]').dataset.value).toBe(
      'touch',
    );
    expect(tipsEl.querySelector('kbd')).toBeNull();
    expect(ids()).toEqual(['helpDone', 'helpKeyboard', 'helpTouch']);
    help.dispose();
  });

  it('close removes the view and its ids, and the language no longer rebuilds it', () => {
    const { help, tipsSlot, tipsEl, ids } = setup();
    help.open(tipsSlot);
    help.close();
    expect(tipsEl.querySelector('.stable-help')).toBeNull();
    expect(ids()).toEqual([]);
    setLang('de');
    expect(tipsEl.querySelector('.stable-help')).toBeNull();
    help.close();
  });

  it('dispose closes the view and removes the button', () => {
    const { help, helpSlot, tipsSlot, tipsEl, ids, helpEl } = setup();
    help.mountButton(helpSlot);
    help.open(tipsSlot);
    help.dispose();
    expect(tipsEl.querySelector('.stable-help')).toBeNull();
    expect(helpEl.querySelector('button')).toBeNull();
    expect(ids()).toEqual([]);
    setLang('de');
    expect(tipsEl.querySelector('.stable-help')).toBeNull();
  });
});
