// The real store together with the stable schema (migration, sanitizing) and the stable service.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createStore, SAVE_KEY } from './local-store.js';
import { SAVE_VERSION } from '../../application/save-schema.js';
import '../../application/settings-schema.js';
import {
  applyRideNeeds,
  careFor,
  horseView,
  moveIn,
  pendingMoveIns,
  renameHorse,
  resetStable,
  selectHorse,
  setHorseAppearance,
  setNameAnswered,
  stableView,
  syncMoveIns,
} from '../../application/stable-service.js';
import { resetProgress } from '../../application/progress-service.js';
import { createMoveInHorse } from '../../domain/stable/horse-record.js';

function failingStorage() {
  return {
    getItem: () => null,
    setItem: () => {
      throw new Error('QuotaExceededError');
    },
    removeItem: () => {},
  };
}

function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    map,
  };
}

const env = { defaultLang: 'en' };
const open = (backend) => createStore({ backend, sessionBackend: memoryStorage(), env });
const saved = (backend) => JSON.parse(backend.getItem(SAVE_KEY));
const withSave = (save) => memoryStorage({ [SAVE_KEY]: JSON.stringify(save) });

const V1 = {
  version: 1,
  settings: { lang: 'de', aidFree: false, musicVolume: 0.2, future: { a: 1 } },
  horse: { name: 'Blitz', coat: 'grey', marking: 'snip', nameAnswered: true },
  progress: {
    unlocked: 3,
    courses: { 1: { faults: 0, timeCs: 9000, stars: 3, date: '2026-01-01T00:00:00.000Z' } },
    jumps: 42,
    finishedRides: 5,
    badges: { firstJump: '2026-01-02T00:00:00.000Z' },
  },
  unknownSection: { keep: 'me' },
};

describe('opening a version 1 save', () => {
  it('turns the single horse into the start horse in box 1 (A1-A3)', () => {
    const store = open(withSave(V1));
    expect(store.get('stable')).toMatchObject({
      selectedBox: 1,
      caredCount: 0,
      metBoxes: [],
      nameAnswered: true,
    });
    expect(store.get('stable').horses[1]).toMatchObject({
      name: 'Blitz',
      coat: 'grey',
      marking: 'snip',
      size: 'horse',
      extrasGiven: 0,
      boxState: 'clean',
      blanket: false,
      needs: { hunger: false, thirst: false, sweaty: false, grooming: null },
    });
    expect(Object.keys(store.get('stable').horses)).toEqual(['1']);
  });

  it('keeps progress and settings (A4)', () => {
    const store = open(withSave(V1));
    expect(store.get('progress')).toMatchObject(V1.progress);
    expect(store.get('settings')).toMatchObject(V1.settings);
    expect(store.get('settings').stableHelpSeen).toBe(false);
  });

  it('writes version 2 with stable and keeps the old horse area (A8)', () => {
    const backend = withSave(V1);
    const store = open(backend);
    store.flush();
    expect(saved(backend).version).toBe(SAVE_VERSION);
    expect(saved(backend).horse).toEqual(V1.horse);
    expect(saved(backend).unknownSection).toEqual(V1.unknownSection);
    expect(saved(backend).stable.horses[1].name).toBe('Blitz');
  });

  it('a later change is kept at the next start, with no second takeover (A5)', () => {
    const backend = withSave(V1);
    const store = open(backend);
    renameHorse(store, 1, 'Sturm');
    setHorseAppearance(store, 1, { coat: 'black' });
    const again = open(backend);
    expect(again.get('stable').horses[1]).toMatchObject({ name: 'Sturm', coat: 'black' });
    expect(saved(backend).version).toBe(SAVE_VERSION);
    expect(saved(backend).horse).toEqual(V1.horse);
  });
});

describe('writing through on a stored version 1 save', () => {
  it('creates the stable area from the stored horse instead of saving a stable-less version 2', () => {
    const backend = withSave(V1);
    const store = open(backend);
    // another (old) tab overwrites the save with a version 1 state
    backend.setItem(SAVE_KEY, JSON.stringify({ ...V1, horse: { ...V1.horse, name: 'Old' } }));
    store.updateThrough('settings', (settings) => ({ ...settings, aidFree: true }));
    expect(saved(backend).version).toBe(SAVE_VERSION);
    expect(saved(backend).stable.horses[1].name).toBe('Old');
  });
});

describe('a new save', () => {
  it('starts with the defaults', () => {
    const store = open(memoryStorage());
    expect(store.get('stable').horses[1]).toMatchObject({
      name: null,
      coat: 'bay',
      marking: 'star',
    });
    expect(store.get('stable').selectedBox).toBe(1);
  });

  it('starts with a broken stable area (A19)', () => {
    const store = open(withSave({ version: 2, stable: 'broken' }));
    expect(store.get('stable').horses[1].coat).toBe('bay');
  });

  it('keeps unknown sections and the old horse area in the stored JSON (A22)', () => {
    const backend = withSave({
      version: 2,
      other: { a: 1 },
      horse: { name: 'x' },
      stable: { caredCount: 3 },
    });
    const store = open(backend);
    renameHorse(store, 1, 'Sturm');
    expect(saved(backend).other).toEqual({ a: 1 });
    expect(saved(backend).horse).toEqual({ name: 'x' });
  });
});

describe('every service change is saved at once (A12-A18)', () => {
  const finished = { faults: 0, timeCs: 1, stars: 1 };
  const reload = (backend) => open(backend);

  const stableWithThree = () => {
    const backend = withSave({
      version: 2,
      progress: { courses: { 1: finished, 3: finished } },
    });
    const store = open(backend);
    syncMoveIns(store);
    moveIn(store, 2);
    moveIn(store, 3);
    return { backend, store };
  };

  it('name, size, coat and marking of box 3 survive a reload without a flush (A12, A16)', () => {
    const { backend, store } = stableWithThree();
    renameHorse(store, 3, 'Sternschnuppe');
    setHorseAppearance(store, 3, { size: 'pony', coat: 'dun', marking: 'blaze' });
    expect(horseView(reload(backend), 3)).toMatchObject({
      name: 'Sternschnuppe',
      size: 'pony',
      coat: 'dun',
      marking: 'blaze',
    });
  });

  it('partial care progress, extras, box state and blanket survive (A13, A14)', () => {
    const { backend, store } = stableWithThree();
    applyRideNeeds(store, 1);
    expect(horseView(reload(backend), 1).boxState).toBe('dirty');
    careFor(store, 1, { type: 'groomStroke', tool: 'curry', spot: 'croup' });
    careFor(store, 1, { type: 'groomStroke', tool: 'curry', spot: 'croup' });
    careFor(store, 1, { type: 'groomStroke', tool: 'dandy', spot: 'legFL' });
    careFor(store, 1, { type: 'feed', food: 'hay' });
    careFor(store, 1, { type: 'feed', food: 'apple' });
    careFor(store, 1, { type: 'muckOut' });
    careFor(store, 1, { type: 'blanket', on: true });
    const again = reload(backend);
    expect(again.get('stable').horses[1]).toEqual(store.get('stable').horses[1]);
    expect(horseView(again, 1)).toMatchObject({
      extrasLeft: 2,
      boxState: 'mucked',
      blanket: true,
      open: ['thirst', 'grooming', 'sweaty'],
    });
    expect(horseView(again, 1).grooming.curry.croup).toBe(2);
  });

  it('a dry walk counts at its start: a reload during the run finds sweaty done and the horse counted once (E9)', () => {
    const backend = withSave({
      version: 2,
      stable: {
        caredCount: 0,
        horses: {
          1: {
            needs: { hunger: false, thirst: false, sweaty: true, grooming: null },
            boxState: 'clean',
          },
        },
      },
    });
    const store = open(backend);
    expect(careFor(store, 1, { type: 'dryWalk' })).toMatchObject({ reaction: 'walkStart' });
    // the page is closed before the run ends: nothing but the saved state is left
    const again = reload(backend);
    expect(horseView(again, 1).open).toEqual([]);
    expect(again.get('stable').horses[1].needs.sweaty).toBe(false);
    expect(again.get('stable').caredCount).toBe(1);
  });

  it('bedding down leaves a clean box after a reload (A14)', () => {
    const { backend, store } = stableWithThree();
    applyRideNeeds(store, 1);
    careFor(store, 1, { type: 'muckOut' });
    careFor(store, 1, { type: 'bedDown' });
    expect(horseView(reload(backend), 1).boxState).toBe('clean');
  });

  it.each([
    [4, 7],
    [14, 8],
  ])(
    'the care counter %i to the next one meets box %i and survives a reload (A37)',
    (from, box) => {
      const hungry = { needs: { hunger: true, thirst: false, sweaty: false, grooming: null } };
      const backend = withSave({
        version: 2,
        stable: { caredCount: from, horses: { 1: hungry } },
      });
      const store = open(backend);
      const result = careFor(store, 1, { type: 'feed', food: 'hay' });
      expect(result.newHorses).toContain(box);
      const again = reload(backend);
      expect(again.get('stable').caredCount).toBe(from + 1);
      expect(again.get('stable').metBoxes).toContain(box);
      expect(stableView(again).pending).toContain(box);
    },
  );

  it('a moved-in horse has its defaults after a reload and is no longer pending (A42)', () => {
    const { backend } = stableWithThree();
    const again = reload(backend);
    expect(again.get('stable').horses[3]).toEqual(createMoveInHorse(3));
    expect(pendingMoveIns(again)).not.toContain(3);
    expect(pendingMoveIns(again)).not.toContain(2);
  });

  it('selected box, counter, met boxes and pending move-ins survive (A15)', () => {
    const backend = withSave({ version: 2, progress: { courses: { 1: finished } } });
    const store = open(backend);
    syncMoveIns(store);
    moveIn(store, 2);
    selectHorse(store, 2);
    store.update('progress', (progress) => ({
      ...progress,
      courses: { 1: finished, 3: finished },
    }));
    syncMoveIns(store);
    const view = stableView(reload(backend));
    expect(view).toMatchObject({ selectedBox: 2, caredCount: 0, pending: [3] });
    expect(reload(backend).get('stable').metBoxes).toEqual([2, 3]);
  });

  it('the name answer survives (A5, A16)', () => {
    const backend = withSave({ version: 2 });
    setNameAnswered(open(backend));
    expect(stableView(reload(backend)).nameAnswered).toBe(true);
  });

  it('stableHelpSeen survives (A17)', () => {
    const backend = withSave({ version: 2 });
    open(backend).update('settings', (settings) => ({ ...settings, stableHelpSeen: true }));
    expect(reload(backend).get('settings').stableHelpSeen).toBe(true);
  });

  it('deleting the progress resets the stable and the reload agrees (A50)', () => {
    const { backend, store } = stableWithThree();
    selectHorse(store, 3);
    resetProgress(store);
    const again = reload(backend);
    expect(again.get('stable')).toEqual(store.get('stable'));
    expect(Object.keys(again.get('stable').horses)).toEqual(['1']);
    expect(again.get('stable')).toMatchObject({ selectedBox: 1, metBoxes: [] });
  });

  it('without a working storage the changes stay in memory and the notice shows once (A18)', () => {
    const store = createStore({
      backend: failingStorage(),
      sessionBackend: memoryStorage(),
      env,
      noticeMarker: null,
    });
    store.update('progress', (progress) => ({
      ...progress,
      courses: { 1: finished, 3: finished },
    }));
    syncMoveIns(store);
    moveIn(store, 3);
    selectHorse(store, 3);
    expect(stableView(store).selectedBox).toBe(3);
    careFor(store, 1, { type: 'pet' });
    renameHorse(store, 1, 'Blitz');
    applyRideNeeds(store, 1);
    careFor(store, 1, { type: 'feed', food: 'hay' });
    expect(store.canSave).toBe(false);
    expect(horseView(store, 1)).toMatchObject({ name: 'Blitz' });
    expect(horseView(store, 1).open).not.toContain('hunger');
    expect(store.shouldShowSaveNotice()).toBe(true);
    expect(store.shouldShowSaveNotice()).toBe(false);
  });

  it('a horse is cared for to the end and counted although nothing can be written (E11)', () => {
    const hungry = { needs: { hunger: true, thirst: false, sweaty: false, grooming: null } };
    const readable = JSON.stringify({
      version: 2,
      stable: { caredCount: 0, horses: { 1: hungry } },
    });
    const store = createStore({
      backend: { getItem: () => readable, setItem: failingStorage().setItem, removeItem: () => {} },
      sessionBackend: memoryStorage(),
      env,
      noticeMarker: null,
    });
    expect(horseView(store, 1).open).toEqual(['hunger']);
    expect(store.get('stable').caredCount).toBe(0);
    careFor(store, 1, { type: 'feed', food: 'hay' });
    expect(store.canSave).toBe(false);
    expect(horseView(store, 1).open).toEqual([]);
    expect(store.get('stable').caredCount).toBe(1);
  });
});

describe('unknown data stays (A22)', () => {
  it('unknown fields of the stable area and of a horse stay through service changes', () => {
    const backend = withSave({
      version: 2,
      stable: { future: 1, horses: { 1: { mood: 'happy' }, 9: { keep: true } } },
    });
    const store = open(backend);
    renameHorse(store, 1, 'Blitz');
    const stored = saved(backend).stable;
    expect(stored.future).toBe(1);
    expect(stored.horses[1].mood).toBe('happy');
    expect(stored.horses[9]).toEqual({ keep: true });
  });

  it('deleting the progress keeps the settings and the old horse area', () => {
    const backend = withSave({ ...V1 });
    const store = open(backend);
    resetStable(store);
    resetProgress(store);
    expect(saved(backend).horse).toEqual(V1.horse);
    expect(saved(backend).settings).toMatchObject(V1.settings);
  });
});

describe('time passing (N1, N4)', () => {
  afterEach(() => vi.useRealTimers());

  it('five days later the stable is exactly as it was: needs, extras, box state and blankets', () => {
    const backend = withSave({
      version: 2,
      stable: {
        caredCount: 3,
        metBoxes: [3],
        horses: {
          1: { needs: { hunger: true, thirst: true, sweaty: true }, boxState: 'dirty' },
          3: { size: 'pony', blanket: true, boxState: 'mucked', needs: { hunger: true } },
        },
      },
    });
    vi.useFakeTimers({ now: new Date('2026-12-01T10:00:00Z') });
    const before = open(backend);
    const stableBefore = structuredClone(before.get('stable'));
    vi.setSystemTime(new Date('2026-12-06T10:00:00Z'));
    const later = open(backend);
    expect(later.get('stable')).toEqual(stableBefore);
    for (const box of [1, 3]) expect(horseView(later, box)).toEqual(horseView(before, box));
    expect(stableView(later)).toEqual(stableView(before));
  });
});
