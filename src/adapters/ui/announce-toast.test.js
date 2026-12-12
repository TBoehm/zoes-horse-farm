// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  newHorseIcon,
  setToastArea,
  showAnnounceToast,
  showBoostToast,
  showNewHorseToast,
  stackOffsets,
  toastGap,
  toastSlots,
} from './announce-toast.js';
import { h } from './dom.js';
import { registerStrings, setLang } from './i18n.js';
import stableStrings from './i18n/stable.js';
import { hueOf } from './screens/stable/stable-icons.js';

registerStrings(stableStrings);

describe('announce toast stacking', () => {
  it('shows every toast in its own slot while there is room', () => {
    expect(toastSlots(2, 3)).toEqual([
      { index: 0, visible: true },
      { index: 1, visible: true },
    ]);
  });

  it('keeps toasts beyond the limit waiting (hidden) until a slot is free', () => {
    expect(toastSlots(4, 2).map((s) => s.visible)).toEqual([true, true, false, false]);
  });

  it('closes the gap when a toast is gone: the rest moves down by recomputing', () => {
    expect(toastSlots(1, 2)).toEqual([{ index: 0, visible: true }]);
    expect(toastSlots(0, 2)).toEqual([]);
  });
});

describe('announce toast stack offsets', () => {
  it('puts each toast above the previous ones, with a small gap', () => {
    expect(stackOffsets([44, 44, 60], 6)).toEqual([0, 50, 100]);
  });

  it('is empty without toasts', () => {
    expect(stackOffsets([])).toEqual([]);
  });

  it('starts at the base offset when one is given', () => {
    expect(stackOffsets([44, 44], 6, 20)).toEqual([20, 70]);
  });
});

describe('announce toast placement between the touch controls', () => {
  it('is centred in the gap and limited to its width minus the margins', () => {
    // joystick ends at 154, the buttons start at 370 (568 px wide phone)
    expect(toastGap(154, 370, { margin: 8, minWidth: 100 })).toEqual({ x: 262, maxWidth: 200 });
  });

  it('never gets narrower than the minimum width', () => {
    expect(toastGap(200, 260, { margin: 8, minWidth: 120 }).maxWidth).toBe(120);
  });
});

describe('announce toast (DOM)', () => {
  let layer;
  beforeEach(() => {
    vi.useFakeTimers();
    setLang('de');
    layer = h('div');
    document.body.append(layer);
  });
  afterEach(() => {
    setToastArea(layer, null);
    layer.remove();
    vi.useRealTimers();
  });

  it('shows an element with the badge-toast class, role status, data-toast, icon and text', () => {
    const icon = h('span', { class: 'probe' }, '*');
    const el = showAnnounceToast(layer, { id: 'probe', icon, text: 'Hello' });
    expect(el.className).toContain('badge-toast');
    expect(el.getAttribute('role')).toBe('status');
    expect(el.dataset.toast).toBe('probe');
    expect(el.querySelector('.probe')).not.toBeNull();
    expect(el.textContent).toContain('Hello');
  });

  it('removes the toast after the duration', () => {
    const el = showAnnounceToast(layer, { id: 'probe', icon: null, text: 'Hello' }, 1000);
    expect(layer.contains(el)).toBe(true);
    vi.advanceTimersByTime(1001);
    expect(layer.contains(el)).toBe(false);
  });

  it('the new-horse toast says the announcement text and carries no name or box number', () => {
    const el = showNewHorseToast(layer);
    expect(el.dataset.toast).toBe('newHorse');
    expect(el.textContent).toContain('Ein neues Pferd zieht in deinen Stall ein!');
    expect(el.textContent).not.toMatch(/\d/);
    expect(el.querySelector('svg')).not.toBeNull();
  });

  it('the new-horse icon is an inline SVG for assistive tech hidden, without a red tone', () => {
    const icon = newHorseIcon(h);
    expect(icon.getAttribute('aria-hidden')).toBe('true');
    const colors = icon.innerHTML.match(/#[0-9a-f]{6}/gi) ?? [];
    expect(colors.length).toBeGreaterThan(0);
    for (const color of colors) {
      const { hue, saturation } = hueOf(color.toLowerCase());
      const red = (hue < 20 || hue > 340) && saturation > 0.4;
      expect(red, color).toBe(false);
    }
  });

  it('a toast area function places the toast: centre, maximum width and bottom offset', () => {
    setToastArea(layer, () => ({ x: 400, maxWidth: 300, bottom: 90 }));
    const el = showNewHorseToast(layer);
    expect(el.style.getPropertyValue('--toast-x')).toBe('400px');
    expect(el.style.getPropertyValue('--toast-max-w')).toBe('300px');
    expect(el.style.getPropertyValue('--toast-bottom')).toBe('90px');
  });

  it('removing the area function returns to the default placement', () => {
    setToastArea(layer, () => ({ x: 400, maxWidth: 300, bottom: 90 }));
    setToastArea(layer, null);
    const el = showNewHorseToast(layer);
    expect(el.style.getPropertyValue('--toast-x')).toBe('');
    expect(el.style.getPropertyValue('--toast-bottom')).toBe('0px');
  });

  // STA-022b#7/#16: on a low screen (phone) one toast at a time; a toast that fades out keeps its
  // place until it is gone, so that two texts never lie on top of each other
  describe('on a low screen', () => {
    let height;
    beforeEach(() => {
      height = window.innerHeight;
      window.innerHeight = 400;
    });
    afterEach(() => {
      window.innerHeight = height;
    });

    it('shows one toast; the next one waits until the first is gone', () => {
      const first = showAnnounceToast(layer, { id: 'a', icon: null, text: 'A' }, 3200);
      const second = showAnnounceToast(layer, { id: 'b', icon: null, text: 'B' }, 3200);
      expect(first.hidden).toBe(false);
      expect(second.hidden).toBe(true);
      vi.advanceTimersByTime(2900); // the first one fades out
      expect(first.classList.contains('is-leaving')).toBe(true);
      expect(second.hidden).toBe(true);
      vi.advanceTimersByTime(400); // the first one is gone
      expect(layer.contains(first)).toBe(false);
      expect(second.hidden).toBe(false);
    });
  });

  it('on a tall screen the others do not move up into a toast that fades out', () => {
    window.innerHeight = 768;
    const first = showAnnounceToast(layer, { id: 'a', icon: null, text: 'A' }, 3200);
    const second = showAnnounceToast(layer, { id: 'b', icon: null, text: 'B' }, 3200);
    const before = second.style.getPropertyValue('--toast-bottom');
    vi.advanceTimersByTime(2900);
    expect(first.classList.contains('is-leaving')).toBe(true);
    expect(second.style.getPropertyValue('--toast-bottom')).toBe(before);
  });
});

describe('boost toast (R47)', () => {
  beforeEach(() => setLang('en'));

  it('says that the horse is full of energy, with its name, and carries the symbol', () => {
    const layer = document.createElement('div');
    document.body.append(layer);
    const el = showBoostToast(layer, 'Blitz');
    expect(el.dataset.toast).toBe('boost');
    expect(el.textContent).toBe('Blitz is full of energy today!');
    expect(el.getAttribute('role')).toBe('status');
    expect(el.querySelector('.boost-icon svg')).not.toBeNull();
    setLang('de');
    expect(showBoostToast(layer, 'Blitz').textContent).toBe('Blitz ist heute voller Schwung!');
    layer.remove();
  });
});
