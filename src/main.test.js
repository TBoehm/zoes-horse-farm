// @vitest-environment jsdom
// The composition root without WebGL (rule 7): jsdom has no canvas context, so the real start
// shows only the notice and builds no app.
import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.doUnmock('./adapters/platform/app-update.js');
  vi.doUnmock('./adapters/ui/i18n/index.js');
});

describe('start without WebGL (rule 7)', () => {
  it('shows only the "no 3D" notice and no menu', async () => {
    document.body.innerHTML = '<div id="app"></div>';
    HTMLCanvasElement.prototype.getContext = () => null; // no WebGL, no "not implemented" noise
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await import('./main.js');
    const root = document.getElementById('app');
    expect(root.querySelector('[data-notice="no3d"]')).not.toBeNull();
    expect(root.querySelector('[data-notice="error"]')).toBeNull();
    expect(root.querySelector('[data-screen]')).toBeNull();
    expect(root.children).toHaveLength(1);
  });

  it('reports the notice as a safe screen, so a waiting version may be applied', async () => {
    vi.resetModules();
    document.body.innerHTML = '<div id="app"></div>';
    HTMLCanvasElement.prototype.getContext = () => null;
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const onScreen = vi.fn();
    vi.doMock('./adapters/platform/app-update.js', () => ({
      SAFE_SCREEN: 'menu',
      installAppUpdate: () => ({ onScreen }),
    }));
    await import('./main.js');
    expect(onScreen).toHaveBeenCalledWith('menu');
  });
});

describe('start error (rule 5 keeps working)', () => {
  it('shows the error notice and still lets a waiting version be applied at once', async () => {
    vi.resetModules();
    document.body.innerHTML = '<div id="app"></div>';
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const onScreen = vi.fn();
    vi.doMock('./adapters/platform/app-update.js', () => ({
      SAFE_SCREEN: 'menu',
      installAppUpdate: () => ({ onScreen }),
    }));
    vi.doMock('./adapters/ui/i18n/index.js', () => {
      let calls = 0;
      return {
        registerAllStrings: () => {
          calls += 1;
          if (calls === 1) throw new Error('broken start');
        },
      };
    });
    await import('./main.js');
    const root = document.getElementById('app');
    expect(root.querySelector('[data-notice="error"]')).not.toBeNull();
    expect(onScreen).toHaveBeenCalledWith('menu');
  });
});
