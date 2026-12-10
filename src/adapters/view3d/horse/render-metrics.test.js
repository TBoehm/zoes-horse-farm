import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { bakeSkinnedGeometry } from './calm-geometry.js';
import { buildBlanketGeometry } from './blanket.js';
import { buildBodyGeometry, buildHalterGeometry, buildTackGeometry } from './geometry.js';
import {
  HORSE_EXTRAS,
  HORSE_GEOMETRY,
  gearMetrics,
  horseDrawCalls,
  horseGeometryBytes,
  horseParts,
  horseTriangles,
} from './render-metrics.js';
import { PROFILES } from './profile.js';
import { createSkeletonBones } from './skeleton.js';

const DETAILS = ['low', 'medium', 'high'];

function bytesOf(geometry, skip = []) {
  let sum = geometry.index ? geometry.index.array.byteLength : 0;
  for (const [name, attribute] of Object.entries(geometry.attributes)) {
    if (!skip.includes(name)) sum += attribute.array.byteLength;
  }
  return sum;
}

function rowOf(geometry, skip) {
  return {
    vertices: geometry.attributes.position.count,
    triangles: geometry.index.count / 3,
    bytes: bytesOf(geometry, skip),
  };
}

describe('HORSE_GEOMETRY', () => {
  const { index } = createSkeletonBones();

  it('matches the real body and tack geometries on every detail level', () => {
    for (const detail of DETAILS) {
      expect(HORSE_GEOMETRY.horse.body[detail]).toEqual(rowOf(buildBodyGeometry(index, detail)));
      expect(HORSE_GEOMETRY.horse.tack[detail]).toEqual(rowOf(buildTackGeometry(index, detail)));
    }
  });

  it('has the measured values of the start commit', () => {
    expect(HORSE_GEOMETRY.horse.body.low).toEqual({
      vertices: 1681,
      triangles: 3202,
      bytes: 167140,
    });
    expect(HORSE_GEOMETRY.horse.body.medium.triangles).toBe(8330);
    expect(HORSE_GEOMETRY.horse.body.high.triangles).toBe(17316);
    expect(HORSE_GEOMETRY.horse.tack.low.triangles).toBe(1228);
  });

  it('describes the calm body as the low body without the skin attributes', () => {
    const low = buildBodyGeometry(index, 'low');
    expect(HORSE_GEOMETRY.horse.calmBody.low).toEqual(rowOf(low, ['skinIndex', 'skinWeight']));
    expect(Object.keys(HORSE_GEOMETRY.horse.calmBody)).toEqual(['low']);
  });

  it('is frozen all the way down', () => {
    expect(Object.isFrozen(HORSE_GEOMETRY)).toBe(true);
    expect(Object.isFrozen(HORSE_GEOMETRY.horse)).toBe(true);
    expect(Object.isFrozen(HORSE_GEOMETRY.horse.body)).toBe(true);
    expect(Object.isFrozen(HORSE_GEOMETRY.horse.body.low)).toBe(true);
    expect(Object.isFrozen(HORSE_EXTRAS)).toBe(true);
    expect(Object.isFrozen(HORSE_EXTRAS.reins)).toBe(true);
  });

  it('has the measured extras (reins, bone texture)', () => {
    expect(HORSE_EXTRAS).toEqual({
      reins: { vertices: 88, triangles: 160, bytes: 4128 },
      boneTextureBytes: 4096,
    });
  });
});

describe('horseParts', () => {
  it('lists what a horse draws', () => {
    expect(horseParts({ tier: 'calm', detail: 'high', tack: true })).toEqual([
      { part: 'calmBody', detail: 'low' },
    ]);
    expect(horseParts({ tier: 'full', detail: 'medium', tack: false })).toEqual([
      { part: 'body', detail: 'medium' },
    ]);
    expect(horseParts({ tier: 'full', detail: 'high', tack: true })).toEqual([
      { part: 'body', detail: 'high' },
      { part: 'tack', detail: 'high' },
    ]);
  });
});

describe('triangles and draw calls', () => {
  it('use the defaults horse, full, low and no tack', () => {
    expect(horseTriangles({})).toBe(3202);
    expect(horseTriangles()).toBe(3202);
    expect(horseDrawCalls({})).toBe(1);
    expect(horseDrawCalls()).toBe(1);
  });

  it('count an unknown size as the horse', () => {
    expect(horseTriangles({ size: 'giraffe', detail: 'medium' })).toBe(8330);
  });

  it('count a calm horse as the low body, whatever detail and tack say', () => {
    for (const detail of DETAILS) {
      for (const tack of [false, true]) {
        expect(horseTriangles({ tier: 'calm', detail, tack })).toBe(3202);
        expect(horseDrawCalls({ tier: 'calm', tack })).toBe(1);
      }
    }
  });

  it('count tack and reins of a full horse', () => {
    expect(horseDrawCalls({ tier: 'full', tack: true })).toBe(3);
    expect(horseTriangles({ tier: 'full', detail: 'low', tack: true })).toBe(3202 + 1228 + 160);
  });
});

describe('horseGeometryBytes', () => {
  const body = (detail) => HORSE_GEOMETRY.horse.body[detail].bytes;
  const boneTexture = HORSE_EXTRAS.boneTextureBytes;

  it('is 0 for no horses', () => {
    expect(horseGeometryBytes([])).toBe(0);
  });

  it('counts the geometry of 8 calm horses once', () => {
    const horses = Array.from({ length: 8 }, () => ({ tier: 'calm', detail: 'low' }));
    expect(horseGeometryBytes(horses)).toBe(HORSE_GEOMETRY.horse.calmBody.low.bytes);
  });

  it('counts the geometry of 8 full horses once and a bone texture for each', () => {
    const horses = Array.from({ length: 8 }, () => ({ tier: 'full', detail: 'medium' }));
    expect(horseGeometryBytes(horses)).toBe(body('medium') + 8 * boneTexture);
  });

  it('counts each (part, detail, size) once and the reins of every horse with tack', () => {
    const horses = [
      { tier: 'full', detail: 'high', tack: true },
      { tier: 'full', detail: 'medium' },
      { tier: 'full', detail: 'medium', tack: true },
      { tier: 'calm', detail: 'high' },
    ];
    const want =
      body('high') +
      HORSE_GEOMETRY.horse.tack.high.bytes +
      body('medium') +
      HORSE_GEOMETRY.horse.tack.medium.bytes +
      HORSE_GEOMETRY.horse.calmBody.low.bytes +
      3 * boneTexture +
      2 * HORSE_EXTRAS.reins.bytes;
    expect(horseGeometryBytes(horses)).toBe(want);
  });

  it('uses the defaults and counts an unknown size as the horse', () => {
    expect(horseGeometryBytes([{}])).toBe(body('low') + boneTexture);
    expect(horseGeometryBytes([{ size: 'giraffe' }, { size: 'horse' }])).toBe(
      body('low') + 2 * boneTexture,
    );
  });
});

describe('pony rows (STA-009)', () => {
  const { index } = createSkeletonBones();

  it('match the real pony geometries and are not larger than the horse rows', () => {
    for (const detail of DETAILS) {
      const body = buildBodyGeometry(index, detail, PROFILES.pony);
      const tack = buildTackGeometry(index, detail, PROFILES.pony);
      expect(HORSE_GEOMETRY.pony.body[detail]).toEqual(rowOf(body));
      expect(HORSE_GEOMETRY.pony.tack[detail]).toEqual(rowOf(tack));
      for (const part of ['body', 'tack']) {
        for (const key of ['vertices', 'triangles', 'bytes'])
          expect(HORSE_GEOMETRY.pony[part][detail][key]).toBeLessThanOrEqual(
            HORSE_GEOMETRY.horse[part][detail][key],
          );
      }
    }
    const low = buildBodyGeometry(index, 'low', PROFILES.pony);
    expect(HORSE_GEOMETRY.pony.calmBody.low).toEqual(rowOf(low, ['skinIndex', 'skinWeight']));
  });

  it('count the pony as a size of its own', () => {
    expect(horseTriangles({ size: 'pony', detail: 'medium' })).toBe(
      HORSE_GEOMETRY.pony.body.medium.triangles,
    );
    expect(Object.isFrozen(HORSE_GEOMETRY.pony.body.low)).toBe(true);
    const horses = [{ size: 'horse' }, { size: 'pony' }, { size: 'pony' }];
    expect(horseGeometryBytes(horses)).toBe(
      HORSE_GEOMETRY.horse.body.low.bytes +
        HORSE_GEOMETRY.pony.body.low.bytes +
        3 * HORSE_EXTRAS.boneTextureBytes,
    );
  });
});

describe('blanket rows and gear metrics (STA-010)', () => {
  const sizes = ['horse', 'pony'];

  it('match the real blanket geometries of both sizes and the baked calm blanket', () => {
    for (const size of sizes) {
      const skeleton = createSkeletonBones(PROFILES[size]);
      for (const detail of DETAILS) {
        const blanket = buildBlanketGeometry(skeleton.index, detail, PROFILES[size]);
        expect(HORSE_GEOMETRY[size].blanket[detail]).toEqual(rowOf(blanket));
      }
      const low = buildBlanketGeometry(skeleton.index, 'low', PROFILES[size]);
      expect(HORSE_GEOMETRY[size].calmBlanket.low).toEqual(rowOf(low, ['skinIndex', 'skinWeight']));
      const mesh = new THREE.SkinnedMesh(low);
      const group = new THREE.Group();
      group.add(skeleton.root, mesh);
      group.updateMatrixWorld(true);
      mesh.bind(new THREE.Skeleton(skeleton.list));
      mesh.updateMatrixWorld(true);
      const baked = bakeSkinnedGeometry(low, mesh);
      expect(rowOf(baked)).toEqual(HORSE_GEOMETRY[size].calmBlanket.low);
    }
  });

  it('counts the blanket only without tack', () => {
    expect(horseParts({ detail: 'medium', blanket: true })).toEqual([
      { part: 'body', detail: 'medium' },
      { part: 'blanket', detail: 'medium' },
    ]);
    expect(horseParts({ detail: 'medium', blanket: true, tack: true })).toEqual([
      { part: 'body', detail: 'medium' },
      { part: 'tack', detail: 'medium' },
    ]);
    expect(horseParts({ tier: 'calm', blanket: true })).toEqual([
      { part: 'calmBody', detail: 'low' },
      { part: 'calmBlanket', detail: 'low' },
    ]);
    expect(horseParts({ tier: 'calm', blanket: true, tack: true })).toEqual([
      { part: 'calmBody', detail: 'low' },
    ]);
    expect(horseTriangles({ blanket: true })).toBe(3202 + 728);
    expect(horseTriangles({ blanket: true, tack: true })).toBe(3202 + 1228 + 160);
    expect(horseTriangles({ tier: 'calm', blanket: true })).toBe(3202 + 728);
    expect(horseDrawCalls({ blanket: true })).toBe(2);
    expect(horseDrawCalls({ tier: 'calm', blanket: true })).toBe(2);
    expect(horseDrawCalls({ blanket: true, tack: true })).toBe(3);
    expect(horseDrawCalls({ tier: 'calm', blanket: true, tack: true })).toBe(1);
  });

  it('adds the bytes of the blanket once per size, detail and kind', () => {
    const horses = [
      { detail: 'low', blanket: true },
      { detail: 'low', blanket: true },
      { tier: 'calm', blanket: true },
    ];
    expect(horseGeometryBytes(horses)).toBe(
      HORSE_GEOMETRY.horse.body.low.bytes +
        HORSE_GEOMETRY.horse.blanket.low.bytes +
        HORSE_GEOMETRY.horse.calmBody.low.bytes +
        HORSE_GEOMETRY.horse.calmBlanket.low.bytes +
        2 * HORSE_EXTRAS.boneTextureBytes,
    );
  });

  it('tells what the gear adds: blanket and saddle (tack + reins)', () => {
    const horse = gearMetrics({ detail: 'medium' });
    expect(horse.blanket).toEqual({ triangles: 1320, drawCalls: 1, bytes: 47520 });
    expect(horse.saddle).toEqual({
      triangles: HORSE_GEOMETRY.horse.tack.medium.triangles + HORSE_EXTRAS.reins.triangles,
      drawCalls: 2,
      bytes: HORSE_GEOMETRY.horse.tack.medium.bytes + HORSE_EXTRAS.reins.bytes,
    });
    expect(gearMetrics()).toEqual(gearMetrics({ size: 'horse', detail: 'low', tier: 'full' }));
    expect(gearMetrics({ size: 'giraffe', detail: 'high' })).toEqual(
      gearMetrics({ detail: 'high' }),
    );
    expect(gearMetrics({ tier: 'blend', detail: 'high' }).blanket.triangles).toBe(2944);
    const calm = gearMetrics({ tier: 'calm', detail: 'high' });
    expect(calm.blanket).toEqual({ triangles: 728, drawCalls: 1, bytes: 17472 });
    expect(calm.saddle).toEqual({ triangles: 0, drawCalls: 0, bytes: 0 });
  });
});

describe('the halter (STA-028)', () => {
  it.each(['horse', 'pony'])('has the numbers of the real geometry for the %s', (size) => {
    const { index } = createSkeletonBones(PROFILES[size]);
    for (const detail of DETAILS) {
      const geometry = buildHalterGeometry(index, detail, PROFILES[size]);
      expect(HORSE_GEOMETRY[size].halter[detail]).toEqual(rowOf(geometry));
    }
  });

  it('adds its bytes per horse, not shared, and only when asked for', () => {
    const one = { size: 'horse', tier: 'full', detail: 'medium' };
    const base = horseGeometryBytes([one]);
    const withHalter = horseGeometryBytes([{ ...one, halter: true }]);
    expect(withHalter - base).toBe(HORSE_GEOMETRY.horse.halter.medium.bytes);
    expect(
      horseGeometryBytes([
        { ...one, halter: true },
        { ...one, halter: true },
      ]) - horseGeometryBytes([one, one]),
    ).toBe(2 * HORSE_GEOMETRY.horse.halter.medium.bytes);
  });

  it('keeps the triangles and draw calls out of the horse (they are in LEAD_LOAD)', () => {
    expect(horseTriangles({ size: 'horse', tier: 'full', detail: 'low', halter: true })).toBe(
      horseTriangles({ size: 'horse', tier: 'full', detail: 'low' }),
    );
  });
});
