// The sequences of the stable (STA-013a): only saddling. The timeline is pure, the runner drives
// the saddle gear of a stable horse.
import * as THREE from 'three';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { installFakeCanvas } from '../../../../tests/support/fake-canvas.js';
import { TACK_FADE, tackFade } from '../horse/care-look.js';
import { SADDLE_UP_S, createSequences, saddleTack } from './sequences.js';
import { createStableHorses, rosterTargets } from './stable-horses.js';

beforeAll(() => installFakeCanvas());

const fakeHorse = () => ({ setTack: vi.fn() });
function runner(boxes = [3]) {
  const horses = new Map(boxes.map((box) => [box, fakeHorse()]));
  return { horses, seq: createSequences({ horse: (box) => horses.get(box) ?? null }) };
}
const lastTack = (h) => h.setTack.mock.calls.at(-1)?.[0];

describe('saddleTack (A1)', () => {
  it('goes from the start of the gear fade to 1 in SADDLE_UP_S and never leaves 0..1', () => {
    expect(saddleTack(0)).toBe(TACK_FADE[0]);
    expect(saddleTack(SADDLE_UP_S)).toBe(1);
    expect(saddleTack(SADDLE_UP_S * 3)).toBe(1);
    expect(saddleTack(-1)).toBeGreaterThan(0);
    let last = 0;
    for (let s = 0; s <= SADDLE_UP_S; s += 0.05) {
      const t = saddleTack(s);
      expect(t).toBeGreaterThanOrEqual(last);
      last = t;
    }
  });

  it('fades the gear in from the first frame by at most 1/20 of its pixels per frame (A2)', () => {
    let last = tackFade(saddleTack(0));
    for (let s = 1 / 60; s <= SADDLE_UP_S; s += 1 / 60) {
      const now = tackFade(saddleTack(s));
      expect(now - last).toBeLessThanOrEqual(0.05);
      last = now;
    }
    expect(tackFade(saddleTack(0.1))).toBeGreaterThan(0);
  });
});

describe('play saddleUp (A1, T3)', () => {
  it('shows the saddle gear at once (t > 0 from the start) and runs to 1 with update', () => {
    const { seq, horses } = runner();
    const run = seq.play('saddleUp', 3);
    expect(seq.playing).toBe(true);
    expect(lastTack(horses.get(3))).toBeGreaterThan(0);
    for (let i = 0; i < 11; i += 1) seq.update(0.1);
    expect(seq.playing).toBe(true);
    seq.update(0.15);
    expect(seq.playing).toBe(false);
    expect(lastTack(horses.get(3))).toBe(1);
    return expect(run.done).resolves.toEqual({ cancelled: false });
  });

  it('cancel in the middle takes the gear off at once and resolves cancelled', async () => {
    const { seq, horses } = runner();
    const run = seq.play('saddleUp', 3);
    seq.update(0.5);
    expect(lastTack(horses.get(3))).toBeGreaterThan(0);
    run.cancel();
    expect(seq.playing).toBe(false);
    expect(lastTack(horses.get(3))).toBe(0);
    await expect(run.done).resolves.toEqual({ cancelled: true });
    seq.update(0.5);
    expect(lastTack(horses.get(3))).toBe(0);
  });

  it('cancel after the end takes the gear off as well', async () => {
    const { seq, horses } = runner();
    const run = seq.play('saddleUp', 3);
    for (let i = 0; i < 20; i += 1) seq.update(0.1);
    expect(lastTack(horses.get(3))).toBe(1);
    await expect(run.done).resolves.toEqual({ cancelled: false });
    run.cancel();
    expect(lastTack(horses.get(3))).toBe(0);
    expect(seq.playing).toBe(false);
  });

  it('counts as running from the start until the end or cancel', () => {
    const { seq } = runner();
    expect(seq.playing).toBe(false);
    const run = seq.play('saddleUp', 3);
    expect(seq.playing).toBe(true);
    run.cancel();
    expect(seq.playing).toBe(false);
  });

  it('settle ends a running saddling at once with the gear complete', async () => {
    const { seq, horses } = runner();
    const run = seq.play('saddleUp', 3);
    seq.settle();
    expect(seq.playing).toBe(false);
    expect(lastTack(horses.get(3))).toBe(1);
    await expect(run.done).resolves.toEqual({ cancelled: false });
  });

  it('abortFor takes the gear off when the horse of the box leaves', async () => {
    const { seq, horses } = runner([3, 4]);
    const run = seq.play('saddleUp', 3);
    seq.abortFor(4);
    expect(seq.playing).toBe(true);
    seq.abortFor(3);
    expect(seq.playing).toBe(false);
    expect(lastTack(horses.get(3))).toBe(0);
    await expect(run.done).resolves.toEqual({ cancelled: true });
  });
});

describe('what play refuses (T7)', () => {
  it('throws for dryWalk, wash, moveIn and unknown kinds and changes nothing', () => {
    const { seq, horses } = runner();
    for (const kind of ['dryWalk', 'wash', 'moveIn', 'gallop', undefined]) {
      expect(() => seq.play(kind, 3), String(kind)).toThrow();
    }
    expect(seq.playing).toBe(false);
    expect(horses.get(3).setTack).not.toHaveBeenCalled();
  });

  it('throws for a free or invalid box and while another run plays', () => {
    const { seq, horses } = runner([3, 4]);
    expect(() => seq.play('saddleUp', 5)).toThrow();
    expect(() => seq.play('saddleUp', 0)).toThrow();
    seq.play('saddleUp', 3);
    expect(() => seq.play('saddleUp', 4)).toThrow();
    expect(horses.get(4).setTack).not.toHaveBeenCalled();
  });
});

describe('with the real horse (A2)', () => {
  it('hides the blanket from the first frame, keeps it wanted, and shows it after cancel', () => {
    const parent = new THREE.Group();
    const stable = createStableHorses({ level: 'high' });
    parent.add(stable.group);
    const box = (blanket) => [
      {
        box: 3,
        condition: null,
        horse: {
          box: 3,
          size: 'horse',
          coat: 'bay',
          marking: 'star',
          open: [],
          spotDirt: {},
          boxState: 'clean',
          blanket,
        },
      },
    ];
    stable.apply(rosterTargets(box(true)));
    stable.setFocus(3);
    const horse = () => stable.horse(3);
    expect(horse().careState().blanketVisible).toBe(true);
    const seq = createSequences({ horse: stable.horse });
    const run = seq.play('saddleUp', 3);
    expect(horse().careState().blanketVisible).toBe(false);
    expect(horse().careState().blanket).toBe(true);
    seq.update(0.6);
    expect(horse().careState().blanketVisible).toBe(false);
    run.cancel();
    expect(horse().careState().blanketVisible).toBe(true);
    expect(horse().careState().tack).toBe(0);
    // the roster does not touch a saddle: set while it runs, the gear stays
    seq.play('saddleUp', 3);
    stable.apply(rosterTargets(box(true)));
    expect(horse().careState().tack).toBeGreaterThan(0);
  });
});
