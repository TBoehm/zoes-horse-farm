// Limits, fixed gear allowance and memory of the stable (STA-012, rule 9 of the stable concept).
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { installFakeCanvas } from '../../../../tests/support/fake-canvas.js';
import { stableAssetPlan } from './stable-asset-plan.js';
import { createGpuTracker } from '../../../../tests/support/gpu-tracker.js';
import {
  insideStats,
  outdoorStats,
  pastureStats,
  sceneStats,
} from '../../../../tests/support/scene-stats.js';
import { SPOTS } from '../../../domain/stable/grooming.js';
import { createGpuEpoch, detachFromLostContext } from '../resilience.js';
import { STABLE_SEED, createRng } from '../textures.js';
import { createWorld } from '../world.js';
import { createStableScene } from './stable-scene.js';
import {
  GEAR_ALLOWANCE,
  LEAD_LOAD,
  SHADOW_TRIANGLES,
  STABLE_LIMITS,
  STABLE_STATIC_MB,
  gearAllowance,
  horseLoad,
  pastureHorses,
  stableHorses,
} from './stable-budget.js';
import { horseTier, pastureTier } from './stable-lod.js';
import {
  QUALITY_PRESETS,
  estimateGpuMemoryMB,
  estimateStableMB,
  fitPresetToBudget,
} from '../quality.js';
import {
  HORSE_EXTRAS,
  HORSE_GEOMETRY,
  horseDrawCalls,
  horseGeometryBytes,
  horseTriangles,
} from '../horse/render-metrics.js';

const LEVELS = ['low', 'medium', 'high'];
const MIB = 1024 * 1024;
const ALL_BOXES = [1, 2, 3, 4, 5, 6, 7, 8];
const occupied = (size) => ALL_BOXES.map((box) => ({ box, size }));

describe('limits', () => {
  it('holds the limits of the architecture per level and is frozen', () => {
    // STA-025a: the limits of the whole plan of STA-025a + STA-025b (before: 40000 / 20 / 5500,
    // 50000 / 24 / 8000, 110000 / 30 / 9000)
    // STA-028 adds the yard (outdoorTriangles): its own budget, one draw call more in the limits
    // STA-033a adds the pasture (pastureMeshTriangles, pastureTriangles) and raises `triangles` of low and
    // medium (42500 -> 43500, 51500 -> 52300; decision of the user 2026-12-12)
    expect(STABLE_LIMITS.low).toEqual({
      triangles: 43500,
      drawCalls: 22,
      staticTriangles: 8000,
      outdoorTriangles: 3000,
      pastureMeshTriangles: 1500,
      pastureTriangles: 43000,
    });
    expect(STABLE_LIMITS.medium).toEqual({
      triangles: 52300,
      drawCalls: 26,
      staticTriangles: 9500,
      outdoorTriangles: 4500,
      pastureMeshTriangles: 1600,
      pastureTriangles: 46300,
    });
    expect(STABLE_LIMITS.high).toEqual({
      triangles: 110500,
      drawCalls: 30,
      staticTriangles: 9500,
      outdoorTriangles: 7000,
      pastureMeshTriangles: 1800,
      pastureTriangles: 138000,
    });
    expect(Object.isFrozen(STABLE_LIMITS)).toBe(true);
    expect(Object.isFrozen(STABLE_LIMITS.low)).toBe(true);
  });

  it('holds the static megabytes per level', () => {
    expect(STABLE_STATIC_MB).toEqual({ low: 1.5, medium: 1.75, high: 2 });
  });
});

describe('gear allowance', () => {
  it('is frozen and has a blanket and a saddle entry per detail level', () => {
    expect(Object.isFrozen(GEAR_ALLOWANCE)).toBe(true);
    for (const kind of ['blanket', 'saddle']) {
      expect(Object.isFrozen(GEAR_ALLOWANCE[kind])).toBe(true);
      for (const detail of LEVELS) {
        const entry = GEAR_ALLOWANCE[kind][detail];
        expect(Object.isFrozen(entry)).toBe(true);
        expect(entry.triangles).toBeGreaterThan(0);
        expect(entry.drawCalls).toBeGreaterThan(0);
        expect(entry.bytes).toBeGreaterThan(0);
      }
    }
  });

  it.each(LEVELS)('covers the saddle gear and the reins of the horse model on %s', (detail) => {
    const saddle = GEAR_ALLOWANCE.saddle[detail];
    const tack = HORSE_GEOMETRY.horse.tack[detail];
    expect(saddle.triangles).toBeGreaterThanOrEqual(tack.triangles + HORSE_EXTRAS.reins.triangles);
    expect(saddle.bytes).toBeGreaterThanOrEqual(tack.bytes + HORSE_EXTRAS.reins.bytes);
    expect(saddle.drawCalls).toBeGreaterThanOrEqual(
      horseDrawCalls({ tier: 'full', tack: true }) - horseDrawCalls({ tier: 'full', tack: false }),
    );
  });

  it.each(LEVELS)('saddle is at least the blanket on %s', (detail) => {
    for (const key of ['triangles', 'drawCalls', 'bytes']) {
      expect(GEAR_ALLOWANCE.saddle[detail][key]).toBeGreaterThanOrEqual(
        GEAR_ALLOWANCE.blanket[detail][key],
      );
    }
  });

  it('a blanket is about 30 percent of the body', () => {
    for (const detail of LEVELS) {
      const body = HORSE_GEOMETRY.horse.body[detail].triangles;
      expect(GEAR_ALLOWANCE.blanket[detail].triangles).toBeGreaterThanOrEqual(body * 0.3);
    }
  });

  it('gearAllowance picks the saddle for the focus horse and the blanket otherwise', () => {
    for (const detail of LEVELS) {
      expect(gearAllowance({ detail, focus: true })).toBe(GEAR_ALLOWANCE.saddle[detail]);
      expect(gearAllowance({ detail, focus: false })).toBe(GEAR_ALLOWANCE.blanket[detail]);
      expect(gearAllowance({ detail })).toBe(GEAR_ALLOWANCE.blanket[detail]);
    }
  });

  it('an unknown detail counts as low', () => {
    expect(gearAllowance({ detail: 'x', focus: true })).toBe(GEAR_ALLOWANCE.saddle.low);
  });
});

describe('stableHorses', () => {
  it.each(LEVELS)('follows horseTier for every focus box on %s', (level) => {
    for (const focusBox of [...ALL_BOXES, null]) {
      const horses = stableHorses({ level, boxes: occupied('horse'), focusBox });
      expect(horses).toHaveLength(8);
      for (const h of horses) {
        const tier = horseTier({ level, box: h.box, focusBox });
        expect(h).toMatchObject({ size: 'horse', tier: tier.tier, detail: tier.detail });
        expect(h.focus).toBe(h.box === focusBox);
      }
    }
  });

  it('a focus on a free box means nobody is in front of the camera', () => {
    const horses = stableHorses({ level: 'high', boxes: [{ box: 1, size: 'horse' }], focusBox: 5 });
    expect(horses).toEqual([
      { box: 1, size: 'horse', tier: 'full', detail: 'medium', focus: false },
    ]);
  });

  it('keeps the size of each horse', () => {
    const horses = stableHorses({
      level: 'low',
      boxes: [
        { box: 1, size: 'horse' },
        { box: 2, size: 'pony' },
      ],
      focusBox: 2,
    });
    expect(horses.map((h) => h.size)).toEqual(['horse', 'pony']);
  });

  it('no boxes give no horses', () => {
    expect(stableHorses({ level: 'low', boxes: [], focusBox: null })).toEqual([]);
  });
});

describe('the shadow spot (D5)', () => {
  it('is a fan of 16 triangles per horse and counts in the load of every horse', () => {
    expect(SHADOW_TRIANGLES).toBe(16);
    const one = { size: 'pony', tier: 'calm', detail: 'low', focus: false };
    const without = horseTriangles(one) + gearAllowance(one).triangles;
    const allowance = { gear: 'allowance' };
    expect(horseLoad([one], allowance).triangles).toBe(without + SHADOW_TRIANGLES);
    expect(horseLoad([one, one, one], allowance).triangles).toBe(3 * (without + SHADOW_TRIANGLES));
    // with the real gear the spot counts the same way
    const real = horseTriangles({ ...one, blanket: true });
    expect(horseLoad([one]).triangles).toBe(real + SHADOW_TRIANGLES);
  });
});

describe('horseLoad', () => {
  const load = (level, boxes, focusBox) => horseLoad(stableHorses({ level, boxes, focusBox }));

  it('is zero without horses', () => {
    expect(horseLoad([])).toEqual({ triangles: 0, drawCalls: 0, bytes: 0 });
  });

  it('adds the model and the allowance of one horse (gear: allowance)', () => {
    const horse = { size: 'horse', tier: 'full', detail: 'medium', focus: true };
    const gear = GEAR_ALLOWANCE.saddle.medium;
    const result = horseLoad([horse], { gear: 'allowance' });
    expect(result.triangles).toBe(horseTriangles(horse) + gear.triangles + SHADOW_TRIANGLES);
    expect(result.drawCalls).toBe(horseDrawCalls(horse) + gear.drawCalls);
    expect(result.bytes).toBe(horseGeometryBytes([horse]) + gear.bytes);
  });

  it('counts the shared calm body once for eight calm horses of one size', () => {
    const calm = { size: 'horse', tier: 'calm', detail: 'low', focus: false };
    const eight = Array.from({ length: 8 }, () => calm);
    const result = horseLoad(eight, { gear: 'allowance' });
    const gear = GEAR_ALLOWANCE.blanket.low;
    expect(result.bytes).toBe(HORSE_GEOMETRY.horse.calmBody.low.bytes + 8 * gear.bytes);
    expect(result.triangles).toBe(8 * (horseTriangles(calm) + gear.triangles + SHADOW_TRIANGLES));
  });

  it('counts the geometry once per size when horses and ponies stand together', () => {
    const calm = (size) => ({ size, tier: 'calm', detail: 'low', focus: false });
    const both = horseLoad([calm('horse'), calm('pony'), calm('horse'), calm('pony')], {
      gear: 'allowance',
    });
    const gear = GEAR_ALLOWANCE.blanket.low;
    expect(both.bytes).toBe(2 * HORSE_GEOMETRY.horse.calmBody.low.bytes + 4 * gear.bytes);
  });

  it('a pony counts like a horse', () => {
    const one = (size) => horseLoad([{ size, tier: 'full', detail: 'low', focus: false }]);
    expect(one('pony')).toEqual(one('horse'));
  });

  it.each(LEVELS)('eight horses with the stable stay within the limit on %s', (level) => {
    const limit = STABLE_LIMITS[level];
    for (const size of ['horse', 'pony']) {
      for (const focusBox of [...ALL_BOXES, null]) {
        const result = load(level, occupied(size), focusBox);
        expect(result.triangles + limit.staticTriangles).toBeLessThanOrEqual(limit.triangles);
      }
    }
    const mixed = ALL_BOXES.map((box) => ({ box, size: box % 2 ? 'horse' : 'pony' }));
    for (const focusBox of [...ALL_BOXES, null]) {
      const result = load(level, mixed, focusBox);
      expect(result.triangles + limit.staticTriangles).toBeLessThanOrEqual(limit.triangles);
    }
  });

  it('the focus horse costs the saddle allowance, the others the blanket allowance', () => {
    const withFocus = load('low', occupied('horse'), 3);
    const noFocus = load('low', occupied('horse'), null);
    expect(withFocus.triangles).toBeGreaterThan(noFocus.triangles);
  });
});

describe('horseLoad with the real gear (STA-024)', () => {
  const mixedBoxes = ALL_BOXES.map((box) => ({ box, size: box % 2 ? 'horse' : 'pony' }));
  const horsesOf = (level, focusBox) => stableHorses({ level, boxes: mixedBoxes, focusBox });

  /** The numbers of render-metrics.js, added up by hand: blanket on all, the saddle on the focus. */
  function byHand(horses) {
    let triangles = 0;
    let drawCalls = 0;
    const groups = new Map();
    for (const horse of horses) {
      const counted = { ...horse, tack: horse.focus, blanket: true, halter: true };
      triangles += horseTriangles(counted) + SHADOW_TRIANGLES;
      drawCalls += horseDrawCalls(counted);
      groups.set(horse.size, [...(groups.get(horse.size) ?? []), counted]);
    }
    let bytes = 0;
    for (const group of groups.values()) bytes += horseGeometryBytes(group);
    return { triangles, drawCalls, bytes };
  }

  it.each(LEVELS)('is the sum of render-metrics.js with every focus box on %s', (level) => {
    for (const focusBox of [...ALL_BOXES, null]) {
      const horses = horsesOf(level, focusBox);
      expect(horseLoad(horses)).toEqual(byHand(horses));
      expect(horseLoad(horses, { gear: 'real' })).toEqual(byHand(horses));
    }
  });

  it('counts a blanket on every horse and the saddle gear only on the focus horse', () => {
    const base = { size: 'horse', tier: 'full', detail: 'low' };
    const plain = horseLoad([{ ...base, focus: false }], { gear: 'real' });
    const focus = horseLoad([{ ...base, focus: true }], { gear: 'real' });
    expect(plain.triangles).toBe(horseTriangles({ ...base, blanket: true }) + SHADOW_TRIANGLES);
    expect(plain.drawCalls).toBe(horseDrawCalls({ ...base, blanket: true }));
    expect(focus.triangles).toBe(horseTriangles({ ...base, tack: true }) + SHADOW_TRIANGLES);
    expect(focus.drawCalls).toBe(3);
  });

  it('counts the blanket geometry once per size and level', () => {
    const calm = { size: 'horse', tier: 'calm', detail: 'low', focus: false };
    const one = horseLoad([calm]).bytes;
    const eight = horseLoad(Array.from({ length: 8 }, () => calm)).bytes;
    expect(eight).toBe(one + 7 * HORSE_GEOMETRY.horse.halter.low.bytes);
    // the shared geometry once, the halter of every horse of its own (STA-028)
    expect(one).toBe(
      HORSE_GEOMETRY.horse.calmBody.low.bytes +
        HORSE_GEOMETRY.horse.calmBlanket.low.bytes +
        HORSE_GEOMETRY.horse.halter.low.bytes,
    );
  });

  it("'allowance' still counts with the fixed values of STA-012 and is the default of nobody", () => {
    const horse = { size: 'horse', tier: 'full', detail: 'low', focus: false };
    const fixed = horseLoad([horse], { gear: 'allowance' });
    expect(fixed.bytes).toBe(
      horseGeometryBytes([{ ...horse, tack: false }]) + GEAR_ALLOWANCE.blanket.low.bytes,
    );
    expect(horseLoad([horse])).not.toEqual(fixed);
  });

  it.each(LEVELS)(
    'the real stable stays within the limits on %s, focus with saddle or blanket',
    (level) => {
      const limit = STABLE_LIMITS[level];
      for (const boxes of Object.values(MIXES)) {
        for (const focusBox of [...ALL_BOXES, null]) {
          const horses = stableHorses({ level, boxes, focusBox });
          const saddled = horseLoad(horses);
          expect(saddled.triangles + limit.staticTriangles).toBeLessThanOrEqual(limit.triangles);
          // the focus horse with its blanket instead of the saddle (the other state of rule 28)
          const withBlanket = horseLoad(horses.map((horse) => ({ ...horse, focus: false })));
          expect(withBlanket.triangles + limit.staticTriangles).toBeLessThanOrEqual(
            limit.triangles,
          );
        }
      }
    },
  );

  it.each(LEVELS)('the real stable needs no more memory than the arena on %s', (level) => {
    for (const ctx of [
      { cssWidth: 568, cssHeight: 320, devicePixelRatio: 2 },
      { cssWidth: 1024, cssHeight: 768, devicePixelRatio: 2 },
      { cssWidth: 1280, cssHeight: 800, devicePixelRatio: 1.5 },
    ]) {
      const arena = estimateGpuMemoryMB(QUALITY_PRESETS[level], ctx);
      for (const boxes of Object.values(MIXES)) {
        for (const focusBox of [...ALL_BOXES, null]) {
          const mb = estimateStableMB(QUALITY_PRESETS[level], ctx, {
            horses: stableHorses({ level, boxes, focusBox }),
          });
          expect(mb).toBeLessThanOrEqual(arena);
        }
      }
    }
  });

  // eight boxes, horses and ponies mixed: allowance minus real gear (same for every focus box)
  it.each([
    ['low', 1916, 0, 239832],
    ['medium', 1980, 0, 231264],
    ['high', 8360, 0, 656208],
  ])(
    'the fixed allowance exceeds the real gear on %s by %i triangles, %i calls, %i bytes',
    (level, triangles, drawCalls, bytes) => {
      for (const focusBox of ALL_BOXES) {
        const horses = horsesOf(level, focusBox);
        const real = horseLoad(horses);
        const fixed = horseLoad(horses, { gear: 'allowance' });
        expect(fixed.triangles - real.triangles).toBe(triangles);
        expect(fixed.drawCalls - real.drawCalls).toBe(drawCalls);
        expect(fixed.bytes - real.bytes).toBe(bytes);
      }
    },
  );
});

describe('estimateStableMB', () => {
  const WINDOW = { cssWidth: 1280, cssHeight: 800, devicePixelRatio: 1 };
  // the textures of the plan of the level, RGBA with a full mipmap chain (STA-025a)
  const textureMB = (level) =>
    stableAssetPlan(level).reduce((sum, { edge }) => sum + (edge ** 2 * 4 * (4 / 3)) / MIB, 0);

  it('takes the same context shapes as the arena estimate, also none at all', () => {
    for (const ctx of [undefined, {}, { cssWidth: 640 }, WINDOW]) {
      for (const level of ['low', 'medium', 'high']) {
        const preset = QUALITY_PRESETS[level];
        expect(Number.isFinite(estimateStableMB(preset, ctx)), `stable ${level}`).toBe(true);
        expect(Number.isFinite(estimateGpuMemoryMB(preset, ctx)), `arena ${level}`).toBe(true);
      }
    }
  });

  it('counts frame buffer, baseline, textures and static part of the empty stable on low', () => {
    // no antialiasing: two colour buffers and one depth buffer of 4 bytes per pixel
    const frame = (1280 * 800 * 12) / MIB;
    const expected = frame + 16 + textureMB('low') + STABLE_STATIC_MB.low;
    expect(estimateStableMB(QUALITY_PRESETS.low, WINDOW)).toBeCloseTo(expected, 6);
  });

  it('counts the multisampled frame buffer like the arena', () => {
    const preset = { ...QUALITY_PRESETS.low, antialias: true };
    const plain = estimateStableMB(QUALITY_PRESETS.low, WINDOW);
    const aa = estimateStableMB(preset, WINDOW);
    const arena =
      estimateGpuMemoryMB(preset, WINDOW) - estimateGpuMemoryMB(QUALITY_PRESETS.low, WINDOW);
    expect(aa - plain).toBeCloseTo(arena, 6);
  });

  it.each(LEVELS)('counts the textures and the static part of %s', (level) => {
    const small = { ...WINDOW, cssWidth: 100, cssHeight: 100 };
    const preset = { ...QUALITY_PRESETS[level], antialias: false, pixelRatio: 1 };
    const frame = (100 * 100 * 12) / MIB;
    expect(estimateStableMB(preset, small)).toBeCloseTo(
      frame + 16 + textureMB(level) + STABLE_STATIC_MB[level],
      6,
    );
  });

  it('is larger by exactly the bytes of the horses', () => {
    const horses = stableHorses({
      level: 'medium',
      boxes: occupied('horse'),
      focusBox: 2,
    });
    const preset = QUALITY_PRESETS.medium;
    const delta = estimateStableMB(preset, WINDOW, { horses }) - estimateStableMB(preset, WINDOW);
    expect(delta).toBeCloseTo(horseLoad(horses).bytes / MIB, 9);
  });

  it('shadows, environment map, scenery and the textures of the world do not count', () => {
    const base = QUALITY_PRESETS.high;
    const plain = estimateStableMB(base, WINDOW);
    const other = {
      ...base,
      shadows: false,
      shadowMapSize: 0,
      envMap: false,
      envDensity: 0,
      grassTufts: 0,
      grazingHorses: 0,
    };
    expect(estimateStableMB(other, WINDOW)).toBe(plain);
    const hugeTextures = [{ width: 4096, height: 4096, normal: false }];
    expect(estimateStableMB(base, { ...WINDOW, textures: hugeTextures })).toBe(plain);
  });

  it('does not change the estimate of the arena', () => {
    expect(estimateGpuMemoryMB(QUALITY_PRESETS.low, WINDOW)).toBeCloseTo(
      (1280 * 800 * 12) / MIB + 16 + 0.2 * 2 + 16 / 1024 + (2 * 512 * 512 * 4 * (4 / 3)) / MIB,
      6,
    );
  });
});

const MIXES = {
  horses: occupied('horse'),
  ponies: occupied('pony'),
  mixed: ALL_BOXES.map((box) => ({ box, size: box % 2 ? 'horse' : 'pony' })),
};

describe('the stable never needs more memory than the arena (rule 9)', () => {
  const stableMB = (preset, ctx, boxes, focusBox) =>
    estimateStableMB(preset, ctx, {
      horses: stableHorses({ level: preset.level, boxes, focusBox }),
    });

  it.each(LEVELS)('on %s with eight horses, every mix and every focus box', (level) => {
    const ctx = { cssWidth: 1280, cssHeight: 800, devicePixelRatio: 1.5 };
    const arena = estimateGpuMemoryMB(QUALITY_PRESETS[level], ctx);
    for (const boxes of Object.values(MIXES)) {
      for (const focusBox of [...ALL_BOXES, null]) {
        expect(stableMB(QUALITY_PRESETS[level], ctx, boxes, focusBox)).toBeLessThanOrEqual(arena);
      }
    }
  });

  it('for every result of fitPresetToBudget over windows, ratios, antialiasing and budgets', () => {
    const windows = [
      [568, 320],
      [1024, 768],
      [1280, 800],
      [1920, 1080],
      [2560, 1440],
    ];
    for (const level of LEVELS) {
      for (const [cssWidth, cssHeight] of windows) {
        for (const devicePixelRatio of [1, 1.5, 2, 3]) {
          for (const antialias of [true, false]) {
            for (const budget of [64, 96, 160, 256, 512, 1024]) {
              const ctx = { cssWidth, cssHeight, devicePixelRatio, antialias };
              const { preset } = fitPresetToBudget(QUALITY_PRESETS[level], ctx, budget);
              const arena = estimateGpuMemoryMB(preset, ctx);
              for (const boxes of Object.values(MIXES)) {
                const stable = stableMB(preset, ctx, boxes, 3);
                expect(stable).toBeLessThanOrEqual(arena);
              }
            }
          }
        }
      }
    }
  });

  it('also with the textures of a real world', () => {
    installFakeCanvas();
    const gl = { shadowMap: { enabled: false }, capabilities: { getMaxAnisotropy: () => 8 } };
    const world = createWorld(gl, { quality: 'low' });
    for (const level of LEVELS) {
      // the stages of a climb, without the environment map (it needs a real GL context)
      for (const id of ['density', 'materials', 'shadows'])
        world.applyQualityStage(id, { ...QUALITY_PRESETS[level], envMap: false });
      const textures = world.textureSizes();
      expect(textures.length).toBeGreaterThan(0);
      const ctx = { cssWidth: 1280, cssHeight: 800, devicePixelRatio: 2, textures };
      const { preset } = fitPresetToBudget(QUALITY_PRESETS[level], ctx, 96);
      expect(stableMB(preset, ctx, MIXES.mixed, 2)).toBeLessThanOrEqual(
        estimateGpuMemoryMB(preset, ctx),
      );
    }
    world.dispose();
  });
});

describe('the real stable scene', () => {
  beforeAll(() => installFakeCanvas());

  const renderer = () => ({
    shadowMap: { enabled: true },
    capabilities: { getMaxAnisotropy: () => 8 },
  });
  const build = (level, extra = {}) =>
    createStableScene(renderer(), {
      quality: QUALITY_PRESETS[level],
      rng: createRng(STABLE_SEED),
      ...extra,
    });
  /** What a successful preparation answers for a level: a file texture for every planned id. */
  const prepared = (level) => ({
    level,
    textures: Object.fromEntries(
      stableAssetPlan(level).map(({ id }) => {
        const texture = new THREE.Texture({ width: 8, height: 8 });
        texture.userData = { id };
        return [id, texture];
      }),
    ),
    failed: [],
  });
  /** Both cases of the limits: without asset files (stand-ins) and with them. */
  const ASSET_CASES = [
    ['without asset files', () => ({})],
    ['with asset files', (level) => ({ assets: prepared(level) })],
  ];
  const run = (stable, seconds) => {
    for (let t = 0; t < seconds - 1e-9; t += 0.1) stable.update(0.1);
  };
  const startEffects = (stable) => {
    stable.burst('dust', { x: 10, y: 0.2, z: -2 }, 1);
    stable.burst('straw', { x: 11, y: 0.5, z: -2 }, 1);
    stable.burst('water', { x: 12, y: 0.8, z: -2 }, 1);
  };
  const bytesOf = (root) => {
    let bytes = 0;
    const seen = new Set();
    root.traverse((o) => {
      // the 32 px effect sprite (RGBA, no mipmaps) counts as well
      for (const m of [o.material].flat()) {
        if (m?.map?.isDataTexture && !seen.has(m.map)) {
          seen.add(m.map);
          bytes += m.map.image.data.byteLength;
        }
      }
      if (!o.geometry || seen.has(o.geometry)) return;
      seen.add(o.geometry);
      for (const a of Object.values(o.geometry.attributes)) bytes += a.array.byteLength;
      if (o.geometry.index) bytes += o.geometry.index.array.byteLength;
      if (o.isInstancedMesh) bytes += o.instanceMatrix.array.byteLength;
    });
    return bytes;
  };

  it.each(ASSET_CASES)(
    'stays within the draw calls with all three effects running (%s)',
    (_name, extra) => {
      for (const level of LEVELS) {
        const stable = build(level, extra(level));
        startEffects(stable);
        run(stable, 0.3);
        expect(sceneStats(stable.scene).calls).toBeLessThanOrEqual(STABLE_LIMITS[level].drawCalls);
        stable.dispose();
      }
    },
  );

  it.each(ASSET_CASES)(
    'stays within the draw calls with fronts hidden, half hidden and a door open (%s)',
    (_name, extra) => {
      for (const level of LEVELS) {
        const stable = build(level, extra(level));
        stable.setFront(1, false);
        stable.setFront(2, false, { animate: true });
        stable.setDoor(3, true);
        stable.setDoor(4, true, { animate: true });
        startEffects(stable);
        run(stable, 0.2);
        expect(sceneStats(stable.scene).calls).toBeLessThanOrEqual(STABLE_LIMITS[level].drawCalls);
        stable.dispose();
      }
    },
  );

  it.each(ASSET_CASES)(
    'keeps the triangles of the stable below the static limit (%s)',
    (_name, extra) => {
      for (const level of LEVELS) {
        const stable = build(level, extra(level));
        expect(insideStats(stable.scene).triangles).toBeLessThanOrEqual(
          STABLE_LIMITS[level].staticTriangles,
        );
        startEffects(stable);
        run(stable, 0.2);
        expect(insideStats(stable.scene).triangles).toBeLessThanOrEqual(
          STABLE_LIMITS[level].staticTriangles,
        );
        stable.dispose();
      }
    },
  );

  it.each(ASSET_CASES)(
    'keeps the yard in one draw call within its own triangle limit (%s)',
    (_name, extra) => {
      for (const level of LEVELS) {
        const stable = build(level, extra(level));
        const yard = outdoorStats(stable.scene);
        expect(yard.calls, level).toBe(1);
        expect(yard.triangles, level).toBeGreaterThan(0);
        expect(yard.triangles, level).toBeLessThanOrEqual(STABLE_LIMITS[level].outdoorTriangles);
        stable.dispose();
      }
    },
  );

  it('keeps the eight horses of every occupancy with the stable below the triangle limit', () => {
    for (const level of LEVELS) {
      for (const boxes of Object.values(MIXES)) {
        for (const focusBox of [null, 1, 3, 8]) {
          const load = horseLoad(stableHorses({ level, boxes, focusBox }));
          expect(load.triangles).toBeLessThanOrEqual(STABLE_LIMITS[level].triangles);
          expect(load.triangles + STABLE_LIMITS[level].staticTriangles).toBeLessThanOrEqual(
            STABLE_LIMITS[level].triangles,
          );
        }
      }
    }
  });

  it('holds geometry, instance buffers and effect pools within STABLE_STATIC_MB', () => {
    for (const level of LEVELS) {
      const stable = build(level);
      expect(bytesOf(stable.scene) / (1024 * 1024)).toBeLessThanOrEqual(STABLE_STATIC_MB[level]);
      stable.dispose();
    }
  });

  it('builds the canvas stand-ins of wood and straw with the edge of the level', () => {
    for (const level of LEVELS) {
      const stable = build(level);
      const edges = new Set();
      stable.scene.traverse((o) => {
        for (const m of [o.material].flat()) {
          if (m?.map && !m.map.isDataTexture) edges.add(m.map.image.width); // not the effect sprite
        }
      });
      expect([...edges]).toEqual([{ low: 128, medium: 256, high: 512 }[level]]);
      stable.dispose();
    }
  });

  it('gives everything back on evictGpu, after high to low and after a lost context', () => {
    const gpuOf = (stable) => {
      const tracker = createGpuTracker({ scene: stable.scene, renderer: renderer() });
      tracker.compile(stable.compileRoot);
      return tracker;
    };
    const empty = { programs: 0, materials: 0, geometries: 0, instanced: 0 };
    for (const level of LEVELS) {
      const stable = build(level);
      const tracker = gpuOf(stable);
      expect(tracker.snapshot().geometries).toBeGreaterThan(0);
      stable.evictGpu();
      expect(tracker.snapshot()).toEqual(empty);
      stable.dispose();
    }
    // high to low: the old textures and pools are freed, then everything goes
    const stable = build('high');
    const high = gpuOf(stable);
    stable.setQuality(QUALITY_PRESETS.low, { gpu: true });
    const low = gpuOf(stable);
    stable.evictGpu();
    expect(high.snapshot()).toEqual(empty);
    expect(low.snapshot()).toEqual(empty);
    stable.dispose();
    // a lost context: after the loss the tracker is empty, the restored scene compiles again and
    // gives everything back
    const epoch = createGpuEpoch();
    const lostScene = build('medium', { release: epoch.release });
    const before = gpuOf(lostScene);
    expect(before.snapshot().geometries).toBeGreaterThan(0);
    epoch.contextLost([]);
    detachFromLostContext(lostScene.gpuObjects());
    expect(before.snapshot()).toEqual(empty);
    epoch.contextRestored();
    lostScene.restoreAfterContextLoss();
    const after = gpuOf(lostScene);
    expect(after.snapshot().geometries).toBeGreaterThan(0);
    lostScene.evictGpu();
    expect(after.snapshot()).toEqual(empty);
    lostScene.dispose();
  });
});

describe('the veil of the runs (STA-013b)', () => {
  beforeAll(() => installFakeCanvas());

  const renderer = () => ({
    shadowMap: { enabled: true },
    capabilities: { getMaxAnisotropy: () => 8 },
    getSize: (v) => v.set(1280, 800),
  });
  const view = (box) => ({
    box,
    condition: null,
    horse: {
      box,
      size: 'horse',
      coat: 'bay',
      marking: 'star',
      open: ['hunger'],
      spotDirt: Object.fromEntries(SPOTS.map((spot) => [spot, 0.5])),
      boxState: 'dirty',
      blanket: true,
    },
  });

  it.each(LEVELS)(
    'with the veil closed, eight horses and the effects the draw calls stay within the limit and no program is new (%s)',
    (level) => {
      const stable = createStableScene(renderer(), {
        quality: QUALITY_PRESETS[level],
        rng: createRng(STABLE_SEED),
      });
      const camera = new THREE.PerspectiveCamera(58, 1280 / 800, 0.1, 900);
      stable.setRoster(ALL_BOXES.map(view));
      stable.setFocus(1, 'close', { immediate: true });
      stable.update(0.1, camera);
      const tracker = createGpuTracker({ scene: stable.scene, renderer: renderer() });
      stable.burst('dust', { x: 10, y: 0.2, z: -2 }, 1);
      stable.burst('straw', { x: 11, y: 0.5, z: -2 }, 1);
      stable.burst('water', { x: 12, y: 0.8, z: -2 }, 1);
      tracker.compile(stable.compileRoot);
      const without = tracker.snapshot().programs;
      const veil = stable.scene.getObjectByName('stable-veil');
      expect(veil.visible).toBe(false);
      stable.play('wash', 1);
      let closed = false;
      for (let i = 0; i < 1200 && !closed; i += 1) {
        stable.update(1 / 30, camera);
        closed = stable.debugState().run?.veil === 1;
      }
      expect(closed).toBe(true);
      expect(veil.visible).toBe(true);
      tracker.compile(stable.compileRoot);
      // the leader, her rope and the halter are compiled with the rest (compileRoot), the halter and
      // the leader share the shader of the saddle gear: the wash adds no program (STA-028)
      expect(tracker.snapshot().programs).toBe(without);
      // the stable with its effects and the veil, plus what the budget plans for the eight horses
      const planned = horseLoad(
        stableHorses({ level, focusBox: 1, boxes: occupied('horse') }),
      ).drawCalls;
      // the leader, her rope and the halter are in the picture of the wash (STA-028)
      expect(sceneStats(stable.scene).calls).toBeLessThanOrEqual(
        STABLE_LIMITS[level].drawCalls + planned + LEAD_LOAD[level].drawCalls,
      );
      stable.dispose();
    },
    60_000,
  );

  it('draws the veil with one more call than a scene without it and keeps the triangle count', () => {
    const stable = createStableScene(renderer(), {
      quality: QUALITY_PRESETS.low,
      rng: createRng(STABLE_SEED),
    });
    const veil = stable.scene.getObjectByName('stable-veil');
    const before = insideStats(stable.scene);
    veil.visible = true;
    const after = insideStats(stable.scene);
    expect(after.calls).toBe(before.calls + 1);
    expect(after.triangles).toBe(before.triangles + 2);
    stable.dispose();
  });
});

describe('the real stable with eight horses (D5, D6)', () => {
  beforeAll(() => installFakeCanvas());

  const MIX_SIZES = {
    horses: () => 'horse',
    ponies: () => 'pony',
    mixed: (box) => (box % 2 ? 'horse' : 'pony'),
  };
  const view = (box, size, blanket) => ({
    box,
    size,
    coat: 'bay',
    marking: 'star',
    open: ['hunger', 'sweaty'],
    spotDirt: Object.fromEntries(SPOTS.map((spot) => [spot, 0.5])),
    boxState: 'dirty',
    blanket,
  });
  const standing = (level, mix, { focus, blankets, saddle }) => {
    const stable = createStableScene(
      { shadowMap: { enabled: true }, capabilities: { getMaxAnisotropy: () => 8 } },
      { quality: QUALITY_PRESETS[level], rng: createRng(STABLE_SEED) },
    );
    stable.setRoster(
      ALL_BOXES.map((box) => ({
        box,
        condition: null,
        horse: view(box, MIX_SIZES[mix](box), blankets),
      })),
    );
    if (focus) stable.setFocus(focus, 'aisle', { immediate: true });
    if (saddle && focus) stable.horse(focus).setTack(1);
    for (let i = 0; i < 12; i += 1) stable.update(1 / 30);
    return stable;
  };

  it.each(LEVELS)(
    'stays within the triangle limit with every mix and focus on %s',
    (level) => {
      for (const mix of Object.keys(MIX_SIZES)) {
        for (const focus of [null, 1, 4, 8]) {
          for (const options of [
            { blankets: true, saddle: false },
            { blankets: false, saddle: true },
            { blankets: true, saddle: true },
          ]) {
            const stable = standing(level, mix, { focus, ...options });
            const triangles = insideStats(stable.scene).triangles;
            expect(
              triangles,
              `${level} ${mix} focus ${focus} ${JSON.stringify(options)}`,
            ).toBeLessThanOrEqual(STABLE_LIMITS[level].triangles);
            // the shadow spots are in the count: eight spots of 16 triangles
            const bare = sceneStats(stable.scene.getObjectByName('stable-horse-shadow')).triangles;
            expect(bare).toBe(8 * SHADOW_TRIANGLES);
            stable.dispose();
          }
        }
      }
    },
    60_000,
  );

  it.each(LEVELS)(
    'counts no more than the budget predicts for the same horses on %s',
    (level) => {
      for (const mix of Object.keys(MIX_SIZES)) {
        const focus = 4;
        const stable = standing(level, mix, { focus, blankets: true, saddle: true });
        const horses = stableHorses({
          level,
          focusBox: focus,
          boxes: ALL_BOXES.map((box) => ({ box, size: MIX_SIZES[mix](box) })),
        });
        const planned = horseLoad(horses).triangles + STABLE_LIMITS[level].staticTriangles;
        expect(insideStats(stable.scene).triangles).toBeLessThanOrEqual(planned);
        stable.dispose();
      }
    },
    30_000,
  );

  it.each(LEVELS)(
    'needs no more memory than the arena with the horses of the scene on %s',
    (level) => {
      const ctx = { cssWidth: 1280, cssHeight: 800, devicePixelRatio: 1.5 };
      for (const mix of Object.keys(MIX_SIZES)) {
        const stable = standing(level, mix, { focus: 3, blankets: true, saddle: true });
        const horses = ALL_BOXES.map((box) => ({
          box,
          size: stable.horse(box).size,
        }));
        const shown = stableHorses({ level, boxes: horses, focusBox: 3 });
        expect(
          estimateStableMB(QUALITY_PRESETS[level], ctx, { horses: shown }),
        ).toBeLessThanOrEqual(estimateGpuMemoryMB(QUALITY_PRESETS[level], ctx));
        stable.dispose();
      }
    },
    30_000,
  );

  it('gives the shadow spots no texture of their own', () => {
    const stable = standing('high', 'mixed', { focus: 2, blankets: true, saddle: false });
    const spot = stable.scene.getObjectByName('stable-horse-shadow');
    expect(spot.material.map ?? null).toBeNull();
    expect(spot.geometry.attributes.color.itemSize).toBe(4);
    stable.dispose();
  });

  it('gives everything back with the horses: eviction frees all, dispose leaves nothing behind', () => {
    const empty = { programs: 0, materials: 0, geometries: 0, instanced: 0 };
    for (const level of LEVELS) {
      const stable = standing(level, 'mixed', { focus: 3, blankets: true, saddle: true });
      const tracker = createGpuTracker({
        scene: stable.scene,
        renderer: { shadowMap: { enabled: false }, capabilities: { getMaxAnisotropy: () => 8 } },
      });
      tracker.compile(stable.compileRoot);
      expect(tracker.snapshot().geometries).toBeGreaterThan(0);
      stable.evictGpu();
      expect(tracker.snapshot()).toEqual(empty);
      stable.dispose();
    }
  });
});

// the visible triangles and calls of the named objects (and their children)
function sceneStatsOf(root, names) {
  const total = { calls: 0, triangles: 0 };
  root.traverse((o) => {
    if (!names.includes(o.name)) return;
    const stats = sceneStats(o);
    total.calls += stats.calls;
    total.triangles += stats.triangles;
  });
  return total;
}

describe('the led run (STA-028)', () => {
  beforeAll(() => installFakeCanvas());

  const renderer = () => ({
    shadowMap: { enabled: true },
    capabilities: { getMaxAnisotropy: () => 8 },
    getSize: (v) => v.set(1280, 800),
  });
  const view = (box) => ({
    box,
    condition: null,
    horse: {
      box,
      size: 'horse',
      coat: 'bay',
      marking: 'star',
      open: ['hunger'],
      spotDirt: Object.fromEntries(SPOTS.map((spot) => [spot, 0])),
      boxState: 'clean',
      blanket: true,
    },
  });
  const LOOK = { size: 'horse', coat: 'bay', marking: 'star' };

  it('holds the load of leader, halter and rope in a frozen table of three draw calls', () => {
    expect(Object.isFrozen(LEAD_LOAD)).toBe(true);
    for (const level of LEVELS) expect(LEAD_LOAD[level].drawCalls).toBe(3);
    expect(LEAD_LOAD.low.triangles).toBeLessThan(LEAD_LOAD.medium.triangles);
    expect(LEAD_LOAD.medium.triangles).toBeLessThan(LEAD_LOAD.high.triangles);
  });

  // The moment of the most load: the move-in outdoors, one horse, leader and rope in the picture and
  // the picture inside behind the entrance, everything else of the stable hidden or far away.
  it.each(LEVELS)(
    'keeps leader, halter and rope within LEAD_LOAD and the picture within the limits on %s',
    (level) => {
      const stable = createStableScene(renderer(), {
        quality: QUALITY_PRESETS[level],
        rng: createRng(STABLE_SEED),
      });
      const camera = new THREE.PerspectiveCamera(58, 1280 / 800, 0.1, 900);
      stable.setRoster(ALL_BOXES.filter((b) => b !== 3).map(view));
      stable.play('moveIn', 3, { appearance: LOOK });
      let outdoorsSeen = false;
      let ledSeen = false;
      let peak = { calls: 0, triangles: 0 };
      let lead = { calls: 0, triangles: 0 };
      for (let i = 0; i < 2400 && stable.debugState().runPlaying; i += 1) {
        stable.update(1 / 30, camera);
        const state = stable.debugState();
        if (!state.leader) continue;
        ledSeen = true;
        const all = sceneStats(stable.scene);
        if (all.triangles > peak.triangles) peak = all;
        if (state.camera.outdoors) outdoorsSeen = true;
        const part = sceneStatsOf(stable.scene, ['stable-leader', 'stable-rope', 'horse-halter']);
        if (part.triangles > lead.triangles) lead = part;
      }
      expect(ledSeen).toBe(true);
      expect(outdoorsSeen).toBe(true);
      expect(lead.triangles).toBeLessThanOrEqual(LEAD_LOAD[level].triangles);
      expect(lead.calls).toBeLessThanOrEqual(LEAD_LOAD[level].drawCalls);
      expect(peak.triangles).toBeLessThanOrEqual(STABLE_LIMITS[level].triangles);
      // the eight horses of the stable are never all in the picture with the yard: the whole count
      // stays below the limit of the stable with its eight horses and the led load
      const horses = horseLoad(stableHorses({ level, focusBox: 3, boxes: occupied('horse') }));
      expect(peak.calls).toBeLessThanOrEqual(
        STABLE_LIMITS[level].drawCalls + horses.drawCalls + LEAD_LOAD[level].drawCalls,
      );
      stable.dispose();
    },
    60_000,
  );

  it.each(LEVELS)('counts the halter of every horse in the memory estimate on %s', (level) => {
    const preset = QUALITY_PRESETS[level];
    const horses = stableHorses({ level, boxes: occupied('horse'), focusBox: null });
    const base = estimateStableMB(preset, {}, { horses: [] });
    const withHorses = estimateStableMB(preset, {}, { horses });
    const halters = horses.reduce(
      (sum, h) => sum + HORSE_GEOMETRY.horse.halter[h.detail ?? 'low'].bytes,
      0,
    );
    const noHalter = horseLoad(horses).bytes - halters;
    expect(withHorses - base).toBeCloseTo((noHalter + halters) / MIB, 6);
    expect(halters).toBeGreaterThan(0);
  });

  it.each(LEVELS)(
    'keeps leader and rope in the scene from the start, hidden and compiled with it (%s)',
    (level) => {
      const stable = createStableScene(renderer(), {
        quality: QUALITY_PRESETS[level],
        rng: createRng(STABLE_SEED),
      });
      expect(stable.scene.getObjectByName('stable-leader').visible).toBe(false);
      expect(stable.scene.getObjectByName('stable-rope').visible).toBe(false);
      expect(outdoorStats(stable.scene).calls).toBe(1);
      stable.dispose();
    },
  );
});

describe('the pasture with eight horses (STA-033a, rules 4, 9 and 45)', () => {
  beforeAll(() => installFakeCanvas());
  const MIXED = ALL_BOXES.map((box) => ({ box, size: box % 2 ? 'horse' : 'pony' }));
  const entries = (blanket) =>
    MIXED.map(({ box, size }) => ({
      box,
      appearance: { size, coat: 'bay', marking: 'star' },
      blanket,
    }));
  const build = (level) =>
    createStableScene(
      {
        shadowMap: { enabled: true },
        capabilities: { getMaxAnisotropy: () => 8 },
        getSize: (v) => v.set(1280, 800),
      },
      { quality: QUALITY_PRESETS[level], rng: createRng(STABLE_SEED) },
    );

  // A horse that goes out at runtime (STA-033b) is built after the first compile: it must share the
  // programs of the horses in the boxes, else the first horse out would stall the frame.
  it.each(LEVELS)(
    'builds the horses on the pasture with programs that the horses in the boxes have on %s (STA-033b)',
    (level) => {
      const keysOf = (root, into) => {
        root?.traverse((node) => {
          if (!node.isMesh) return;
          for (const material of [node.material].flat()) {
            const key = material.customProgramCacheKey?.() ?? material.type;
            into.add(`${material.type}:${key}`);
          }
        });
        return into;
      };
      const stable = build(level);
      stable.setRoster(
        MIXED.map(({ box, size }) => ({
          box,
          condition: null,
          horse: {
            box,
            size,
            coat: 'bay',
            marking: 'star',
            open: [],
            spotDirt: Object.fromEntries(SPOTS.map((spot) => [spot, 0])),
            boxState: 'clean',
            blanket: true,
          },
        })),
      );
      const inBoxes = new Set();
      for (const box of ALL_BOXES) {
        stable.setFocus(box, 'aisle', { immediate: true });
        stable.update(0.1);
        keysOf(stable.scene.getObjectByName('stable-horses'), inBoxes);
      }
      const onPasture = new Set();
      for (const blanket of [false, true]) {
        stable.setPastureHorses(entries(blanket));
        stable.update(0.1);
        keysOf(stable.scene.getObjectByName('pasture-horses'), onPasture);
      }
      expect(onPasture.size).toBeGreaterThan(0);
      expect([...onPasture].filter((key) => !inBoxes.has(key))).toEqual([]);
      stable.dispose();
    },
  );

  // STA-033c: the behaviours of the herd (roll, doze, groom, play) are poses of the same horses: no new
  // shader program, no new material, and the budget of the picture holds while a horse lies on the sand.
  it.each(LEVELS)(
    'keeps programs, triangles and draw calls while the horses roll, doze, groom and play on %s (STA-033c)',
    (level) => {
      const keysOf = (root) => {
        const keys = new Set();
        root?.traverse((node) => {
          if (!node.isMesh) return;
          for (const material of [node.material].flat()) {
            keys.add(`${material.type}:${material.customProgramCacheKey?.() ?? material.type}`);
          }
        });
        return keys;
      };
      const limit = STABLE_LIMITS[level];
      const stable = build(level);
      stable.setPastureHorses(entries(false).map((entry) => ({ ...entry, rollAtS: entry.box })));
      stable.setPastureView(true, { immediate: true });
      stable.update(0.1);
      const before = keysOf(stable.scene.getObjectByName('pasture-horses'));
      const planned = horseLoad(pastureHorses({ level, boxes: MIXED }));
      const seen = new Set();
      let lying = 0;
      for (let i = 0; i < 9000; i += 1) {
        stable.update(0.1);
        for (const horse of stable.debugState().pasture.horses) {
          seen.add(horse.activity);
          if (horse.lying) lying += 1;
        }
        if (i % 100 === 0) {
          const all = sceneStats(stable.scene);
          expect(all.triangles, `${level} step ${i}`).toBeLessThanOrEqual(limit.pastureTriangles);
          expect(all.calls, `${level} step ${i}`).toBeLessThanOrEqual(
            limit.drawCalls + planned.drawCalls,
          );
        }
      }
      expect(lying, 'a horse lay on the sand').toBeGreaterThan(0);
      for (const activity of ['roll', 'doze', 'groom', 'play']) {
        expect(seen.has(activity), `${level}: ${activity} was shown`).toBe(true);
      }
      const after = keysOf(stable.scene.getObjectByName('pasture-horses'));
      expect([...after].filter((key) => !before.has(key))).toEqual([]);
      stable.dispose();
    },
    600_000,
  );

  it('gives the horses the tiers of pastureTier by their rank, never calm', () => {
    for (const level of LEVELS) {
      const horses = pastureHorses({ level, boxes: MIXED });
      horses.forEach((horse, rank) => {
        const { tier, detail } = pastureTier({ level, rank });
        expect(horse).toEqual({
          box: MIXED[rank].box,
          size: MIXED[rank].size,
          tier,
          detail,
          focus: false,
        });
        expect(horse.tier).toBe('full');
      });
    }
    expect(pastureHorses({ level: 'low', boxes: [] })).toEqual([]);
  });

  it.each(LEVELS)(
    'keeps the whole picture with the eight horses on the pasture within pastureTriangles on %s, also with blankets',
    (level) => {
      const limit = STABLE_LIMITS[level];
      for (const blanket of [false, true]) {
        const stable = build(level);
        stable.setPastureHorses(entries(blanket));
        // the pasture view: the stable, the yard, the pasture and the horses on it, no horse in a box
        stable.setPastureView(true, { immediate: true });
        for (let i = 0; i < 20; i += 1) stable.update(0.1);
        expect(stable.debugState().pasture.horses).toHaveLength(8);
        const all = sceneStats(stable.scene);
        expect(all.triangles, `${level} blanket ${blanket}`).toBeLessThanOrEqual(
          limit.pastureTriangles,
        );
        // the draw calls: the static ones of the limit and the planned calls of the horses
        const planned = horseLoad(pastureHorses({ level, boxes: MIXED }));
        expect(all.calls, `${level} blanket ${blanket}`).toBeLessThanOrEqual(
          limit.drawCalls + planned.drawCalls,
        );
        // the parts of the picture each stay within their own limit
        expect(pastureStats(stable.scene).triangles).toBeLessThanOrEqual(
          limit.pastureMeshTriangles,
        );
        expect(outdoorStats(stable.scene).triangles).toBeLessThanOrEqual(limit.outdoorTriangles);
        stable.dispose();
      }
    },
    120_000,
  );

  // every outdoor run with the other seven horses on the pasture (STA-033a, AK 6: also from the yard,
  // M1 of QA round 2): the stable, the yard, the pasture, the led horse with its real tack and blanket,
  // leader and rope, and the horses of the pasture that the camera sees; both limits of the level hold
  const YARD_RUNS = [
    {
      name: 'leadYard',
      outdoors: true,
      start: (stable, appearance) => stable.play('leadYard', 6, { appearance }),
    },
    {
      name: 'rideLead with a saddle',
      outdoors: true,
      saddle: true,
      start: (stable, appearance) => {
        stable.play('saddleUp', 6, { bridle: false });
        stable.horse(6).setTack(1);
        return stable.play('rideLead', 6, { appearance });
      },
    },
    {
      name: 'feedWalk with a portion',
      outdoors: true,
      start: (stable, appearance) => {
        const walk = stable.play('feedWalk', 6, { appearance });
        walk.onArrive?.(() => walk.choose?.('muesli'));
        return walk;
      },
    },
    {
      name: 'dryWalk',
      outdoors: true,
      start: (stable, appearance) => stable.play('dryWalk', 6, { appearance }),
    },
  ];
  const YARD_CASES = LEVELS.flatMap((level) =>
    YARD_RUNS.flatMap((run) => [false, true].map((blanket) => [level, run.name, blanket, run])),
  );

  it.each(YARD_CASES)(
    'keeps the %s run %s blanket %s in the yard with seven horses on the pasture within the limits',
    (level, _name, blanket, run) => {
      const limit = STABLE_LIMITS[level];
      const boxes = MIXED.filter(({ box }) => box !== 6);
      const appearance = { size: 'pony', coat: 'bay', marking: 'star' };
      const stable = build(level);
      stable.setRoster([
        {
          box: 6,
          condition: null,
          horse: {
            ...appearance,
            open: [],
            spotDirt: Object.fromEntries(SPOTS.map((spot) => [spot, 0])),
            boxState: 'clean',
            blanket,
          },
        },
      ]);
      stable.setPastureHorses(
        boxes.map(({ box, size }) => ({
          box,
          appearance: { size, coat: 'bay', marking: 'star' },
          blanket,
        })),
      );
      run.start(stable, appearance);
      const camera = new THREE.PerspectiveCamera(58, 1280 / 800, 0.1, 900);
      let peak = { triangles: 0, calls: 0 };
      let outdoor = 0;
      let withPastureHorse = 0;
      const maxCalls =
        limit.drawCalls +
        horseLoad(pastureHorses({ level, boxes })).drawCalls +
        horseLoad(stableHorses({ level, boxes: [{ box: 6, size: 'pony' }], focusBox: 6 }))
          .drawCalls +
        LEAD_LOAD[level].drawCalls;
      for (let i = 0; i < 6000 && stable.debugState().runPlaying; i += 1) {
        stable.update(0.05, camera);
        const state = stable.debugState();
        if (!state.camera.outdoors) continue;
        outdoor += 1;
        if (state.pasture.horses.some((h) => h.drawn)) withPastureHorse += 1;
        const now = sceneStats(stable.scene);
        if (now.triangles > peak.triangles) peak = now;
        expect(now.calls).toBeLessThanOrEqual(maxCalls);
      }
      if (run.outdoors) {
        expect(peak.triangles, `${level} ${run.name} has outdoor frames`).toBeGreaterThan(0);
        // the horses that the camera sees are drawn, not only left out to fit the budget
        expect(withPastureHorse, `${level} ${run.name} draws a pasture horse`).toBeGreaterThan(0);
      }
      expect(
        peak.triangles,
        `${level} ${run.name} blanket ${blanket} pastureTriangles`,
      ).toBeLessThanOrEqual(limit.pastureTriangles);
      expect(outdoor, `${level} ${run.name} has outdoor frames`).toBeGreaterThan(0);
      stable.dispose();
    },
    120_000,
  );

  it.each(LEVELS)(
    'needs no more memory than the arena with the eight horses on the pasture on %s',
    (level) => {
      for (const ctx of [
        { cssWidth: 568, cssHeight: 320, devicePixelRatio: 2 },
        { cssWidth: 1024, cssHeight: 768, devicePixelRatio: 2 },
        { cssWidth: 1280, cssHeight: 800, devicePixelRatio: 1.5 },
      ]) {
        const arena = estimateGpuMemoryMB(QUALITY_PRESETS[level], ctx);
        for (const boxes of [
          MIXED,
          MIXED.map(({ box }) => ({ box, size: 'horse' })),
          MIXED.map(({ box }) => ({ box, size: 'pony' })),
        ]) {
          const mb = estimateStableMB(QUALITY_PRESETS[level], ctx, {
            horses: pastureHorses({ level, boxes }),
          });
          expect(mb).toBeLessThanOrEqual(arena);
        }
      }
    },
  );

  it('keeps the pasture mesh and the stable inside within their own limits when no horse is out', () => {
    for (const level of LEVELS) {
      const stable = build(level);
      stable.update(0.1);
      expect(pastureStats(stable.scene).triangles).toBeLessThanOrEqual(
        STABLE_LIMITS[level].pastureMeshTriangles,
      );
      expect(pastureStats(stable.scene).calls).toBe(1);
      stable.dispose();
    }
  });
});
