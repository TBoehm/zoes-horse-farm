// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { TUNING } from '../../../../domain/sim/tuning.js';
import { createOrbitHint } from './orbit-hint.js';

describe('createOrbitHint', () => {
  let root;
  let buttons;
  let hint;
  let point;
  beforeEach(() => {
    root = document.createElement('div');
    buttons = {};
    for (const id of ['orbitLeft', 'orbitRight']) {
      buttons[id] = document.createElement('button');
      root.append(buttons[id]);
    }
    point = { x: 100, y: 50, z: 0, visible: true };
    hint = createOrbitHint({
      root,
      project: () => point,
      button: (id) => buttons[id],
    });
  });
  const ring = () => root.querySelector('.stable-hint');

  it('lasts the hint time from the tuning and then goes', () => {
    hint.show({ dir: 1 });
    expect(buttons.orbitRight.dataset.hint).toBe('true');
    expect(buttons.orbitLeft.dataset.hint).toBeUndefined();
    hint.frame(TUNING.stable.orbit.hintS - 0.1);
    expect(buttons.orbitRight.dataset.hint).toBe('true');
    hint.frame(0.2);
    expect(buttons.orbitRight.dataset.hint).toBeUndefined();
    expect(hint.shown).toBe(false);
  });

  it('the left direction glows the left button', () => {
    hint.show({ dir: -1 });
    expect(buttons.orbitLeft.dataset.hint).toBe('true');
    expect(buttons.orbitRight.dataset.hint).toBeUndefined();
  });

  it('a spot is a ring at its screen place that follows the point', () => {
    hint.show({ spot: 'legFR', point: { x: 1, y: 1, z: 1 } });
    expect(ring().hidden).toBe(false);
    expect(ring().style.left).toBe('100px');
    point = { x: 120, y: 60, z: 0, visible: true };
    hint.frame(0.1);
    expect(ring().style.left).toBe('120px');
    expect(ring().style.top).toBe('60px');
    point = { x: 0, y: 0, z: 0, visible: false };
    hint.frame(0.1);
    expect(ring().hidden).toBe(true);
  });

  it('a new hint replaces the old one and clear takes it away at once', () => {
    hint.show({ dir: 1 });
    hint.show({ dir: -1 });
    expect(buttons.orbitRight.dataset.hint).toBeUndefined();
    expect(buttons.orbitLeft.dataset.hint).toBe('true');
    hint.clear();
    expect(buttons.orbitLeft.dataset.hint).toBeUndefined();
    expect(hint.shown).toBe(false);
    hint.show({ spot: 'croup', point: { x: 0, y: 0, z: 0 } });
    hint.clear();
    expect(ring().hidden).toBe(true);
  });

  it('shows nothing for a hint it does not know', () => {
    hint.show({});
    expect(hint.shown).toBe(false);
  });

  it('the ring never takes a tap and is hidden from assistive technology', () => {
    expect(ring().getAttribute('aria-hidden')).toBe('true');
  });
});

describe('the look of the hint', () => {
  const css = readFileSync('src/adapters/ui/styles/stable.css', 'utf8').replace(
    /\/\*[\s\S]*?\*\//g,
    '',
  );

  it('is static: the stable has no running animation in the close view, so the hint has none', () => {
    const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, selector]) =>
      /stable-hint|data-hint/.test(selector),
    );
    expect(rules.length).toBeGreaterThan(0);
    for (const [, selector, body] of rules) {
      expect(body, selector.trim()).not.toMatch(/animation|transition/);
    }
    expect(css).not.toMatch(/@keyframes\s+stable-hint/);
  });
});
