// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createEmitter } from '../../shared/events.js';
import { registerAllStrings } from './i18n/index.js';
import { setLang } from './i18n.js';
import { installRotateNotice, renderNo3dNotice, showSaveNotice } from './notices.js';

registerAllStrings();

beforeEach(() => {
  setLang('en');
  document.body.replaceChildren();
  document.documentElement.classList.remove('rotate-blocked');
});

describe('"no 3D" notice (rule 7)', () => {
  it('replaces everything in the root by the notice with title, text and hint', () => {
    const root = document.createElement('div');
    root.append(document.createElement('button'));
    renderNo3dNotice(root);
    expect(root.children).toHaveLength(1);
    const notice = root.querySelector('section[data-notice="no3d"]');
    expect(notice.querySelector('h1').textContent).not.toBe('');
    expect(notice.querySelectorAll('p')).toHaveLength(2);
    expect(root.querySelector('[data-screen="menu"]')).toBeNull();
  });
});

describe('rotate notice (rule 12)', () => {
  const setup = ({ touch, width, height }) => {
    const layer = document.createElement('div');
    document.body.append(layer);
    const emitter = createEmitter();
    const inputMode = { touch, onChange: (fn) => emitter.on('change', fn) };
    const win = Object.assign(new EventTarget(), { innerWidth: width, innerHeight: height });
    const onBlockedChange = vi.fn();
    const notice = installRotateNotice({ layer, inputMode, win, onBlockedChange });
    return { layer, win, notice, onBlockedChange };
  };
  const el = (layer) => layer.querySelector('[data-notice="rotate"]');

  it('a desktop (no touch mode) in portrait shows no notice and blocks nothing', () => {
    const { layer, notice, onBlockedChange } = setup({ touch: false, width: 500, height: 900 });
    expect(el(layer).hidden).toBe(true);
    expect(notice.blocked).toBe(false);
    expect(document.documentElement.classList.contains('rotate-blocked')).toBe(false);
    expect(onBlockedChange).not.toHaveBeenCalled();
  });

  it('touch mode in portrait shows it and blocks, landscape hides it again', () => {
    const { layer, win, notice, onBlockedChange } = setup({ touch: true, width: 400, height: 800 });
    expect(el(layer).hidden).toBe(false);
    expect(notice.blocked).toBe(true);
    expect(onBlockedChange).toHaveBeenLastCalledWith(true);
    win.innerWidth = 800;
    win.innerHeight = 400;
    win.dispatchEvent(new Event('resize'));
    expect(el(layer).hidden).toBe(true);
    expect(onBlockedChange).toHaveBeenLastCalledWith(false);
  });
});

describe('"saving not possible" notice (rule 46)', () => {
  it('shows a message that the "OK" button removes', () => {
    const layer = document.createElement('div');
    showSaveNotice(layer);
    const notice = layer.querySelector('[data-notice="save"]');
    expect(notice.querySelector('p').textContent).not.toBe('');
    notice.querySelector('button').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(layer.querySelector('[data-notice="save"]')).toBeNull();
  });
});
