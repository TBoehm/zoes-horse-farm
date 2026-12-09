// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { registerAllStrings } from './i18n/index.js';
import { setLang } from './i18n.js';
import { installRotateNotice } from './notices.js';

registerAllStrings();

function setup({ touch = true, width = 900, height = 420 } = {}) {
  const listeners = {};
  const win = {
    innerWidth: width,
    innerHeight: height,
    addEventListener: (type, fn) => (listeners[type] = fn),
  };
  const modeListeners = [];
  const inputMode = {
    touch,
    onChange: (fn) => modeListeners.push(fn),
  };
  const layer = document.createElement('div');
  const onBlockedChange = vi.fn();
  const notice = installRotateNotice({ layer, inputMode, win, onBlockedChange });
  const el = layer.querySelector('[data-notice="rotate"]');
  const resize = (w, h) => {
    win.innerWidth = w;
    win.innerHeight = h;
    listeners.resize();
  };
  return { el, notice, resize, onBlockedChange, inputMode, modeListeners };
}

beforeEach(() => {
  setLang('en');
  document.documentElement.classList.remove('rotate-blocked');
});

describe('rotate notice', () => {
  it('is hidden in landscape', () => {
    const { el, notice, onBlockedChange } = setup();
    expect(el.hidden).toBe(true);
    expect(notice.blocked).toBe(false);
    expect(onBlockedChange).not.toHaveBeenCalled();
  });

  it('shows in portrait with touch mode, tells the game and hides again in landscape', () => {
    const { el, notice, resize, onBlockedChange } = setup();
    resize(420, 900);
    expect(el.hidden).toBe(false);
    expect(notice.blocked).toBe(true);
    expect(document.documentElement.classList.contains('rotate-blocked')).toBe(true);
    expect(onBlockedChange).toHaveBeenLastCalledWith(true);
    resize(900, 420);
    expect(el.hidden).toBe(true);
    expect(document.documentElement.classList.contains('rotate-blocked')).toBe(false);
    expect(onBlockedChange).toHaveBeenLastCalledWith(false);
    expect(onBlockedChange).toHaveBeenCalledTimes(2);
  });

  it('does not report the same state twice', () => {
    const { resize, onBlockedChange } = setup();
    resize(420, 900);
    resize(400, 850);
    expect(onBlockedChange).toHaveBeenCalledTimes(1);
  });

  it('never blocks without touch mode', () => {
    const { el, notice, resize, onBlockedChange } = setup({ touch: false });
    resize(420, 900);
    expect(el.hidden).toBe(true);
    expect(notice.blocked).toBe(false);
    expect(onBlockedChange).not.toHaveBeenCalled();
  });

  it('starts blocked when it is installed in portrait', () => {
    const { el, onBlockedChange } = setup({ width: 420, height: 900 });
    expect(el.hidden).toBe(false);
    expect(onBlockedChange).toHaveBeenCalledWith(true);
  });

  it('follows a change of the input mode', () => {
    const { el, inputMode, modeListeners } = setup({ touch: false, width: 420, height: 900 });
    expect(el.hidden).toBe(true);
    inputMode.touch = true;
    for (const fn of modeListeners) fn(true);
    expect(el.hidden).toBe(false);
  });
});
