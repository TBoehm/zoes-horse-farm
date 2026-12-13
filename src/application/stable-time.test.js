import { describe, expect, it } from 'vitest';
import { createRng } from '../domain/sim/rng.js';
import { TUNING } from '../domain/sim/tuning.js';
import { createStableTime, MAX_STEP_S, stableTimeRuns } from './stable-time.js';

const state = (view, extra = {}) => ({ view, run: null, selection: null, ...extra });
const GO = { foreground: true, ready: true };

describe('stableTimeRuns (R43: the stable time)', () => {
  it('counts in the aisle, the close view, the pasture view and the ride choice', () => {
    for (const view of ['aisle', 'close', 'pasture', 'rideChoice']) {
      expect(stableTimeRuns(state(view), GO), view).toBe(true);
    }
  });

  it('counts with a selection open (a horse of another box may still go)', () => {
    expect(stableTimeRuns(state('close', { selection: 'groom' }), GO)).toBe(true);
  });

  it('stands during a run: aftercare, the way to the feeding place, going out, bringing in', () => {
    for (const run of ['dryWalk', 'wash', 'feedWalk', 'rideLead', 'turnOut', 'bringIn']) {
      expect(stableTimeRuns(state('close', { run }), GO), run).toBe(false);
    }
    expect(stableTimeRuns(state('aisle', { run: 'bringIn' }), GO)).toBe(false);
  });

  it('stands while a horse is called in from the pasture view', () => {
    expect(stableTimeRuns(state('pasture', { bring: { current: 3, queue: [] } }), GO)).toBe(false);
    expect(stableTimeRuns(state('pasture', { bring: { current: null, queue: [] } }), GO)).toBe(
      true,
    );
  });

  it('stands during the move-in, the getting ready, the tips and "Look/Name"', () => {
    for (const view of ['moveIn', 'tackUp', 'leadOut', 'help', 'editor']) {
      expect(stableTimeRuns(state(view), GO), view).toBe(false);
    }
  });

  it('stands when the app is in the background or the stable is not ready or shows no picture', () => {
    expect(stableTimeRuns(state('aisle'), { ...GO, foreground: false })).toBe(false);
    expect(stableTimeRuns(state('aisle'), { ...GO, ready: false })).toBe(false);
  });

  it('stands without a state or in an unknown view', () => {
    expect(stableTimeRuns(null, GO)).toBe(false);
    expect(stableTimeRuns(state('somewhere'), GO)).toBe(false);
  });
});

describe('createStableTime', () => {
  const { meanS } = TUNING.stable.pasture.autoMove;

  function secondsToDue(seed, { dt = 0.1, running = () => true } = {}) {
    const time = createStableTime({ rng: createRng(seed) });
    for (let i = 1; i < 200000; i += 1) {
      if (time.advance(dt, running(i * dt))) return i * dt;
    }
    throw new Error('never due');
  }

  it('is due about once per `meanS` seconds of running time', () => {
    const waits = Array.from({ length: 300 }, (_, i) => secondsToDue(i + 1));
    const mean = waits.reduce((a, b) => a + b, 0) / waits.length;
    expect(mean).toBeGreaterThan(meanS * 0.88);
    expect(mean).toBeLessThan(meanS * 1.12);
  });

  it('does not count while it does not run', () => {
    const time = createStableTime({ rng: createRng(1) });
    for (let i = 0; i < 100000; i += 1) expect(time.advance(1, false)).toBe(false);
    // the first due still needs its full wait afterwards
    let ran = 0;
    while (!time.advance(1, true)) ran += 1;
    expect(ran).toBeGreaterThanOrEqual(TUNING.stable.pasture.autoMove.minS - 1);
  });

  it('a pause does not shorten the wait: the time before and after adds up', () => {
    const run = (pauseAfter) => {
      const time = createStableTime({ rng: createRng(7) });
      let counted = 0;
      for (let i = 0; i < 100000; i += 1) {
        const running = !(pauseAfter !== null && counted >= pauseAfter && i < counted + 5000);
        if (!running) continue;
        if (time.advance(0.1, true)) return counted;
        counted += 0.1;
      }
      return -1;
    };
    expect(run(null)).toBeCloseTo(run(20), 5);
  });

  it('a long frame counts only as much as the longest step (a tab that came back)', () => {
    const time = createStableTime({ rng: createRng(3) });
    expect(time.advance(10000, true)).toBe(false);
    expect(MAX_STEP_S).toBeLessThan(1);
  });

  it('defer makes the next try come after the short wait', () => {
    const time = createStableTime({ rng: createRng(4) });
    time.advance(0.1, true);
    time.defer();
    let seconds = 0;
    while (!time.advance(0.1, true)) seconds += 0.1;
    expect(seconds).toBeLessThanOrEqual(TUNING.stable.pasture.autoMove.retryS + 0.2);
  });

  it('reset starts a new wait (a new visit)', () => {
    const time = createStableTime({ rng: createRng(9) });
    for (let i = 0; i < 100; i += 1) time.advance(0.5, true);
    time.reset();
    let seconds = 0;
    while (!time.advance(0.1, true)) seconds += 0.1;
    expect(seconds).toBeGreaterThan(TUNING.stable.pasture.autoMove.minS - 1);
  });
});
