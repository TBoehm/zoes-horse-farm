// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { registerAllStrings } from '../../i18n/index.js';
import { setLang } from '../../i18n.js';
import { showBadgeToast } from './badge-toast.js';

registerAllStrings();

beforeEach(() => {
  setLang('en');
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

describe('badge toast', () => {
  it('shows the emblem and the name of the badge, and goes away after its duration', () => {
    const layer = document.createElement('div');
    document.body.replaceChildren(layer);
    showBadgeToast(layer, 'firstJump');
    const toast = layer.querySelector('.badge-toast[data-toast="firstJump"]');
    expect(toast).not.toBeNull();
    expect(toast.querySelector('.badge-emblem')).not.toBeNull();
    vi.advanceTimersByTime(3199);
    expect(layer.querySelector('.badge-toast')).not.toBeNull();
    vi.advanceTimersByTime(2000);
    expect(layer.querySelector('.badge-toast')).toBeNull();
  });

  it('an unknown badge shows nothing', () => {
    const layer = document.createElement('div');
    expect(showBadgeToast(layer, 'nope')).toBeNull();
    expect(layer.children).toHaveLength(0);
  });
});
