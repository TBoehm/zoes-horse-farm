import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { assetUrl, createResponsiveBudget, loadAssets } from './asset-loader.js';

const entries = [
  { id: 'stable-wood', edge: 128 },
  { id: 'stable-straw', edge: 128 },
  { id: 'stable-brick', edge: 128 },
];
const fakeTexture = (name) => ({
  name,
  disposed: 0,
  dispose() {
    this.disposed += 1;
  },
});

describe('assetUrl', () => {
  it('builds the relative url of a texture file from id and edge', () => {
    expect(assetUrl({ id: 'stable-wood', edge: 256 })).toBe(
      'media/stable/textures/stable-wood-256.webp',
    );
  });
});

describe('loadAssets', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('returns every texture by id when all loads succeed', async () => {
    const load = vi.fn(async (url, entry) => fakeTexture(entry.id));
    const result = await loadAssets({ entries, load, timeoutMs: 8000 });
    expect(result.failed).toEqual([]);
    expect(Object.keys(result.textures)).toEqual(['stable-wood', 'stable-straw', 'stable-brick']);
    expect(load).toHaveBeenCalledWith('media/stable/textures/stable-wood-128.webp', entries[0]);
  });

  it('puts a missing file (rejection) into failed and keeps the others', async () => {
    const load = async (url, entry) => {
      if (entry.id === 'stable-straw') throw new Error('404');
      return fakeTexture(entry.id);
    };
    const result = await loadAssets({ entries, load, timeoutMs: 8000 });
    expect(result.failed).toEqual(['stable-straw']);
    expect(Object.keys(result.textures)).toEqual(['stable-wood', 'stable-brick']);
  });

  it('puts a broken file (load resolves to nothing) into failed', async () => {
    const load = async (url, entry) => (entry.id === 'stable-wood' ? null : fakeTexture(entry.id));
    const result = await loadAssets({ entries, load, timeoutMs: 8000 });
    expect(result.failed).toEqual(['stable-wood']);
  });

  it('survives a load that throws synchronously', async () => {
    const load = (url, entry) => {
      if (entry.id === 'stable-brick') throw new Error('boom');
      return Promise.resolve(fakeTexture(entry.id));
    };
    const result = await loadAssets({ entries, load, timeoutMs: 8000 });
    expect(result.failed).toEqual(['stable-brick']);
  });

  it('fails exactly the ids that miss the shared time limit and frees late textures', async () => {
    const late = fakeTexture('late');
    const load = (url, entry) =>
      entry.id === 'stable-brick'
        ? new Promise((resolve) => setTimeout(() => resolve(late), 20000))
        : Promise.resolve(fakeTexture(entry.id));
    const promise = loadAssets({ entries, load, timeoutMs: 8000 });
    await vi.advanceTimersByTimeAsync(8000);
    const result = await promise;
    expect(result.failed).toEqual(['stable-brick']);
    expect(Object.keys(result.textures)).toEqual(['stable-wood', 'stable-straw']);
    expect(late.disposed).toBe(0);
    await vi.advanceTimersByTimeAsync(12000);
    expect(late.disposed).toBe(1);
  });

  it('still gives up on files that do not come while the page is responsive', async () => {
    const load = (url, entry) =>
      entry.id === 'stable-wood' ? Promise.resolve(fakeTexture('wood')) : new Promise(() => {});
    const promise = loadAssets({ entries, load, timeoutMs: 8000 });
    await vi.advanceTimersByTimeAsync(7750);
    expect(vi.getTimerCount()).toBe(1); // the limit has not fired yet
    await vi.advanceTimersByTimeAsync(250);
    const result = await promise;
    expect(result.failed).toEqual(['stable-straw', 'stable-brick']);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('does not wait for the time limit when everything has arrived', async () => {
    const load = async (url, entry) => fakeTexture(entry.id);
    const result = await loadAssets({ entries, load, timeoutMs: 8000 });
    expect(result.failed).toEqual([]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('never rejects, also for an empty or missing list', async () => {
    await expect(
      loadAssets({ entries: [], load: async () => null, timeoutMs: 10 }),
    ).resolves.toEqual({
      textures: {},
      failed: [],
    });
    await expect(loadAssets({ load: async () => null, timeoutMs: 10 })).resolves.toEqual({
      textures: {},
      failed: [],
    });
  });
});

describe('createResponsiveBudget', () => {
  const beats = (budget, count, stepMs, startMs = 0) => {
    let expired = false;
    for (let i = 1; i <= count; i += 1) expired = budget.beat(startMs + i * stepMs);
    return expired;
  };

  it('expires after 32 on-time beats of 250 ms against 8000 ms, not after 31', () => {
    expect(beats(createResponsiveBudget({ limitMs: 8000, beatMs: 250 }), 31, 250)).toBe(false);
    expect(beats(createResponsiveBudget({ limitMs: 8000, beatMs: 250 }), 32, 250)).toBe(true);
  });

  it('counts a gap of 12 s (the page was stuck) as twice a beat', () => {
    const budget = createResponsiveBudget({ limitMs: 8000, beatMs: 250 });
    expect(budget.beat(12000)).toBe(false);
    expect(budget.waitedMs).toBe(500);
  });

  it('counts beats that a throttled page delivers every second as 500 ms each: 16 expire it', () => {
    expect(beats(createResponsiveBudget({ limitMs: 8000, beatMs: 250 }), 15, 1000)).toBe(false);
    expect(beats(createResponsiveBudget({ limitMs: 8000, beatMs: 250 }), 16, 1000)).toBe(true);
  });

  it('counts a clock that jumps backwards as nothing', () => {
    const budget = createResponsiveBudget({ limitMs: 8000, beatMs: 250 });
    budget.beat(1000);
    const before = budget.waitedMs;
    expect(budget.beat(400)).toBe(false);
    expect(budget.waitedMs).toBe(before);
  });
});
