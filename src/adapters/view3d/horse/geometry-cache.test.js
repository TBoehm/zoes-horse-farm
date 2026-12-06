import { describe, expect, it } from 'vitest';
import { createGpuEpoch } from '../resilience.js';
import { createGeometryCache } from './geometry-cache.js';

/** Stand-in for a geometry; counts the calls of dispose(). */
function fakeGeometry(label) {
  return {
    label,
    disposed: 0,
    dispose() {
      this.disposed += 1;
    },
  };
}

function setup(options = {}) {
  const released = [];
  const cache = createGeometryCache({
    release: (g) => {
      released.push(g);
      g?.dispose();
    },
    ...options,
  });
  const built = [];
  const build = (label) => () => {
    const g = fakeGeometry(label);
    built.push(g);
    return g;
  };
  return { cache, released, built, build };
}

const BODY_LOW = { part: 'body', detail: 'low', size: 'horse' };

describe('geometry cache', () => {
  it('builds once per key and hands out the same object', () => {
    const { cache, built, build } = setup();
    const a = cache.acquire(BODY_LOW, build('a'));
    const b = cache.acquire({ ...BODY_LOW }, build('b'));
    expect(a).toBe(b);
    expect(built).toHaveLength(1);
  });

  it('keeps part, detail and size apart', () => {
    const { cache, built, build } = setup();
    const keys = [
      BODY_LOW,
      { ...BODY_LOW, part: 'tack' },
      { ...BODY_LOW, detail: 'medium' },
      { ...BODY_LOW, size: 'pony' },
    ];
    const geometries = keys.map((k, i) => cache.acquire(k, build(String(i))));
    expect(new Set(geometries).size).toBe(4);
    expect(built).toHaveLength(4);
  });

  it('counts the users', () => {
    const { cache, build } = setup();
    expect(cache.count(BODY_LOW)).toBe(0);
    cache.acquire(BODY_LOW, build('a'));
    cache.acquire(BODY_LOW, build('a'));
    cache.acquire(BODY_LOW, build('a'));
    expect(cache.count(BODY_LOW)).toBe(3);
    cache.release(BODY_LOW);
    expect(cache.count(BODY_LOW)).toBe(2);
  });

  it('frees the geometry when the last user lets go, exactly once', () => {
    const { cache, released, built, build } = setup();
    for (let i = 0; i < 8; i++) cache.acquire(BODY_LOW, build('a'));
    for (let i = 0; i < 7; i++) cache.release(BODY_LOW);
    expect(released).toHaveLength(0);
    expect(built[0].disposed).toBe(0);
    cache.release(BODY_LOW);
    expect(released).toEqual([built[0]]);
    expect(built[0].disposed).toBe(1);
    expect(cache.count(BODY_LOW)).toBe(0);
    expect(cache.entries()).toEqual([]);
  });

  it('ignores a release that has no user or no entry', () => {
    const { cache, released, build } = setup();
    cache.release(BODY_LOW);
    cache.acquire(BODY_LOW, build('a'));
    cache.release(BODY_LOW);
    cache.release(BODY_LOW);
    cache.release(BODY_LOW);
    expect(released).toHaveLength(1);
    expect(cache.count(BODY_LOW)).toBe(0);
  });

  it('builds again after the geometry was freed', () => {
    const { cache, built, build } = setup();
    const first = cache.acquire(BODY_LOW, build('a'));
    cache.release(BODY_LOW);
    const second = cache.acquire(BODY_LOW, build('b'));
    expect(second).not.toBe(first);
    expect(built).toHaveLength(2);
  });

  it('throws when there is no entry and nothing to build it with', () => {
    const { cache, build } = setup();
    expect(() => cache.acquire(BODY_LOW)).toThrow(Error);
    const g = cache.acquire(BODY_LOW, build('a'));
    expect(cache.acquire(BODY_LOW)).toBe(g);
    expect(cache.count(BODY_LOW)).toBe(2);
  });

  it('lists the entries in insertion order', () => {
    const { cache, build } = setup();
    cache.acquire({ part: 'tack', detail: 'low', size: 'horse' }, build('t'));
    cache.acquire(BODY_LOW, build('b'));
    cache.acquire(BODY_LOW, build('b'));
    expect(cache.entries()).toEqual([
      { part: 'tack', detail: 'low', size: 'horse', count: 1 },
      { part: 'body', detail: 'low', size: 'horse', count: 2 },
    ]);
  });

  it('with retain: frees the GPU buffers at zero but keeps the object for the next user', () => {
    const { cache, released, built, build } = setup({ retain: true });
    const first = cache.acquire(BODY_LOW, build('a'));
    cache.release(BODY_LOW);
    expect(released).toEqual([first]);
    expect(first.disposed).toBe(1);
    const second = cache.acquire(BODY_LOW, build('b'));
    expect(second).toBe(first);
    expect(built).toHaveLength(1);
    expect(cache.count(BODY_LOW)).toBe(1);
    // a release at zero does nothing, also when the object is retained
    cache.release(BODY_LOW);
    cache.release(BODY_LOW);
    expect(released).toHaveLength(2);
  });

  it('dispose frees everything that is still held, also what is retained, and empties the cache', () => {
    const { cache, released, build } = setup({ retain: true });
    const a = cache.acquire(BODY_LOW, build('a'));
    const t = cache.acquire({ ...BODY_LOW, part: 'tack' }, build('t'));
    const c = cache.acquire({ ...BODY_LOW, part: 'calmBody' }, build('c'));
    cache.release({ ...BODY_LOW, part: 'calmBody' }); // retained, count 0
    released.length = 0;
    cache.dispose();
    expect(released).toHaveLength(3);
    for (const g of [a, t, c]) expect(released).toContain(g);
    expect(cache.entries()).toEqual([]);
    expect(cache.count(BODY_LOW)).toBe(0);
  });

  it('dispose without retain frees each held geometry once', () => {
    const { cache, released, build } = setup();
    const a = cache.acquire(BODY_LOW, build('a'));
    cache.acquire(BODY_LOW, build('a'));
    cache.dispose();
    expect(released).toEqual([a]);
    expect(a.disposed).toBe(1);
  });

  it('falls back to disposing the geometry itself when no release is given', () => {
    const cache = createGeometryCache();
    const g = cache.acquire(BODY_LOW, () => fakeGeometry('a'));
    cache.release(BODY_LOW);
    expect(g.disposed).toBe(1);
  });

  it('does not dispose an object that was reported lost before the loss (GPU epoch)', () => {
    const epoch = createGpuEpoch();
    const cache = createGeometryCache({ release: epoch.release });
    const before = cache.acquire(BODY_LOW, () => fakeGeometry('before'));
    epoch.contextLost([before]);
    epoch.contextRestored();
    // freed after the restore: forgotten, no GL call on a handle of the lost context
    cache.release(BODY_LOW);
    expect(before.disposed).toBe(0);
    // built after the restore: disposed normally
    const after = cache.acquire(BODY_LOW, () => fakeGeometry('after'));
    cache.release(BODY_LOW);
    expect(after.disposed).toBe(1);
  });
});
