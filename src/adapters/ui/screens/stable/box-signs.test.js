// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { BOX_COUNT, BOXES } from '../../../../domain/stable/boxes.js';
import { BOARD_WINDOW } from '../../../view3d/stable/decor-plan.js';
import { boxLayout } from '../../../view3d/stable/layout.js';
import { h } from '../../dom.js';
import strings from '../../i18n/stable.js';
import { boardCorners, createBoxSigns, signContents, signLift } from './box-signs.js';

const t =
  (lang) =>
  (key, params = {}) =>
    (
      strings[lang][key] ??
      { 'horse.defaultName': lang === 'de' ? 'Blitz' : 'Flash' }[key] ??
      key
    ).replace(/\{(\w+)\}/g, (_, name) => String(params[name]));

const boxesView = (occupied, names = {}) =>
  BOXES.map(({ box, condition, defaults }) => ({
    box,
    condition,
    horse: occupied.includes(box)
      ? { box, name: names[box] ?? null, nameKey: defaults.nameKey }
      : null,
  }));

describe('signContents', () => {
  it('an occupied box shows the name of its horse at the sign anchor', () => {
    const [first] = signContents(boxesView([1], { 1: 'Donner' }), t('de'));
    expect(first).toMatchObject({
      box: 1,
      kind: 'name',
      text: 'Donner',
      anchor: 'sign',
      icon: null,
    });
  });

  it('a horse without an own name shows the default name of the language', () => {
    const view = boxesView([1, 2]);
    expect(
      signContents(view, t('de'))
        .map((s) => s.text)
        .slice(0, 2),
    ).toEqual(['Blitz', 'Sonne']);
    expect(
      signContents(view, t('en'))
        .map((s) => s.text)
        .slice(0, 2),
    ).toEqual(['Flash', 'Sunny']);
  });

  it('a free box shows its own condition with its number at the door, not at the board', () => {
    const signs = signContents(boxesView([1]), t('de'));
    const byBox = Object.fromEntries(signs.map((s) => [s.box, s]));
    expect(byBox[2]).toMatchObject({
      kind: 'free',
      text: 'Parcours 1 schaffen',
      anchor: 'door',
      icon: 'free-course',
    });
    expect(byBox[3].text).toBe('Parcours 3 schaffen');
    expect(byBox[4].text).toBe('Parcours 5 schaffen');
    expect(byBox[5]).toMatchObject({ text: '3 Auszeichnungen sammeln', icon: 'free-badges' });
    expect(byBox[6].text).toBe('6 Auszeichnungen sammeln');
    expect(byBox[7]).toMatchObject({ text: '5 Pferde versorgen', icon: 'free-cared' });
    expect(byBox[8].text).toBe('15 Pferde versorgen');
  });

  it('the English texts follow the language', () => {
    const signs = signContents(boxesView([1]), t('en'));
    expect(signs[1].text).toBe('Finish course 1');
    expect(signs[4].text).toBe('Collect 3 badges');
    expect(signs[7].text).toBe('Care for 15 horses');
  });

  it('gives one entry per box, in order', () => {
    expect(signContents(boxesView([1, 2, 3]), t('de')).map((s) => s.box)).toEqual(
      Array.from({ length: BOX_COUNT }, (_, i) => i + 1),
    );
  });

  it('no sign shows a progress bar, a count of what is missing or a reproach', () => {
    for (const lang of ['de', 'en']) {
      for (const sign of signContents(boxesView([1]), t(lang))) {
        expect(sign.text).not.toMatch(/%|noch|fehl|still|missing|\bleft\b|!/i);
      }
    }
  });
});

describe('the box of a horse on the pasture (STA-033b, rule 43)', () => {
  const view = (place) =>
    boxesView([1, 2]).map((b) =>
      b.horse && b.box === 1 ? { ...b, horse: { ...b.horse, place } } : b,
    );

  it('keeps the name board and adds the sign "on the pasture" at the door', () => {
    const [first, second] = signContents(view('pasture'), t('de'));
    expect(first).toMatchObject({ kind: 'name', text: 'Blitz', anchor: 'sign', away: true });
    expect(second.away).toBe(false);
    expect(signContents(view('box'), t('de'))[0].away).toBe(false);
    expect(signContents(view('pasture'), t('de')).filter((s) => s.away)).toHaveLength(1);
  });

  it('shows the second sign only for such a box, with the symbol and the words, in both languages', () => {
    const container = h('div');
    document.body.append(container);
    const scene = {
      anchors: (box) => ({ sign: { x: box, y: 2, z: 0 }, door: { x: box, y: 1, z: 0 } }),
      project: (p) => ({ x: p.x * 10, y: p.y * 10, visible: true }),
    };
    const signs = createBoxSigns({ container, h, scene, t: t('de') });
    signs.update(view('pasture'));
    signs.place({ shown: true });
    const away = (n) => container.querySelector(`[data-box-away="${n}"]`);
    expect(away(1).hidden).toBe(false);
    expect(away(1).textContent).toContain('auf der Koppel');
    expect(away(1).querySelector('.stable-icon')).not.toBeNull();
    expect(away(1).style.top).toBe('10px');
    expect(away(2).hidden).toBe(true);
    // the name board of the same box stays
    expect(container.querySelector('[data-box-sign="1"]').textContent).toContain('Blitz');
    signs.place({ shown: false });
    expect(away(1).hidden).toBe(true);
    const en = createBoxSigns({ container: h('div'), h, scene, t: t('en') });
    en.update(view('pasture'));
    signs.update(view('box'));
    signs.place({ shown: true });
    expect(away(1).hidden).toBe(true);
    signs.dispose();
    expect(container.querySelectorAll('.box-sign')).toHaveLength(0);
  });
});

describe('signLift', () => {
  it('lifts the sign of a free box above its anchor and leaves the name board alone', () => {
    expect(signLift('free')).toBeLessThan(0);
    expect(signLift('name')).toBe(0);
  });
});

describe('boardCorners', () => {
  it('are the four corners of the name board of the box at the front plate', () => {
    for (let box = 1; box <= BOX_COUNT; box += 1) {
      const { x0 } = boxLayout(box);
      const corners = boardCorners(box);
      expect(corners).toHaveLength(4);
      const xs = corners.map((p) => p.x);
      const ys = corners.map((p) => p.y);
      expect(Math.min(...xs)).toBeCloseTo(x0 + BOARD_WINDOW.dx0, 6);
      expect(Math.max(...xs)).toBeCloseTo(x0 + BOARD_WINDOW.dx1, 6);
      expect(Math.min(...ys)).toBeCloseTo(BOARD_WINDOW.y0, 6);
      expect(Math.max(...ys)).toBeCloseTo(BOARD_WINDOW.y1, 6);
      for (const p of corners) expect(p.z).toBe(BOARD_WINDOW.zMax);
    }
  });
});

describe('createBoxSigns (DOM)', () => {
  function setup() {
    const container = h('div');
    document.body.append(container);
    const projectCalls = [];
    const scene = {
      anchors: (box) => ({
        sign: { x: box, y: 2, z: 0 },
        door: { x: box, y: 1, z: 0 },
      }),
      project: (p) => {
        projectCalls.push(p);
        return { x: p.x * 10, y: p.y * 10, visible: p.x !== 5 };
      },
    };
    const signs = createBoxSigns({ container, h, scene, t: t('de') });
    return { container, signs, projectCalls };
  }

  it('makes one element per box that lets pointer events through', () => {
    const { container, signs } = setup();
    signs.update(boxesView([1, 2]));
    const els = container.querySelectorAll('[data-box-sign]');
    expect(els).toHaveLength(BOX_COUNT);
    for (const el of els) expect(el.classList.contains('box-sign')).toBe(true);
    expect(els[0].dataset.kind).toBe('name');
    expect(els[0].textContent).toContain('Blitz');
    expect(els[2].dataset.kind).toBe('free');
  });

  it('places a sign at its projected anchor, centred, only while shown', () => {
    const { container, signs } = setup();
    signs.update(boxesView([1, 2]));
    signs.place({ shown: true });
    const el = (n) => container.querySelector(`[data-box-sign="${n}"]`);
    expect(el(1).style.left).toBe('10px');
    expect(el(1).style.top).toBe('20px');
    expect(el(1).style.transform).toContain('translate(-50%, -50%)');
    expect(el(1).hidden).toBe(false);
    // the anchor of a free box is the door (y 1), of an occupied box the sign (y 2)
    expect(el(3).style.top).toBe('10px');
    // the sign of a free box sits a little higher than its anchor (STA-016a#9)
    expect(el(3).style.transform).toContain('-50%');
    expect(el(3).style.transform).not.toBe(el(1).style.transform);
    // a box that is not visible is hidden
    expect(el(5).hidden).toBe(true);
    signs.place({ shown: false });
    expect(el(1).hidden).toBe(true);
  });

  it('renames: update shows the new name', () => {
    const { container, signs } = setup();
    signs.update(boxesView([1], { 1: 'Donner' }));
    expect(container.querySelector('[data-box-sign="1"]').textContent).toContain('Donner');
    signs.update(boxesView([1], { 1: 'Max' }));
    expect(container.querySelector('[data-box-sign="1"]').textContent).toContain('Max');
  });

  it('dispose removes the elements', () => {
    const { container, signs } = setup();
    signs.update(boxesView([1]));
    signs.dispose();
    expect(container.querySelectorAll('[data-box-sign]')).toHaveLength(0);
  });
});
