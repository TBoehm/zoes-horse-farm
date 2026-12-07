import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { createRng } from '../textures.js';
import { STABLE_LAYOUT } from './layout.js';
import { FX_POOLS, JET_EMIT_S, JET_POINTS, JET_TRAVEL_S, createParticles } from './particles.js';

const LEVELS = ['low', 'medium', 'high'];
const POINT = { x: 5, y: 0.5, z: -1 };

const make = (level = 'low', extra = {}) => createParticles({ level, rng: createRng(4), ...extra });
const step = (fx, seconds, dt = 1 / 60) => {
  for (let t = 0; t < seconds - 1e-9; t += dt) fx.update(dt);
};
const livePoints = (fx) => {
  const position = fx.points.geometry.attributes.position;
  const out = [];
  for (let i = 0; i < fx.points.geometry.drawRange.count; i += 1) {
    if (position.getY(i) > -50) {
      out.push(new THREE.Vector3(position.getX(i), position.getY(i), position.getZ(i)));
    }
  }
  return out;
};
const nearPoint = (p, point, radius) =>
  p.distanceTo(new THREE.Vector3(point.x, point.y, point.z)) < radius;

describe('pools', () => {
  it('has the pool sizes of the level', () => {
    expect(FX_POOLS).toEqual({
      low: { points: 64, straws: 24 },
      medium: { points: 128, straws: 40 },
      high: { points: 192, straws: 64 },
    });
    for (const level of LEVELS) {
      const fx = make(level);
      expect(fx.points.geometry.attributes.position.count).toBe(FX_POOLS[level].points);
      expect(fx.straw.instanceMatrix.count).toBe(FX_POOLS[level].straws);
    }
  });

  it('names its meshes and keeps them visible with nothing to draw', () => {
    const fx = make();
    expect(fx.points.name).toBe('stable-fx-points');
    expect(fx.straw.name).toBe('stable-fx-straw');
    for (const o of [fx.points, fx.straw]) {
      expect(o.visible).toBe(true);
      expect(o.frustumCulled).toBe(false);
    }
    expect(fx.points.geometry.drawRange.count).toBe(0);
    expect(fx.straw.count).toBe(0);
    expect(fx.alive).toEqual({ dust: 0, straw: 0, water: 0, total: 0 });
  });

  it('builds a new pool on a level change and releases the old one', () => {
    const release = vi.fn();
    const fx = make('low', { release });
    const oldGeometry = fx.points.geometry;
    const oldStraw = fx.straw;
    fx.burst('dust', POINT, 1);
    fx.setLevel('high');
    expect(release).toHaveBeenCalledWith(oldGeometry);
    expect(release).toHaveBeenCalledWith(oldStraw);
    expect(fx.points.geometry.attributes.position.count).toBe(192);
    expect(fx.straw.instanceMatrix.count).toBe(64);
    expect(fx.group.children).toContain(fx.points);
    expect(fx.group.children).toContain(fx.straw);
    expect(fx.alive.total).toBe(0);
  });

  it('does nothing when the level stays', () => {
    const release = vi.fn();
    const fx = make('medium', { release });
    const points = fx.points;
    fx.setLevel('medium');
    expect(fx.points).toBe(points);
    expect(release).not.toHaveBeenCalled();
  });

  it('gives its geometry through the release hook on dispose', () => {
    const release = vi.fn();
    const fx = make('low', { release });
    fx.dispose();
    expect(release).toHaveBeenCalledWith(fx.points.geometry);
    expect(release).toHaveBeenCalledWith(fx.straw);
  });
});

describe('effects at any point', () => {
  it.each([[{ x: 1, y: 0.2, z: 1 }], [{ x: 14.4, y: 1.1, z: -1.75 }], [{ x: 31, y: 0.4, z: 3.3 }]])(
    'dust and straw appear at %o',
    (point) => {
      const dust = make();
      dust.burst('dust', point, 0.5);
      expect(dust.alive.dust).toBeGreaterThan(0);
      dust.update(0.05);
      const near = livePoints(dust);
      expect(near.length).toBe(dust.alive.dust);
      for (const p of near) expect(nearPoint(p, point, 0.6)).toBe(true);

      const straw = make();
      straw.burst('straw', point, 0.5);
      expect(straw.alive.straw).toBeGreaterThan(0);
      straw.update(0.05);
      expect(straw.straw.count).toBeGreaterThan(0);
      const m = new THREE.Matrix4();
      const p = new THREE.Vector3();
      straw.straw.getMatrixAt(0, m);
      p.setFromMatrixPosition(m);
      expect(nearPoint(p, point, 0.6)).toBe(true);
    },
  );

  it('shows a water jet from the given start to the point, then splashes', () => {
    const from = { x: 2, y: 1.2, z: 3.5 };
    const to = { x: 2.8, y: 0.9, z: 2 };
    const fx = make();
    fx.burst('water', to, 0.5, { from });
    expect(fx.alive.water).toBeGreaterThan(8);
    fx.update(0.01);
    // at the start the jet is at its beginning
    for (const p of livePoints(fx))
      expect(p.distanceTo(new THREE.Vector3(from.x, from.y, from.z))).toBeLessThan(0.5);
    step(fx, 0.2);
    // along the way: between start and end
    const mid = livePoints(fx);
    expect(mid.length).toBeGreaterThan(0);
    for (const p of mid) {
      expect(p.x).toBeGreaterThanOrEqual(Math.min(from.x, to.x) - 0.6);
      expect(p.x).toBeLessThanOrEqual(Math.max(from.x, to.x) + 0.6);
    }
    // after 0.3 s the jet has arrived: something is at the end point
    step(fx, 0.15);
    expect(livePoints(fx).some((p) => nearPoint(p, to, 0.5))).toBe(true);
  });

  it('starts the jet at the hose nozzle of the wash bay when no start is given', () => {
    const fx = make();
    const n = STABLE_LAYOUT.washBay.nozzle;
    fx.burst('water', { x: 31, y: 0.9, z: 2 });
    fx.update(0.001);
    const starts = livePoints(fx);
    expect(starts.some((p) => nearPoint(p, n, 0.4))).toBe(true);
  });

  it('makes 8 to 20 splashes', () => {
    for (const strength of [0, 0.5, 1]) {
      const fx = make('high');
      fx.burst('water', POINT, strength, { from: { x: 0, y: 1.2, z: 0 } });
      const splashes = fx.alive.water - JET_POINTS;
      expect(splashes).toBeGreaterThanOrEqual(8);
      expect(splashes).toBeLessThanOrEqual(20);
    }
  });

  it('refuses an unknown kind', () => {
    expect(() => make().burst('fire', POINT, 1)).toThrow(/kind/i);
  });

  it('uses a default strength', () => {
    const a = make();
    const b = make();
    a.burst('dust', POINT);
    b.burst('dust', POINT, 0.5);
    expect(a.alive.dust).toBe(b.alive.dust);
  });
});

describe('lifetime', () => {
  it.each(['dust', 'straw', 'water'])('%s ends by itself and leaves nothing to draw', (kind) => {
    for (const level of LEVELS) {
      const fx = make(level);
      fx.burst(kind, POINT, 1, { from: { x: 4, y: 1.4, z: 1 } });
      expect(fx.alive.total).toBeGreaterThan(0);
      step(fx, 1.5);
      expect(fx.alive).toEqual({ dust: 0, straw: 0, water: 0, total: 0 });
      expect(fx.points.geometry.drawRange.count).toBe(0);
      expect(fx.straw.count).toBe(0);
    }
  });

  it('lives 0.6 to 1.0 s for dust, 0.8 to 1.2 s for straw and at most 0.7 s for water', () => {
    const span = (kind) => {
      const fx = make('high');
      fx.burst(kind, POINT, 1, { from: { x: 4, y: 1.4, z: 1 } });
      let first = null;
      let last = 0;
      for (let t = 0; t < 2; t += 0.01) {
        fx.update(0.01);
        if (fx.alive.total === 0 && first === null) first = t;
        if (fx.alive.total > 0) last = t;
      }
      return last + 0.01;
    };
    expect(span('dust')).toBeGreaterThanOrEqual(0.6);
    expect(span('dust')).toBeLessThanOrEqual(1.02);
    expect(span('straw')).toBeGreaterThanOrEqual(0.8);
    expect(span('straw')).toBeLessThanOrEqual(1.22);
    expect(span('water')).toBeLessThanOrEqual(0.72);
  });

  it('lets dust sink and spread out', () => {
    const fx = make();
    fx.burst('dust', { x: 5, y: 1, z: -1 }, 1);
    fx.update(0.02);
    const early = livePoints(fx);
    step(fx, 0.5);
    const late = livePoints(fx);
    const meanY = (list) => list.reduce((s, p) => s + p.y, 0) / list.length;
    const spread = (list) => Math.max(...list.map((p) => Math.hypot(p.x - 5, p.z + 1)));
    expect(meanY(late)).toBeLessThan(meanY(early));
    expect(spread(late)).toBeGreaterThan(spread(early));
  });

  it('shrinks the straws while they fall', () => {
    const fx = make();
    fx.burst('straw', { x: 5, y: 1.5, z: -1 }, 1);
    fx.update(0.02);
    const m = new THREE.Matrix4();
    const scale = new THREE.Vector3();
    const size = () => {
      fx.straw.getMatrixAt(0, m);
      return scale.setFromMatrixScale(m).length();
    };
    const early = size();
    step(fx, 0.6);
    const late = size();
    expect(late).toBeLessThan(early);
  });

  it('caps the step at 0.1 s', () => {
    const a = make();
    const b = make();
    a.burst('dust', POINT, 1);
    b.burst('dust', POINT, 1);
    a.update(5);
    b.update(0.1);
    expect(a.alive).toEqual(b.alive);
  });
});

describe('ring buffer', () => {
  it('overwrites the oldest particle when the pool is full', () => {
    const fx = make('low');
    for (let i = 0; i < 10; i += 1) fx.burst('dust', POINT, 1);
    expect(fx.alive.dust).toBeLessThanOrEqual(FX_POOLS.low.points);
    expect(fx.alive.dust).toBe(FX_POOLS.low.points);
    expect(fx.points.geometry.drawRange.count).toBeLessThanOrEqual(FX_POOLS.low.points);
  });

  it('is deterministic with the same seed', () => {
    const run = () => {
      const fx = make('medium');
      fx.burst('dust', POINT, 0.7);
      fx.burst('straw', POINT, 0.7);
      fx.burst('water', POINT, 0.7, { from: { x: 0, y: 1, z: 0 } });
      step(fx, 0.3);
      return [...fx.points.geometry.attributes.position.array];
    };
    expect(run()).toEqual(run());
  });
});

describe('what a child sees', () => {
  const sizeAt = (fx, i) => fx.points.geometry.attributes.aSize.getX(i);
  const alphaAt = (fx, i) => fx.points.geometry.attributes.color.getW(i);

  it('draws round soft sprites with a size and an alpha of their own', () => {
    const fx = make();
    expect(fx.points.material.map).toBeTruthy();
    expect(fx.points.geometry.attributes.color.itemSize).toBe(4);
    expect(fx.points.geometry.attributes.aSize.itemSize).toBe(1);
    const alpha = fx.points.material.map.image.data;
    const size = fx.points.material.map.image.width;
    const centre = alpha[(Math.floor(size / 2) * size + Math.floor(size / 2)) * 4 + 3];
    const corner = alpha[3];
    expect(centre).toBe(255);
    expect(corner).toBe(0);
  });

  it('makes dust puffs of at least 0.3 m that grow and fade out', () => {
    const fx = make();
    fx.burst('dust', POINT, 1);
    expect(sizeAt(fx, 0)).toBeGreaterThanOrEqual(0.3);
    const first = alphaAt(fx, 0);
    step(fx, 0.3);
    expect(sizeAt(fx, 0)).toBeGreaterThan(0.3);
    expect(alphaAt(fx, 0)).toBeLessThan(first);
  });

  it('makes saturated blue water drops of 0.06 to 0.3 m, wide enough to overlap', () => {
    const fx = make();
    fx.burst('water', { x: 2, y: 0.5, z: 2 }, 1, { from: { x: 2, y: 1.2, z: 3.5 } });
    const color = fx.points.geometry.attributes.color;
    for (let i = 0; i < JET_POINTS; i += 1) {
      expect(sizeAt(fx, i)).toBeGreaterThanOrEqual(0.06);
      expect(sizeAt(fx, i)).toBeLessThanOrEqual(0.3 + 1e-6);
      expect(color.getZ(i)).toBeGreaterThan(color.getX(i) + 0.4); // blue, not white
    }
  });

  it('keeps the jet one stream: no gap between neighbours bigger than 0.15 m', () => {
    const from = { x: 2, y: 1.2, z: 3.5 };
    const to = { x: 2.8, y: 0.9, z: 2 };
    const fx = make();
    fx.burst('water', to, 0.5, { from });
    for (let moment = 0; moment < 2; moment += 1) {
      step(fx, 0.15); // the jet runs for 0.4 s: look at two moments
      const line = livePoints(fx)
        .filter((p) => p.distanceTo(new THREE.Vector3(to.x, to.y, to.z)) > 0.5)
        .sort(
          (a, b) =>
            a.distanceTo(new THREE.Vector3(from.x, from.y, from.z)) -
            b.distanceTo(new THREE.Vector3(from.x, from.y, from.z)),
        );
      expect(line.length).toBeGreaterThanOrEqual(8);
      for (let i = 1; i < line.length; i += 1)
        expect(line[i].distanceTo(line[i - 1])).toBeLessThanOrEqual(0.15);
    }
  });

  it('patches the real points shader of three: every chunk it replaces is still there', () => {
    const fx = make();
    const shader = {
      vertexShader: THREE.ShaderLib.points.vertexShader,
      fragmentShader: THREE.ShaderLib.points.fragmentShader,
    };
    fx.points.material.onBeforeCompile(shader);
    expect(shader.vertexShader).toContain('attribute float aSize;');
    expect(shader.vertexShader).toContain('gl_PointSize = size * aSize;');
    expect(shader.vertexShader).toContain('gl_PointSize = max(gl_PointSize, 4.0);');
    expect(shader.vertexShader).toContain('#include <logdepthbuf_vertex>');
  });

  it('makes straws at least 0.04 m wide and lighter than the bedding', () => {
    const fx = make();
    fx.straw.geometry.computeBoundingBox();
    const box = fx.straw.geometry.boundingBox;
    expect(box.max.x - box.min.x).toBeGreaterThanOrEqual(0.04 - 1e-6);
    // the bedding straw is 0xe0c36a: the flying straws are lighter
    expect(fx.straw.material.color.getHex()).toBe(0xf6e7a0);
  });
});

describe('point material (STA-025b)', () => {
  it('hands out the material of the points, which the dust of the entrance shares', () => {
    const fx = make();
    expect(fx.pointMaterial).toBeTruthy();
    expect(fx.pointMaterial.isPointsMaterial).toBe(true);
    expect(fx.points.material).toBe(fx.pointMaterial);
    expect(fx.pointMaterial.customProgramCacheKey()).toBe('stable-fx-points');
  });

  it('keeps the same material when the level changes (no new shader program)', () => {
    const fx = make('low');
    const material = fx.pointMaterial;
    fx.setLevel('high');
    expect(fx.pointMaterial).toBe(material);
    expect(fx.points.material).toBe(material);
  });

  it('gives the material back with the effects, once', () => {
    const release = vi.fn();
    const fx = make('low', { release });
    const material = fx.pointMaterial;
    fx.dispose();
    expect(release.mock.calls.filter(([o]) => o === material)).toHaveLength(1);
  });
});

describe('clear (STA-013b)', () => {
  it('exports the times of the jet', () => {
    expect(JET_EMIT_S).toBe(0.4);
    expect(JET_TRAVEL_S).toBe(0.2);
  });

  it('ends the water at once and leaves dust and straw alone', () => {
    const fx = make('high');
    fx.burst('water', POINT, 1);
    fx.burst('dust', POINT, 0.5);
    fx.burst('straw', POINT, 0.5);
    step(fx, 0.1);
    const before = fx.alive;
    expect(before.water).toBeGreaterThan(0);
    fx.clear('water');
    const after = fx.alive;
    expect(after.water).toBe(0);
    expect(after.dust).toBe(before.dust);
    expect(after.straw).toBe(before.straw);
  });

  it('clears the dust and the straw on request and refuses an unknown kind', () => {
    const fx = make('medium');
    fx.burst('dust', POINT, 1);
    fx.burst('straw', POINT, 1);
    fx.clear('dust');
    expect(fx.alive.dust).toBe(0);
    expect(fx.alive.straw).toBeGreaterThan(0);
    fx.clear('straw');
    expect(fx.alive.straw).toBe(0);
    expect(() => fx.clear('mud')).toThrow(/Unknown effect kind/);
  });

  it('draws nothing after clearing the only effect, and a new jet starts fresh', () => {
    const fx = make('low');
    fx.burst('water', POINT, 1);
    step(fx, 0.2);
    fx.clear('water');
    fx.update(1 / 60);
    expect(fx.points.geometry.drawRange.count).toBe(0);
    fx.burst('water', POINT, 1);
    expect(fx.alive.water).toBeGreaterThan(0);
  });
});
