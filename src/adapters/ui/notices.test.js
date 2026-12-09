// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { registerAllStrings } from './i18n/index.js';
import { setLang } from './i18n.js';
import { renderNo3dNotice } from './notices.js';

beforeEach(() => {
  registerAllStrings();
  setLang('en');
});

describe('renderNo3dNotice (rule 7)', () => {
  it('replaces everything in the root with the notice, so no menu entry is left', () => {
    const root = document.createElement('div');
    root.innerHTML =
      '<section data-screen="menu"><button data-entry="stable">Stable</button></section>';
    renderNo3dNotice(root);
    expect(root.querySelector('[data-notice="no3d"]')).not.toBeNull();
    expect(root.querySelector('[data-screen="menu"]')).toBeNull();
    expect(root.querySelector('[data-entry]')).toBeNull();
  });
});
