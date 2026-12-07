// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { registerAllStrings } from './i18n/index.js';
import { setLang } from './i18n.js';
import { createGraphicsLostOverlay } from './graphics-lost-overlay.js';

beforeEach(() => {
  registerAllStrings();
  setLang('de');
  document.body.replaceChildren();
});

const make = () => {
  const layer = document.createElement('div');
  document.body.append(layer);
  const onReload = vi.fn();
  const overlay = createGraphicsLostOverlay({ layer, onReload });
  return { layer, overlay, onReload };
};

describe('createGraphicsLostOverlay', () => {
  it('is hidden at first', () => {
    const { overlay } = make();
    expect(overlay.shown).toBe(false);
    expect(overlay.el.hidden).toBe(true);
  });

  it('shows the note that the picture is back soon, without a reload button', () => {
    const { overlay } = make();
    overlay.show();
    expect(overlay.shown).toBe(true);
    expect(overlay.el.hidden).toBe(false);
    expect(overlay.el.textContent).toContain('Die Grafik ist kurz weg');
    expect(overlay.el.querySelector('[data-action="reload"]').hidden).toBe(true);
  });

  it('adds the hint to lower the graphics only when asked', () => {
    const { overlay } = make();
    overlay.show({ hint: false });
    expect(overlay.el.querySelector('[data-note="graphics-hint"]').hidden).toBe(true);
    overlay.show({ hint: true });
    expect(overlay.el.querySelector('[data-note="graphics-hint"]').hidden).toBe(false);
    expect(overlay.el.querySelector('[data-note="graphics-hint"]').textContent).toContain(
      'niedriger',
    );
  });

  it('asks for a reload when the picture does not come back, with a working button', () => {
    const { overlay, onReload } = make();
    overlay.show();
    overlay.showReload();
    expect(overlay.el.textContent).toContain('Bitte lade die Seite neu');
    const button = overlay.el.querySelector('[data-action="reload"]');
    expect(button.hidden).toBe(false);
    button.click();
    expect(onReload).toHaveBeenCalledTimes(1);
  });

  it('shows the reload request at once for a failure (no picture to wait for)', () => {
    const { overlay } = make();
    overlay.showReload();
    expect(overlay.shown).toBe(true);
    expect(overlay.el.querySelector('[data-action="reload"]').hidden).toBe(false);
  });

  it('hide removes the overlay and resets the reload state', () => {
    const { overlay } = make();
    overlay.showReload();
    overlay.hide();
    expect(overlay.shown).toBe(false);
    overlay.show();
    expect(overlay.el.querySelector('[data-action="reload"]').hidden).toBe(true);
    expect(overlay.el.textContent).toContain('Die Grafik ist kurz weg');
  });

  it('follows the language', () => {
    const { overlay } = make();
    overlay.show();
    setLang('en');
    overlay.relabel();
    expect(overlay.el.textContent).not.toContain('Die Grafik');
    expect(overlay.el.querySelector('[data-action="reload"]').textContent).toBe('Reload');
  });

  it('dispose removes the element', () => {
    const { overlay, layer } = make();
    overlay.dispose();
    expect(layer.children).toHaveLength(0);
  });
});
