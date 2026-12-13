import { describe, expect, it } from 'vitest';
import { createRng } from '../sim/rng.js';
import { TUNING } from '../sim/tuning.js';
import { createMoveInHorse, createStartHorse } from './horse-record.js';
import { autoMove, deferTick, pastureTick } from './pasture.js';

const horse = (box, over = {}) => ({ ...createMoveInHorse(box), ...over });
const needy = { hunger: true, thirst: false, sweaty: false, grooming: null };

function stable(places, extra = {}) {
  return Object.fromEntries(
    Object.entries(places).map(([box, place]) => [
      box,
      { ...horse(Number(box)), place, ...(extra[box] ?? {}) },
    ]),
  );
}

const ask = (horses, over = {}, seed = 1) =>
  autoMove({ horses, focusBox: null, pinned: [], busy: false, ...over }, createRng(seed));

describe('autoMove (R43)', () => {
  it('returns null without horses or with a single horse that must stay', () => {
    expect(ask({})).toBeNull();
    expect(ask(stable({ 1: 'box' }), { focusBox: 1 })).toBeNull();
    expect(ask(stable({ 1: 'box' }), { pinned: [1] })).toBeNull();
  });

  it('sends a horse in its box out and calls a horse on the pasture in', () => {
    expect(ask(stable({ 1: 'box' }))).toEqual({ box: 1, to: 'pasture' });
    expect(ask(stable({ 1: 'pasture' }))).toEqual({ box: 1, to: 'box' });
  });

  it('changes only one horse and never the one in front of the camera or one the child brought', () => {
    const horses = stable({ 1: 'box', 2: 'pasture', 3: 'box', 4: 'pasture' });
    for (let seed = 1; seed <= 300; seed += 1) {
      const move = ask(horses, { focusBox: 2, pinned: [3] }, seed);
      expect(move).not.toBeNull();
      expect([1, 4]).toContain(move.box);
      expect(move.to).toBe(horses[move.box].place === 'box' ? 'pasture' : 'box');
    }
  });

  it('does nothing while another move runs (at most one horse at a time)', () => {
    expect(ask(stable({ 1: 'box', 2: 'pasture' }), { busy: true })).toBeNull();
  });

  it('sends a horse with an open need never out, but calls it in (R43, R14)', () => {
    const hungry = stable({ 1: 'box', 2: 'pasture' }, { 1: { needs: needy }, 2: { needs: needy } });
    for (let seed = 1; seed <= 100; seed += 1) {
      expect(ask(hungry, {}, seed)).toEqual({ box: 2, to: 'box' });
    }
    expect(ask(stable({ 1: 'box' }, { 1: { needs: needy } }))).toBeNull();
  });

  it('treats an unreadable record or a horse without a place as in its box', () => {
    const horses = { 1: createStartHorse(), 2: null, 3: 'x' };
    expect(ask(horses)).toEqual({ box: 1, to: 'pasture' });
  });

  it('is fair: over many seeds every candidate is chosen about equally often', () => {
    const horses = stable({ 1: 'box', 2: 'box', 3: 'pasture', 4: 'pasture' });
    const counts = { 1: 0, 2: 0, 3: 0, 4: 0 };
    const runs = 4000;
    for (let seed = 1; seed <= runs; seed += 1) counts[ask(horses, {}, seed).box] += 1;
    for (const box of [1, 2, 3, 4]) {
      expect(counts[box]).toBeGreaterThan(runs / 4 - 200);
      expect(counts[box]).toBeLessThan(runs / 4 + 200);
    }
  });

  it('does not change its input', () => {
    const horses = stable({ 1: 'box', 2: 'pasture' });
    const before = structuredClone(horses);
    ask(horses);
    expect(horses).toEqual(before);
  });
});

describe('pastureTick (R43: about one change per minute of stable time)', () => {
  const { meanS, minS, retryS } = TUNING.stable.pasture.autoMove;

  /** The seconds until the first due with steps of `dt`. */
  function firstDue(seed, dt = 0.25) {
    const rng = createRng(seed);
    let state = null;
    for (let s = 0; s < 100000; s += 1) {
      const out = pastureTick(state, dt, rng);
      state = out.state;
      if (out.due) return (s + 1) * dt;
    }
    throw new Error('never due');
  }

  it('is due on average every `meanS` seconds, never sooner than `minS`', () => {
    const waits = Array.from({ length: 600 }, (_, i) => firstDue(i + 1));
    const mean = waits.reduce((sum, w) => sum + w, 0) / waits.length;
    expect(mean).toBeGreaterThan(meanS * 0.9);
    expect(mean).toBeLessThan(meanS * 1.1);
    expect(Math.min(...waits)).toBeGreaterThanOrEqual(minS);
  });

  it('does not depend on the size of the steps', () => {
    const coarse = Array.from({ length: 400 }, (_, i) => firstDue(i + 1, 1));
    const mean = coarse.reduce((sum, w) => sum + w, 0) / coarse.length;
    expect(mean).toBeGreaterThan(meanS * 0.9);
    expect(mean).toBeLessThan(meanS * 1.12);
  });

  it('draws a new wait after it was due, and starts without a state', () => {
    const rng = createRng(5);
    const first = pastureTick(null, 0, rng);
    expect(first.due).toBe(false);
    expect(first.state.remainingS).toBeGreaterThanOrEqual(minS);
    const due = pastureTick({ remainingS: 0.1 }, 0.5, rng);
    expect(due.due).toBe(true);
    expect(due.state.remainingS).toBeGreaterThanOrEqual(minS);
  });

  it('ignores steps that are not finite or below zero', () => {
    const rng = createRng(2);
    const state = { remainingS: 30 };
    for (const dt of [NaN, -1, Infinity, undefined]) {
      expect(pastureTick(state, dt, rng)).toEqual({ state, due: false });
    }
  });

  it('deferTick sets the short wait after a try that found nobody', () => {
    expect(deferTick()).toEqual({ remainingS: retryS });
  });
});
