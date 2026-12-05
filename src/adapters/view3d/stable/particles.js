// The three short effects of the stable (STA-012): dust that falls off, flying straws and a water jet
// with splashes. Two meshes that are always visible but draw nothing when nothing lives
// (`drawRange` 0 / `count` 0), so their shaders are compiled with the scene. The pools are ring
// buffers per level; random numbers only come from the injected `rng`, time only from `update(dt)`.
//
//   const fx = createParticles({ level, rng, release });   scene.add(fx.group)
//   fx.burst('dust' | 'straw' | 'water', point, strength = 0.5, { from })   // from: start of the jet
//   fx.update(dt)        fx.alive → { dust, straw, water, total }
//   fx.setLevel(level)   a new pool (the old one goes through `release`), living particles are lost
//   fx.dispose()
import * as THREE from 'three';
import { releaseNow } from '../resilience.js';
import { STABLE_LAYOUT } from './layout.js';

/** Particles per pool and level: points (dust, jet, splashes) and straw instances. */
export const FX_POOLS = Object.freeze({
  low: Object.freeze({ points: 64, straws: 24 }),
  medium: Object.freeze({ points: 128, straws: 40 }),
  high: Object.freeze({ points: 192, straws: 64 }),
});

const DUST_COLOR = new THREE.Color(0xcdb89a);
const WATER_COLOR = new THREE.Color(0xbfe3f5);
const STRAW_COLOR = 0xe0c36a;
const MAX_STEP_S = 0.1;
const HIDDEN_Y = -100;
const JET_POINTS = 14;
const JET_EMIT_S = 0.1;
const JET_TRAVEL_S = 0.25;
const KINDS = ['dust', 'straw', 'water'];

const DEAD = 0;
const DUST = 1;
const JET = 2;
const SPLASH = 3;

const clamp01 = (x) => Math.min(1, Math.max(0, x));

export function createParticles({ level = 'low', rng, release = releaseNow }) {
  const group = new THREE.Group();
  group.name = 'stable-fx';
  const pointsMaterial = new THREE.PointsMaterial({
    size: 0.08,
    sizeAttenuation: true,
    vertexColors: true,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  });
  const strawMaterial = new THREE.MeshLambertMaterial({
    color: STRAW_COLOR,
    side: THREE.DoubleSide,
  });
  const strawGeometry = new THREE.PlaneGeometry(0.02, 0.22);

  let pool = FX_POOLS.low;
  let points = null;
  let straw = null;
  let dots = []; // the points pool: one record per slot
  let blades = []; // the straw pool
  let dotCursor = 0;
  let bladeCursor = 0;
  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const scale = new THREE.Vector3();
  const place = new THREE.Vector3();
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);

  const between = (lo, hi) => lo + (hi - lo) * rng();

  function build(nextLevel) {
    const old = { geometry: points?.geometry, mesh: straw };
    pool = FX_POOLS[nextLevel] ?? FX_POOLS.low;
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(pool.points * 3);
    for (let i = 0; i < pool.points; i += 1) positions[i * 3 + 1] = HIDDEN_Y;
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(pool.points * 3), 3));
    geometry.setDrawRange(0, 0);
    const nextPoints = new THREE.Points(geometry, pointsMaterial);
    nextPoints.name = 'stable-fx-points';
    nextPoints.frustumCulled = false;
    const nextStraw = new THREE.InstancedMesh(strawGeometry, strawMaterial, pool.straws);
    nextStraw.name = 'stable-fx-straw';
    nextStraw.frustumCulled = false;
    nextStraw.count = 0;
    for (let i = 0; i < pool.straws; i += 1) nextStraw.setMatrixAt(i, zero);
    if (old.geometry) group.remove(points);
    if (old.mesh) group.remove(straw);
    points = nextPoints;
    straw = nextStraw;
    group.add(points, straw);
    dots = Array.from({ length: pool.points }, () => ({ kind: DEAD }));
    blades = Array.from({ length: pool.straws }, () => ({ alive: false }));
    dotCursor = 0;
    bladeCursor = 0;
    api.points = points;
    api.straw = straw;
    if (old.geometry) release(old.geometry);
    if (old.mesh) release(old.mesh);
  }

  function spawnDot(kind, x, y, z, color) {
    const i = dotCursor;
    dotCursor = (dotCursor + 1) % dots.length;
    const d = dots[i];
    d.kind = kind;
    d.age = 0;
    d.delay = 0;
    d.x = x;
    d.y = y;
    d.z = z;
    d.vx = 0;
    d.vy = 0;
    d.vz = 0;
    points.geometry.attributes.color.setXYZ(i, color.r, color.g, color.b);
    return d;
  }

  function spawnDust(p, strength) {
    const n = Math.round(8 + 24 * strength);
    for (let i = 0; i < n; i += 1) {
      const d = spawnDot(
        DUST,
        p.x + between(-0.1, 0.1),
        p.y + between(0, 0.12),
        p.z + between(-0.1, 0.1),
        DUST_COLOR,
      );
      const angle = between(0, Math.PI * 2);
      const speed = between(0.1, 0.3) * (0.5 + strength);
      d.vx = Math.cos(angle) * speed;
      d.vz = Math.sin(angle) * speed;
      d.vy = between(0.02, 0.18);
      d.life = between(0.6, 1.0);
    }
  }

  function spawnWater(p, strength, from) {
    const start = from ?? STABLE_LAYOUT.washBay.nozzle;
    for (let i = 0; i < JET_POINTS; i += 1) {
      const d = spawnDot(JET, start.x, start.y, start.z, WATER_COLOR);
      d.delay = (i / (JET_POINTS - 1)) * JET_EMIT_S;
      d.life = d.delay + JET_TRAVEL_S + 0.05;
      d.from = [start.x, start.y, start.z];
      d.to = [p.x, p.y, p.z];
    }
    const splashes = Math.round(8 + 12 * strength);
    for (let i = 0; i < splashes; i += 1) {
      const d = spawnDot(SPLASH, p.x, HIDDEN_Y, p.z, WATER_COLOR);
      d.delay = JET_TRAVEL_S;
      d.life = JET_TRAVEL_S + between(0.2, 0.4);
      const angle = between(0, Math.PI * 2);
      const speed = between(0.4, 1.0);
      d.vx = Math.cos(angle) * speed;
      d.vz = Math.sin(angle) * speed;
      d.vy = between(1.0, 2.2);
      d.to = [p.x, p.y, p.z];
    }
  }

  function spawnStraw(p, strength) {
    const n = Math.round(3 + 9 * strength);
    for (let i = 0; i < n; i += 1) {
      const slot = bladeCursor;
      bladeCursor = (bladeCursor + 1) % blades.length;
      const b = blades[slot];
      const angle = between(0, Math.PI * 2);
      const speed = between(0.2, 0.6);
      b.alive = true;
      b.age = 0;
      b.life = between(0.8, 1.2);
      b.x = p.x + between(-0.1, 0.1);
      b.y = p.y + between(0, 0.15);
      b.z = p.z + between(-0.1, 0.1);
      b.vx = Math.cos(angle) * speed;
      b.vz = Math.sin(angle) * speed;
      b.vy = between(0.5, 1.2);
      b.rx = between(0, Math.PI);
      b.ry = between(0, Math.PI);
      b.rz = between(0, Math.PI);
      b.sx = between(-6, 6);
      b.sy = between(-6, 6);
      b.sz = between(-6, 6);
    }
  }

  function stepDots(dt) {
    const position = points.geometry.attributes.position;
    let top = 0;
    for (let i = 0; i < dots.length; i += 1) {
      const d = dots[i];
      if (d.kind === DEAD) continue;
      d.age += dt;
      if (d.age >= d.life) {
        d.kind = DEAD;
        position.setXYZ(i, 0, HIDDEN_Y, 0);
        continue;
      }
      top = i + 1;
      if (d.kind === DUST) {
        const drag = Math.max(0, 1 - 1.5 * dt);
        d.vx *= drag;
        d.vz *= drag;
        d.vy -= 0.4 * dt; // dust sinks
        d.x += d.vx * dt;
        d.y = Math.max(0.02, d.y + d.vy * dt);
        d.z += d.vz * dt;
      } else if (d.kind === JET) {
        const u = clamp01((d.age - d.delay) / JET_TRAVEL_S);
        d.x = d.from[0] + (d.to[0] - d.from[0]) * u;
        d.y = d.from[1] + (d.to[1] - d.from[1]) * u;
        d.z = d.from[2] + (d.to[2] - d.from[2]) * u;
      } else if (d.age < d.delay) {
        d.y = HIDDEN_Y;
      } else {
        if (d.y <= HIDDEN_Y + 1) {
          d.x = d.to[0];
          d.y = d.to[1];
          d.z = d.to[2];
        }
        d.vy -= 9.8 * dt;
        d.x += d.vx * dt;
        d.y = Math.max(d.to[1] - 0.4, d.y + d.vy * dt);
        d.z += d.vz * dt;
      }
      position.setXYZ(i, d.x, d.y, d.z);
    }
    points.geometry.setDrawRange(0, top);
    position.needsUpdate = true;
  }

  function stepStraws(dt) {
    let top = 0;
    for (let i = 0; i < blades.length; i += 1) {
      const b = blades[i];
      if (!b.alive) continue;
      b.age += dt;
      if (b.age >= b.life) {
        b.alive = false;
        straw.setMatrixAt(i, zero);
        continue;
      }
      top = i + 1;
      b.vy -= 3 * dt;
      b.x += b.vx * dt;
      b.y = Math.max(0.03, b.y + b.vy * dt);
      b.z += b.vz * dt;
      b.rx += b.sx * dt;
      b.ry += b.sy * dt;
      b.rz += b.sz * dt;
      const shrink = 1 - b.age / b.life;
      place.set(b.x, b.y, b.z);
      quaternion.setFromEuler(euler.set(b.rx, b.ry, b.rz));
      matrix.compose(place, quaternion, scale.set(shrink, shrink, shrink));
      straw.setMatrixAt(i, matrix);
    }
    straw.count = top;
    straw.instanceMatrix.needsUpdate = true;
  }

  const api = {
    group,
    points: null,
    straw: null,
    burst(kind, point, strength = 0.5, { from } = {}) {
      if (!KINDS.includes(kind)) throw new Error(`Unknown effect kind ${JSON.stringify(kind)}`);
      const s = clamp01(strength);
      if (kind === 'dust') spawnDust(point, s);
      else if (kind === 'straw') spawnStraw(point, s);
      else spawnWater(point, s, from);
      points.geometry.setDrawRange(0, dots.length);
      points.geometry.attributes.position.needsUpdate = true;
      points.geometry.attributes.color.needsUpdate = true;
      if (kind === 'straw') straw.count = blades.length;
    },
    update(dt) {
      const step = Math.min(Math.max(dt, 0), MAX_STEP_S);
      stepDots(step);
      stepStraws(step);
    },
    get alive() {
      const dust = dots.filter((d) => d.kind === DUST).length;
      const water = dots.filter((d) => d.kind === JET || d.kind === SPLASH).length;
      const strawCount = blades.filter((b) => b.alive).length;
      return { dust, straw: strawCount, water, total: dust + water + strawCount };
    },
    setLevel(nextLevel) {
      const next = FX_POOLS[nextLevel] ?? FX_POOLS.low;
      if (next === pool && points) return;
      build(nextLevel);
    },
    /** Every GPU object of the effects (also the shared materials). */
    gpuObjects() {
      return [points.geometry, straw, pointsMaterial, strawMaterial, strawGeometry];
    },
    dispose() {
      release(points.geometry);
      release(straw);
      release(pointsMaterial);
      release(strawMaterial);
      release(strawGeometry);
    },
  };
  build(level);
  return api;
}
