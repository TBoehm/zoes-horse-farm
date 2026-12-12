import { describe, expect, it } from 'vitest';
import { finishRide, recordJump, resetProgress } from './progress-service.js';
import { fakeStore, fixedClock } from '../../tests/support/test-ports.js';
import { createMoveInHorse, createStartHorse } from '../domain/stable/horse-record.js';

const NOW = '2026-01-02T03:04:05.000Z';
const clean = (courseId, timeCs = 5000) => ({
  courseId,
  timeCs,
  faults: { knockdowns: 0, refusals: 0, timeFaults: 0, total: 0 },
  stars: 3,
  cleanOxer: false,
  cleanCombination: false,
});

describe('finishRide with concentrate feed (R48)', () => {
  it('counts like any other ride: stars, unlocking, counter, badges, result', () => {
    const plain = fakeStore();
    const high = fakeStore();
    const a = finishRide(plain, fixedClock(), clean(1), { horseBox: 2 });
    const b = finishRide(high, fixedClock(), clean(1), { horseBox: 2, boosted: true });
    expect(b).toEqual(a);
    expect(high.data.progress.finishedRides).toBe(plain.data.progress.finishedRides);
    expect(high.data.progress.unlocked).toBe(plain.data.progress.unlocked);
    expect(high.data.progress.courses['1']).toEqual({
      ...plain.data.progress.courses['1'],
      boosted: true,
    });
    expect(high.data.progress.badges).toEqual(plain.data.progress.badges);
  });

  it('saves the mark with a new best result and replaces it with a better one', () => {
    const store = fakeStore();
    finishRide(store, fixedClock(), clean(1, 5000), { horseBox: 1, boosted: true });
    expect(store.data.progress.courses['1'].boosted).toBe(true);
    const out = finishRide(store, fixedClock(), clean(1, 4000), { horseBox: 1 });
    expect(out.isNewBest).toBe(true);
    expect(store.data.progress.courses['1']).not.toHaveProperty('boosted');
  });

  it('keeps the old mark when the ride is not a new best', () => {
    const store = fakeStore({
      progress: {
        unlocked: 2,
        courses: { 1: { faults: 0, timeCs: 4000, stars: 3, boosted: true } },
      },
    });
    finishRide(store, fixedClock(), clean(1, 4500), { boosted: false });
    expect(store.data.progress.courses['1'].boosted).toBe(true);
  });
});

describe('recordJump', () => {
  it('counts the jump, saves it at once and awards "first jump"', () => {
    const store = fakeStore();
    expect(recordJump(store, fixedClock())).toEqual(['firstJump']);
    expect(store.data.progress.jumps).toBe(1);
    expect(store.data.progress.badges.firstJump).toBe(NOW);
  });

  it('awards each badge only once', () => {
    const store = fakeStore();
    recordJump(store, fixedClock());
    expect(recordJump(store, fixedClock())).toEqual([]);
    expect(store.data.progress.jumps).toBe(2);
  });

  it('awards the jump mouse with the 100th jump', () => {
    const store = fakeStore({ progress: { jumps: 99, badges: { firstJump: NOW } } });
    expect(recordJump(store, fixedClock())).toEqual(['jumpMouse']);
  });
});

describe('finishRide', () => {
  it('saves the result, reports a new best and unlocks the next course', () => {
    const store = fakeStore();
    const out = finishRide(store, fixedClock(), clean(1));
    expect(out.isNewBest).toBe(true);
    expect(out.unlockedCourse).toBe(2);
    expect(store.data.progress.unlocked).toBe(2);
    expect(store.data.progress.finishedRides).toBe(1);
    expect(store.data.progress.courses['1']).toEqual({
      faults: 0,
      timeCs: 5000,
      stars: 3,
      horseBox: 1,
    });
  });

  it('stores the horse of the ride with a new best result', () => {
    const store = fakeStore();
    finishRide(store, fixedClock(), clean(1), { horseBox: 3 });
    expect(store.data.progress.courses['1'].horseBox).toBe(3);
  });

  it('keeps the horse of the better old result', () => {
    const store = fakeStore();
    finishRide(store, fixedClock(), clean(1, 4000), { horseBox: 3 });
    finishRide(store, fixedClock(), clean(1, 4500), { horseBox: 2 });
    expect(store.data.progress.courses['1'].horseBox).toBe(3);
  });

  it('awards end-of-ride badges with the clock time', () => {
    const store = fakeStore();
    const out = finishRide(store, fixedClock(), clean(1));
    expect(out.awarded).toContain('clean');
    for (const id of out.awarded) expect(store.data.progress.badges[id]).toBe(NOW);
  });

  it('keeps the better old result and reports no new best', () => {
    const store = fakeStore({
      progress: { unlocked: 2, courses: { 1: { faults: 0, timeCs: 4000, stars: 3 } } },
    });
    const out = finishRide(store, fixedClock(), clean(1, 4500));
    expect(out.isNewBest).toBe(false);
    expect(out.unlockedCourse).toBeNull();
    expect(store.data.progress.courses['1'].timeCs).toBe(4000);
  });
});

describe('resetProgress', () => {
  const stableWithGuests = () => ({
    horses: {
      1: {
        ...createStartHorse({ name: 'Blitz' }),
        coat: 'grey',
        boxState: 'dirty',
        blanket: true,
        boost: true,
      },
      3: createMoveInHorse(3),
      7: createMoveInHorse(7),
    },
    selectedBox: 3,
    caredCount: 7,
    metBoxes: [2, 3, 7],
    nameAnswered: true,
  });

  it('resets the progress fields and leaves the settings alone (rule 48)', () => {
    const store = fakeStore({
      settings: { musicVolume: 0.1, stableHelpSeen: true },
      progress: { unlocked: 3, jumps: 12, finishedRides: 4, badges: { firstJump: NOW } },
    });
    resetProgress(store);
    expect(store.data.progress).toMatchObject({
      unlocked: 1,
      jumps: 0,
      finishedRides: 0,
      courses: {},
      badges: {},
    });
    expect(store.data.settings).toMatchObject({ musicVolume: 0.1, stableHelpSeen: true });
  });

  it('also resets the stable: only the start horse stays, in the basic state (R33)', () => {
    const store = fakeStore({ stable: stableWithGuests() });
    resetProgress(store);
    expect(store.data.stable).toMatchObject({
      selectedBox: 1,
      caredCount: 0,
      metBoxes: [],
      nameAnswered: true,
    });
    expect(Object.keys(store.data.stable.horses)).toEqual(['1']);
    expect(store.data.stable.horses[1]).toEqual({
      ...createStartHorse({ name: 'Blitz' }),
      coat: 'grey',
    });
  });
});
