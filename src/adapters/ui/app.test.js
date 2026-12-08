// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { createApp } from './app.js';

function setup() {
  const root = document.createElement('div');
  const app = createApp({
    root,
    store: {},
    settings: {},
    inputMode: { touch: false },
    clock: {},
  });
  const shown = (name) => ({ el: document.createElement('div'), name });
  app.register('menu', () => shown('menu'));
  app.register('courseSelect', () => shown('courseSelect'));
  app.register('prestart', (ctx, params) =>
    params.courseId === 1
      ? { el: document.createElement('div') }
      : { el: document.createElement('div'), redirect: { name: 'courseSelect' } },
  );
  app.register('settings', () => shown('settings'));
  return { app, root };
}

describe('app shell: screen stack', () => {
  it('go replaces the whole stack', () => {
    const { app } = setup();
    app.go('menu');
    app.push('settings');
    expect(app.stack).toEqual(['menu', 'settings']);
    app.go('courseSelect');
    expect(app.stack).toEqual(['courseSelect']);
  });

  it('a redirect of a screen replaces the stack with the target (go)', () => {
    const { app } = setup();
    app.go('menu');
    app.go('prestart', { courseId: 3 });
    expect(app.current).toBe('courseSelect');
    expect(app.stack).toEqual(['courseSelect']);
  });

  it('a redirect of a pushed screen also ends in the target alone', () => {
    const { app } = setup();
    app.go('menu');
    app.push('prestart', { courseId: 99 });
    expect(app.stack).toEqual(['courseSelect']);
  });

  it('a screen without a redirect is shown', () => {
    const { app, root } = setup();
    app.go('prestart', { courseId: 1 });
    expect(app.stack).toEqual(['prestart']);
    expect(root.querySelector('[data-screen="prestart"]')).not.toBeNull();
  });

  it('pop keeps the last screen and returns to the one below', () => {
    const { app } = setup();
    app.go('menu');
    app.pop();
    expect(app.stack).toEqual(['menu']);
    app.push('settings');
    app.pop();
    expect(app.stack).toEqual(['menu']);
  });

  it('tells listeners about the screen change', () => {
    const { app } = setup();
    const seen = vi.fn();
    app.on('screen', seen);
    app.go('prestart', { courseId: 3 });
    expect(seen).toHaveBeenCalledTimes(1);
    expect(seen.mock.calls[0][0]).toMatchObject({ name: 'courseSelect', stack: ['courseSelect'] });
  });
});
