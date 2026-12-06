// Test doubles for the application ports: store, clock and rng. Used by the application tests only.
import { PROGRESS_DEFAULTS } from '../../src/domain/progress/progress.js';
import { stableDefaults } from '../../src/application/stable-schema.js';
import { createRng } from '../../src/domain/sim/rng.js';

/** In-memory store implementing the store port { get, update, updateThrough, onChange }. */
export function fakeStore({ settings = {}, stable = {}, progress = {} } = {}) {
  const data = {
    settings: { aidFree: true, aidCourse: false, camera: 'follow', ...settings },
    stable: { ...stableDefaults(), ...stable },
    progress: { ...structuredClone(PROGRESS_DEFAULTS), ...progress },
  };
  const listeners = new Map();
  const update = (section, fn) => {
    data[section] = fn(structuredClone(data[section]));
    for (const listener of listeners.get(section) ?? []) listener(structuredClone(data[section]));
    return structuredClone(data[section]);
  };
  return {
    data,
    get: (section) => structuredClone(data[section]),
    update,
    /** Same as `update`; a test simulates another tab by changing `data` before the call. */
    updateThrough: update,
    onChange(section, fn) {
      if (!listeners.has(section)) listeners.set(section, new Set());
      listeners.get(section).add(fn);
      return () => listeners.get(section).delete(fn);
    },
  };
}

export const fixedClock = (iso = '2026-01-02T03:04:05.000Z') => ({ nowIso: () => iso });

export const seededRng = (seed = 1) => createRng(seed);
