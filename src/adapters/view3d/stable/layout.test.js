import { describe, expect, it } from 'vitest';
import { BOX_COUNT } from '../../../domain/stable/boxes.js';
import { BLOB_WOBBLE, outdoorParts } from './outdoor-plan.js';
import {
  LEAD_FREE,
  PASTURE,
  PASTURE_CAMERA,
  STABLE_LAYOUT,
  YARD,
  barOffsets,
  boxLayout,
  horsePlace,
  leadFreeOverlaps,
  pastureDrinkSpots,
  pastureObstacles,
  pastureSpawns,
  pastureWornSpots,
  stableParts,
} from './layout.js';
import { pastureParts } from './pasture-plan.js';

const BOXES = Array.from({ length: BOX_COUNT }, (_, i) => i + 1);
const rel = (value, box) => value - boxLayout(box).x0;

describe('boxes in a row', () => {
  it('has eight boxes in one row on the -Z side of a straight aisle along +X', () => {
    expect(BOXES).toHaveLength(8);
    for (const b of BOXES) {
      const l = boxLayout(b);
      expect(l.center.z).toBeLessThan(0);
      expect(l.x1 - l.x0).toBeCloseTo(3.5, 9);
      expect(l.center.x).toBeCloseTo(l.x0 + 1.75, 9);
    }
    expect(STABLE_LAYOUT.aisle.z0).toBe(0);
    expect(STABLE_LAYOUT.aisle.z1 - STABLE_LAYOUT.aisle.z0).toBe(4);
  });

  it('numbers the boxes from the entrance: x grows with the number, box 1 starts at 0', () => {
    expect(boxLayout(1).x0).toBe(0);
    for (let b = 2; b <= 8; b += 1) {
      expect(boxLayout(b).center.x).toBeGreaterThan(boxLayout(b - 1).center.x);
      expect(boxLayout(b).x0 - boxLayout(b - 1).x0).toBeCloseTo(3.6, 9);
    }
    expect(boxLayout(8).x1).toBeCloseTo(28.7, 9);
    expect(STABLE_LAYOUT.aisle.x1).toBeCloseTo(28.8, 9);
    expect(STABLE_LAYOUT.aisle.entrance).toEqual({ x: 0, z: 2 });
  });

  it('throws for a box outside 1..8', () => {
    for (const bad of [0, 9, -1, 1.5, '1', null, undefined]) {
      expect(() => boxLayout(bad)).toThrow(/box/i);
      expect(() => horsePlace(bad, 'horse')).toThrow(/box/i);
    }
  });
});

describe('wash bay', () => {
  const w = STABLE_LAYOUT.washBay;

  it('lies behind box 8 at the end of the aisle and is 4 x 4 m', () => {
    expect(w.x0).toBeCloseTo(boxLayout(8).x1 + 0.1, 9);
    expect(w.x1 - w.x0).toBeCloseTo(4, 9);
    expect(w.z1 - w.z0).toBe(4);
    expect(w.z0).toBe(STABLE_LAYOUT.aisle.z0);
  });

  it('has the drain in the middle, the hose at the side wall and the place of a horse', () => {
    expect(w.drain.x).toBeCloseTo((w.x0 + w.x1) / 2, 9);
    expect(w.drain.z).toBeCloseTo((w.z0 + w.z1) / 2, 9);
    expect(w.holder.z).toBe(4);
    expect(w.holder.x).toBe(31.8);
    expect(w.nozzle.y).toBe(1.2);
    expect(w.place.x).toBeGreaterThan(w.x0);
    expect(w.place.x).toBeLessThan(w.x1);
    expect(w.place.heading).toBeCloseTo(Math.PI / 2, 9);
  });
});

describe('front and door', () => {
  const f = STABLE_LAYOUT.front;

  it('has wood up to 1.2 m, bars up to 2.2 m and a door of 1.26 x 2.2 m in the middle', () => {
    expect(f.woodHeight).toBe(1.2);
    expect(f.gridTop).toBe(2.2);
    expect(f.railY).toBe(2.4);
    for (const b of BOXES) {
      const l = boxLayout(b);
      expect(l.front.woodHeight).toBe(1.2);
      expect(l.front.gridTop).toBe(2.2);
      expect((l.front.opening.x0 + l.front.opening.x1) / 2).toBeCloseTo(l.center.x, 9);
      expect(l.front.opening.x1 - l.front.opening.x0).toBeCloseTo(1.2, 9);
      expect(l.door.closedX).toBeCloseTo(l.center.x, 9);
      expect(l.door.width).toBe(1.26);
      expect(l.door.height).toBe(2.2);
    }
  });

  it('puts the door on the aisle side of the front and opens it by 1.23 m towards +X', () => {
    const l = boxLayout(3);
    expect(l.door.z0).toBeGreaterThanOrEqual(l.front.z1);
    expect(l.door.openX - l.door.closedX).toBeCloseTo(1.23, 9);
  });

  it('leaves a clear passage for a horse when the door is open', () => {
    const l = boxLayout(5);
    const bladeStart = l.door.openX - l.door.width / 2;
    const passage = bladeStart - l.front.opening.x0;
    expect(passage).toBeGreaterThanOrEqual(1.1);
    // the open leaf lies outside the opening: it starts at its edge or beyond
    expect(bladeStart).toBeGreaterThanOrEqual(l.front.opening.x1 - 1e-9);
    // a horse is at most 0.55 m wide: half of it plus 0.05 m fit in the free half of the opening
    expect(bladeStart - l.center.x).toBeGreaterThanOrEqual(0.55 / 2 + 0.05);
    // the rail over the opening is higher than the highest horse (2.35 m) plus a margin
    expect(l.front.opening.height).toBe(2.4);
  });

  it('spaces the bars about 0.15 m apart', () => {
    for (const width of [1.15, 1.26]) {
      const bars = barOffsets(width);
      const gaps = bars.slice(1).map((x, i) => x - bars[i]);
      for (const gap of gaps) {
        expect(gap).toBeGreaterThan(0.13);
        expect(gap).toBeLessThanOrEqual(0.17);
      }
      expect(bars[0]).toBeGreaterThan(0);
      expect(bars.at(-1)).toBeLessThan(width);
    }
  });
});

describe('fittings of a box', () => {
  it('hangs the manger on the head wall, in front of the horse, at rim height 0.85 m', () => {
    for (const b of BOXES) {
      const l = boxLayout(b);
      const m = l.manger;
      expect(m.min.x).toBeCloseTo(l.headWallX, 9);
      expect(m.max.x - m.min.x).toBeCloseTo(0.45, 9);
      expect(m.max.z - m.min.z).toBeCloseTo(0.6, 9);
      expect((m.min.z + m.max.z) / 2).toBeCloseTo(l.place.horse.z, 9);
      expect(m.rim).toBe(0.85);
      expect(m.depth).toBe(0.25);
    }
  });

  it('puts the trough in the back corner of the head wall at rim height 0.75 m', () => {
    for (const b of BOXES) {
      const l = boxLayout(b);
      const t = l.trough;
      expect(t.center.x - t.radius).toBeGreaterThanOrEqual(l.headWallX);
      expect(t.center.x - l.headWallX).toBeCloseTo(0.62, 9);
      expect(t.center.z).toBeCloseTo(-3.15, 9);
      expect(t.center.z - t.radius).toBeGreaterThan(-3.5);
      expect(t.rim).toBe(0.75);
      expect(t.depth).toBe(0.06);
    }
  });

  it('keeps manger and trough apart by at least 0.3 m', () => {
    const l = boxLayout(1);
    const m = l.manger;
    const t = l.trough;
    const dx = Math.max(m.min.x - t.center.x, 0, t.center.x - m.max.x);
    const dz = Math.max(m.min.z - t.center.z, 0, t.center.z - m.max.z);
    expect(Math.hypot(dx, dz) - t.radius).toBeGreaterThanOrEqual(0.3);
  });

  it('has the same fittings relative to x0 in every box', () => {
    const base = boxLayout(1);
    for (const b of BOXES) {
      const l = boxLayout(b);
      expect(rel(l.manger.min.x, b)).toBeCloseTo(base.manger.min.x, 9);
      expect(rel(l.manger.max.x, b)).toBeCloseTo(base.manger.max.x, 9);
      expect(l.manger.min.z).toBe(base.manger.min.z);
      expect(rel(l.trough.center.x, b)).toBeCloseTo(base.trough.center.x, 9);
      expect(l.trough.center.z).toBe(base.trough.center.z);
      expect(rel(l.sign.x, b)).toBeCloseTo(base.sign.x, 9);
      expect(rel(l.bedding.min.x, b)).toBeCloseTo(base.bedding.min.x, 9);
      expect(rel(l.place.horse.x, b)).toBeCloseTo(base.place.horse.x, 9);
      expect(rel(l.place.pony.x, b)).toBeCloseTo(base.place.pony.x, 9);
    }
  });

  it('lets the bedding cover the inner floor minus 0.05 m and puts the sign on the front plate', () => {
    const l = boxLayout(2);
    expect(l.bedding.min.x).toBeCloseTo(l.x0 + 0.05, 9);
    expect(l.bedding.max.x).toBeCloseTo(l.x1 - 0.05, 9);
    expect(l.bedding.min.z).toBeCloseTo(-3.45, 9);
    expect(l.bedding.max.z).toBeCloseTo(-0.05, 9);
    expect(l.sign.y).toBe(2);
    expect(l.sign.z).toBeGreaterThan(l.front.z1);
    const plate = l.front.plates[0];
    expect(l.sign.x).toBeCloseTo((plate.x0 + plate.x1) / 2, 9);
  });
});

describe('place of horse and pony', () => {
  it('puts the chest of both sizes 0.95 m in front of the head wall, in every box', () => {
    for (const b of BOXES) {
      for (const size of ['horse', 'pony']) {
        const p = horsePlace(b, size);
        const l = boxLayout(b);
        expect(p.chestX - l.headWallX).toBeCloseTo(0.95, 9);
        // the chest is 0.20 m (horse) or 0.20 * 1.40 / 1.65 m (pony) in front of the origin
        expect(p.x - 0.2 * p.scale).toBeCloseTo(p.chestX, 9);
      }
    }
  });

  it('turns the head to -X and puts the pony on its own centre line', () => {
    const horse = horsePlace(4, 'horse');
    const pony = horsePlace(4, 'pony');
    expect(horse.heading).toBeCloseTo(-Math.PI / 2, 9);
    expect(pony.heading).toBeCloseTo(-Math.PI / 2, 9);
    expect(horse.z).toBe(-2.35);
    expect(pony.z).toBe(-2.5);
    expect(pony.scale).toBeCloseTo(1.4 / 1.65, 9);
    expect(horse.scale).toBe(1);
    expect(boxLayout(4).place).toEqual({ horse, pony });
  });

  it('treats an unknown size as a horse', () => {
    expect(horsePlace(1, 'x')).toEqual(horsePlace(1, 'horse'));
  });
});

const byNameOf = (list, name) => list.find((p) => p.name === name);

describe('fixed parts', () => {
  const parts = stableParts();
  const intersects = (p, region) =>
    p.min.x < region.max.x &&
    p.max.x > region.min.x &&
    p.min.y < region.max.y &&
    p.max.y > region.min.y &&
    p.min.z < region.max.z &&
    p.max.z > region.min.z;

  it('has named parts of the materials of the level with min below max', () => {
    expect(new Set(parts.map((p) => p.material))).toEqual(
      new Set(['shell', 'wood', 'metal', 'light', 'paving', 'brick']),
    );
    for (const level of ['medium', 'high']) {
      expect(new Set(stableParts(level).map((p) => p.material))).toEqual(
        new Set(['shell', 'wood', 'metal', 'light', 'paving', 'brick', 'tiles', 'rubber']),
      );
    }
    for (const p of parts) {
      expect(p.name).toBeTruthy();
      expect(p.min.x).toBeLessThan(p.max.x);
      expect(p.min.y).toBeLessThan(p.max.y);
      expect(p.min.z).toBeLessThan(p.max.z);
    }
  });

  it('cuts the surfaces along the material borders and changes no outline (STA-025a)', () => {
    const byName = (list, name) => list.find((p) => p.name === name);
    const brick = byName(parts, 'aisleWall.lower');
    const plaster = byName(parts, 'aisleWall');
    expect(brick.material).toBe('brick');
    // the plaster is split at the top of the windows (STA-025b): the part above has no cells, the
    // outline of the wall is the same
    const top = byName(parts, 'aisleWall.top');
    expect(top.material).toBe('shell');
    expect([brick.min.y, brick.max.y, plaster.min.y, plaster.max.y, top.min.y, top.max.y]).toEqual([
      0, 1.2, 1.2, 2.6, 2.6, 3.6,
    ]);
    expect([top.min.x, top.max.x, top.min.z, top.max.z]).toEqual([
      plaster.min.x,
      plaster.max.x,
      plaster.min.z,
      plaster.max.z,
    ]);
    for (const n of ['entrance.west', 'entrance.east', 'boxRow.endWall']) {
      expect(byName(parts, `${n}.lower`).material, n).toBe('brick');
      expect(byName(parts, `${n}.lower`).max.y, n).toBe(1.2);
    }
    expect(byName(parts, 'floor.aisle').material).toBe('paving');
    // the whole floor, as before, covers the same ground
    const floors = parts.filter((p) => p.name.startsWith('floor'));
    expect(Math.min(...floors.map((p) => p.min.x))).toBe(-0.1);
    expect(Math.max(...floors.map((p) => p.max.x))).toBeCloseTo(32.9, 9);
    expect(Math.min(...floors.map((p) => p.min.z))).toBe(-3.6);
    expect(Math.max(...floors.map((p) => p.max.z))).toBeCloseTo(4.1, 9);
  });

  it('puts the wash bay on paving on low, tiles and rubber from medium up', () => {
    expect(byNameOf(parts, 'washBay.floor').material).toBe('paving');
    expect(byNameOf(parts, 'washBay.sideWall.lower')).toBeUndefined();
    for (const level of ['medium', 'high']) {
      const list = stableParts(level);
      expect(byNameOf(list, 'washBay.floor').material).toBe('rubber');
      for (const n of ['washBay.sideWall', 'washBay.endWall']) {
        expect(byNameOf(list, `${n}.lower`).material).toBe('tiles');
        expect(byNameOf(list, `${n}.lower`).max.y).toBe(1.5);
        expect(byNameOf(list, n).min.y).toBe(1.5);
      }
    }
  });

  it('keeps the aisle free from the entrance to the wash bay', () => {
    const aisle = { min: { x: 0.05, y: 0.02, z: 0.15 }, max: { x: 28.75, y: 2.6, z: 3.85 } };
    expect(parts.filter((p) => intersects(p, aisle)).map((p) => p.name)).toEqual([]);
    // also the fronts and the doors of all boxes stay out of it, with every door open
    for (const b of BOXES) {
      const l = boxLayout(b);
      expect(l.front.z1).toBeLessThanOrEqual(0.15);
      expect(l.door.z1).toBeLessThanOrEqual(0.15);
    }
  });

  it('does not put anything into the free space of a box', () => {
    for (const b of BOXES) {
      const l = boxLayout(b);
      const space = {
        min: { x: l.x0 + 0.01, y: 0.02, z: -3.49 },
        max: { x: l.x1 - 0.01, y: 3.0, z: -0.01 },
      };
      const names = parts.filter((p) => intersects(p, space)).map((p) => p.name);
      expect(names).toEqual([]);
    }
  });

  it('has closed outer walls: rear wall, entrance side and the end of the row', () => {
    const names = parts.map((p) => p.name);
    for (const n of ['rearWall.lower', 'rearWall.upper', 'entrance.west', 'boxRow.endWall']) {
      expect(names).toContain(n);
    }
    const rear = parts.find((p) => p.name === 'rearWall.upper');
    expect(rear.max.y).toBe(3.6);
  });

  it('builds the partitions like the front: wood to 1.2 m, bars to 2.2 m', () => {
    for (let b = 1; b < BOX_COUNT; b += 1) {
      const wood = parts.find((p) => p.name === `partition.${b}.wood`);
      expect(wood.max.y).toBe(1.2);
      const bars = parts.filter((p) => p.name === `partition.${b}.bar`);
      expect(bars.length).toBeGreaterThan(10);
      for (const bar of bars) {
        expect(bar.max.y).toBe(2.2);
        expect(bar.shape).toBe('prism');
      }
    }
  });

  it('puts the hose of the wash bay at the side wall', () => {
    const holder = parts.find((p) => p.name === 'washBay.holder');
    expect(holder.material).toBe('metal');
    expect(holder.max.z).toBeCloseTo(4, 9);
    expect(parts.find((p) => p.name === 'washBay.hose').material).toBe('metal');
  });
});

describe('fixed parts of STA-025b (furnishing and light)', () => {
  const parts = stableParts('medium');
  const lowParts = stableParts('low');
  const byName = (list, name) => list.find((p) => p.name === name);

  it('makes the ceiling and the beams of wood', () => {
    expect(byName(parts, 'ceiling').material).toBe('wood');
    const beams = parts.filter((p) => p.name.startsWith('beam.'));
    expect(beams.length).toBe(BOX_COUNT + 2);
    for (const b of beams) expect(b.material).toBe('wood');
  });

  it('builds the rear wall as wood to 1.2 m, a wood band to 2.2 m and plaster above', () => {
    const [lower, band, upper] = ['rearWall.lower', 'rearWall.band', 'rearWall.upper'].map((n) =>
      byName(parts, n),
    );
    expect([lower.min.y, lower.max.y]).toEqual([0, 1.2]);
    expect([band.min.y, band.max.y, band.material]).toEqual([1.2, 2.2, 'wood']);
    expect([upper.min.y, upper.max.y, upper.material]).toEqual([2.2, 3.6, 'shell']);
    expect(band.min.x).toBe(lower.min.x);
    expect(band.max.x).toBe(lower.max.x);
  });

  it('puts a window in the rear wall of every box, the same relative to x0', () => {
    const holes = byName(parts, 'rearWall.upper').openings;
    expect(holes).toHaveLength(BOX_COUNT);
    for (let b = 1; b <= BOX_COUNT; b += 1) {
      const x0 = boxLayout(b).x0;
      const h = holes[b - 1];
      expect([h.u0 - x0, h.u1 - x0, h.v0, h.v1].map((n) => +n.toFixed(6))).toEqual([2, 3, 2.3, 3]);
    }
  });

  it('opens the aisle wall for the nine windows and the wash bay wall for the last one', () => {
    const holes = byName(parts, 'aisleWall').openings;
    expect(holes).toHaveLength(BOX_COUNT);
    holes.forEach((h, i) => {
      expect(h.u0).toBeCloseTo(1.2 + i * 3.6, 9);
      expect(h.u1 - h.u0).toBeCloseTo(1.4, 9);
      expect([h.v0, h.v1]).toEqual([1.5, 2.6]);
    });
    const wash = byName(parts, 'washBay.aisleWall');
    expect(wash.min.x).toBeCloseTo(28.8, 9);
    expect(wash.openings).toHaveLength(1);
    expect(wash.openings[0].u0).toBeCloseTo(1.2 + 8 * 3.6, 9);
  });

  it('cuts the upper rear wall and the plinths of the entrance and of the end wall into cells of the baked light', () => {
    for (const level of ['low', 'medium', 'high']) {
      const list = stableParts(level);
      const grids = [
        ['rearWall.upper', 'pz'],
        ['entrance.west', 'px'],
        ['entrance.west.lower', 'px'],
        ['entrance.east', 'px'],
        ['entrance.east.lower', 'px'],
        ['boxRow.endWall', 'nx'],
        ['boxRow.endWall.lower', 'nx'],
      ];
      for (const [name, side] of grids) {
        const p = byNameOf(list, name);
        expect(p.grid?.side, `${level} ${name}`).toBe(side);
        expect(Number.isFinite(p.grid.step.u), `${level} ${name}`).toBe(true);
      }
    }
  });

  it('ends the band of tiles at the sill of the window of the wash bay, 10 cm lower than before', () => {
    const tiles = byName(parts, 'washBay.aisleWall.lower');
    expect(tiles.material).toBe('tiles');
    expect(tiles.max.y).toBe(1.5);
    // the window starts where the tiles end: nothing is cut out of the band
    expect(tiles.openings ?? []).toEqual([]);
    const upper = byName(parts, 'washBay.aisleWall');
    expect(upper.openings[0]).toEqual(expect.objectContaining({ v0: 1.5, v1: 2.6 }));
  });

  it('ends the aisle wall at 28.8 m and gives the wash bay its own wall of tiles', () => {
    expect(byName(parts, 'aisleWall').max.x).toBeCloseTo(28.8, 9);
    expect(byName(parts, 'aisleWall.lower').max.x).toBeCloseTo(28.8, 9);
    expect(byName(parts, 'washBay.aisleWall.lower').material).toBe('tiles');
    expect(byName(lowParts, 'washBay.aisleWall').material).toBe('shell');
    expect(byName(lowParts, 'washBay.aisleWall').grid.band).toEqual({
      below: 1.5,
      color: 0xdde6ea,
    });
  });

  it('gives the grid parts the visible side and no grid to the others', () => {
    expect(byName(parts, 'aisleWall').grid.side).toBe('nz');
    expect(byName(parts, 'rearWall.upper').grid.side).toBe('pz');
    expect(byName(parts, 'ceiling').grid.side).toBe('ny');
    expect(byName(parts, 'floor.aisle').grid.side).toBe('py');
    expect(byName(parts, 'washBay.endWall').grid.side).toBe('nx');
    expect(byName(parts, 'partition.1.wood').grid).toBeUndefined();
  });

  it('cuts the aisle floor at every x0, every box centre and the lines of the light', () => {
    const floor = byName(parts, 'floor.aisle').grid;
    expect(floor.step.u).toBeCloseTo(1.8, 9);
    expect(floor.extra.v).toEqual([0.3, 2.0, 3.6, 4.0]);
    expect(floor.rect).toEqual({ u0: 0, u1: 28.8, v0: 0, v1: 4.0 });
  });

  it('covers the threshold of the entrance (x -0.1 .. 0) without a gap between yard and aisle', () => {
    const aisle = byName(parts, 'floor.aisle');
    const yard = outdoorParts('low').find((p) => p.name === 'yard.paving');
    // the cells of the aisle floor start at x 0, so the yard paving has to reach exactly there
    expect(aisle.grid.rect.u0).toBe(0);
    expect(yard.max.x).toBeGreaterThanOrEqual(aisle.grid.rect.u0);
    // the whole entrance (z 0.5 .. 3.5) is covered by the yard paving next to the aisle cells
    expect(yard.min.z).toBeLessThanOrEqual(0.5);
    expect(yard.max.z).toBeGreaterThanOrEqual(3.5);
    expect(aisle.grid.rect.v0).toBeLessThanOrEqual(0.5);
    expect(aisle.grid.rect.v1).toBeGreaterThanOrEqual(3.5);
  });

  it('shows the view outside as light parts behind the windows and the entrance', () => {
    for (let i = 0; i <= BOX_COUNT; i += 1) {
      const w = byName(parts, `window.${i}`);
      expect([w.material, w.shape, w.facing]).toEqual(['light', 'outlook', 'nz']);
      expect(w.min.z).toBeGreaterThan(4.1);
      expect(w.max.z - w.min.z).toBeLessThan(0.05);
      const [a, b] = [1.2 + i * 3.6, 2.6 + i * 3.6];
      expect(w.min.x).toBeLessThan(a);
      expect(w.max.x).toBeGreaterThan(b);
    }
  });

  it('joins the views behind the windows without a gap, the hills mirrored from window to window', () => {
    // a slanted look through a window passes the edge of its own view; the next view takes over
    for (const level of ['low', 'high']) {
      const list = stableParts(level);
      const views = Array.from({ length: BOX_COUNT + 1 }, (_, i) => byName(list, `window.${i}`));
      for (let i = 0; i < BOX_COUNT; i += 1) {
        expect(views[i].max.x, `window.${i}`).toBe(views[i + 1].min.x);
        expect(Boolean(views[i].mirror)).not.toBe(Boolean(views[i + 1].mirror));
        expect([views[i].min.z, views[i].min.y, views[i].max.y]).toEqual([
          views[i + 1].min.z,
          views[i + 1].min.y,
          views[i + 1].max.y,
        ]);
      }
      // the first one starts at the corner of the building, the last one reaches past its end
      expect(views[0].min.x).toBeLessThanOrEqual(0);
      expect(views[BOX_COUNT].max.x).toBeGreaterThan(STABLE_LAYOUT.washBay.x1 + 0.1);
    }
  });

  it('makes the lamps of the aisle lamps and keeps them above 3 m', () => {
    const lamps = parts.filter((p) => p.name.startsWith('lamp.'));
    expect(lamps).toHaveLength(5);
    for (const l of lamps) {
      expect([l.material, l.shape]).toEqual(['light', 'lamp']);
      expect(l.min.y).toBeGreaterThanOrEqual(3);
    }
  });

  it('cuts the floor of the wash bay at the drain', () => {
    expect(byName(stableParts('low'), 'washBay.floor').grid.extra).toEqual({ u: [30.8], v: [2.0] });
    // from 'medium' up there is also a ring of cut lines at 0.5 m round the drain
    const ring = byName(stableParts('medium'), 'washBay.floor').grid.extra;
    expect(ring).toEqual({ u: [30.3, 30.8, 31.3], v: [1.5, 2.0, 2.5] });
    expect(byName(parts, 'washBay.drain').shape).toBe('grate');
  });

  it('changes neither the front, the door, the manger, the trough, the place nor the sign', () => {
    const l = boxLayout(2);
    expect(l.sign).toEqual({ x: 3.6 + 0.575, y: 2.0, z: 0.1 });
    expect(l.trough.center.x).toBeCloseTo(3.6 + 0.62, 9);
    expect(l.manger.rim).toBe(0.85);
    expect(l.front.woodHeight).toBe(1.2);
    expect(l.door.width).toBe(1.26);
    expect(horsePlace(2, 'horse')).toEqual(
      expect.objectContaining({ x: 3.6 + 0.95 + 0.2, z: -2.35 }),
    );
  });
});

describe('the pasture behind the stable (STA-033a, rules 4 and 42)', () => {
  const a = PASTURE.area;
  const parts = stableParts('high');
  const rearWall = (prefix) =>
    parts.filter((p) => p.name === prefix || p.name.startsWith(`${prefix}.`));

  it('is as long as the row of boxes and about 20 m deep, directly behind the rear wall', () => {
    const rowLength = boxLayout(BOX_COUNT).x1 - boxLayout(1).x0;
    expect(a.x1 - a.x0).toBeGreaterThanOrEqual(rowLength);
    expect(a.z1 - a.z0).toBeGreaterThanOrEqual(20);
    expect(a.x0).toBeLessThanOrEqual(boxLayout(1).x0);
    // the grass ends at the rear wall, which is 0.2 m thick
    expect(a.z1).toBeLessThan(-STABLE_LAYOUT.box.depth);
    expect(a.z1).toBeGreaterThan(-STABLE_LAYOUT.box.depth - 0.5);
  });

  it('shares its fence with the yard: the west side lies on the east fence of the yard', () => {
    expect(a.x0).toBe(YARD.fence.x1);
    expect(a.z0).toBeLessThan(YARD.fence.z0);
    expect(a.z1).toBeGreaterThan(YARD.fence.z0);
  });

  it('keeps the trough, the shelter and the sand on the grass, apart from each other and from the doors', () => {
    const rects = pastureObstacles();
    expect(rects.map((r) => r.name).sort()).toEqual(['shelter', 'trough']);
    for (const r of rects) {
      expect(r.x0).toBeGreaterThan(a.x0 + 3);
      expect(r.x1).toBeLessThan(a.x1 - 1);
      expect(r.z0).toBeGreaterThan(a.z0);
      expect(r.z1).toBeLessThan(a.z1 - 3);
    }
    const [trough, shelter] = rects;
    expect(trough.x1 < shelter.x0 || shelter.x1 < trough.x0).toBe(true);
    const roll = PASTURE.roll;
    expect(roll.x - roll.radius).toBeGreaterThan(a.x0);
    expect(roll.x + roll.radius).toBeLessThan(a.x1);
    expect(roll.z - roll.radius).toBeGreaterThan(a.z0);
    expect(roll.z + roll.radius).toBeLessThan(a.z1);
  });

  it('gives every box a paddock door in the middle of its rear wall, as wide as the others, as high as the band', () => {
    for (const box of BOXES) {
      const l = boxLayout(box);
      const d = l.pastureDoor;
      expect((d.x0 + d.x1) / 2).toBeCloseTo((l.x0 + l.x1) / 2, 9);
      expect(d.width).toBe(STABLE_LAYOUT.pastureDoor.width);
      expect(d.height).toBe(2.2);
      expect(rel(d.x0, box)).toBeCloseTo(rel(boxLayout(1).pastureDoor.x0, 1), 9);
      // the leaf is flush with the inside of the wall, hinged at the side of the head wall
      expect(d.leaf.z1).toBeCloseTo(-STABLE_LAYOUT.box.depth, 9);
      expect(d.hinge.x).toBe(d.x0);
    }
  });

  it('leaves a gap of the width of the door in the lower rear wall and in the band of every box', () => {
    for (const name of ['rearWall.lower', 'rearWall.band']) {
      const pieces = rearWall(name);
      expect(pieces).toHaveLength(BOX_COUNT + 1);
      for (const box of BOXES) {
        const d = boxLayout(box).pastureDoor;
        const left = pieces[box - 1];
        const right = pieces[box];
        expect(left.max.x, `${name} box ${box}`).toBeCloseTo(d.x0, 9);
        expect(right.min.x, `${name} box ${box}`).toBeCloseTo(d.x1, 9);
      }
    }
    // the plaster above the doors stays closed
    expect(rearWall('rearWall.upper')).toHaveLength(1);
  });

  it('puts the pasture and its parts out of the way of the led pairs (LEAD_FREE)', () => {
    expect(LEAD_FREE.rects.length).toBeGreaterThan(0);
    for (const part of pastureParts('high')) {
      expect(leadFreeOverlaps(part), part.name).toBe(false);
    }
  });

  it('has the viewpoint outside the fence, so far that the whole pasture shows (see pastureShot)', () => {
    const { target, direction } = PASTURE_CAMERA;
    expect(Math.hypot(direction.x, direction.y, direction.z)).toBeCloseTo(1, 9);
    expect(target.x).toBeCloseTo((a.x0 + a.x1) / 2, 9);
    expect(target.z).toBeCloseTo((a.z0 + a.z1) / 2, 9);
    // from the north-west, looking down a little
    expect(direction.x).toBeLessThan(0);
    expect(direction.z).toBeLessThan(0);
    expect(direction.y).toBeGreaterThan(0);
  });

  it('has a drinking place that puts the head of the horse at the trough as in the box, for horse and pony', () => {
    for (const size of ['horse', 'pony']) {
      const spots = pastureDrinkSpots(size);
      expect(spots).toHaveLength(1);
      const t = PASTURE.trough;
      for (const { bowl, origin } of spots) {
        expect(bowl.z).toBe(t.z);
        expect(bowl.x).toBeGreaterThan(t.x - t.length / 2);
        expect(bowl.x).toBeLessThan(t.x + t.length / 2);
        // the horse faces west, as in the box, south of the trough
        expect(origin.heading).toBeCloseTo(-Math.PI / 2, 9);
        expect(origin.z).toBeGreaterThan(t.z + t.depth / 2);
        const inBox = horsePlace(1, size);
        const bowlInBox = boxLayout(1).trough.center;
        expect(origin.x - bowl.x).toBeCloseTo(inBox.x - bowlInBox.x, 9);
        expect(origin.z - bowl.z).toBeCloseTo(inBox.z - bowlInBox.z, 9);
      }
    }
  });

  it('has eight places to start, apart from each other, the trough, the shelter and the fence', () => {
    const spawns = pastureSpawns(8);
    expect(spawns).toHaveLength(8);
    expect(pastureSpawns(3)).toHaveLength(3);
    expect(pastureSpawns(0)).toHaveLength(0);
    expect(pastureSpawns(20)).toHaveLength(8);
    for (const [i, p] of spawns.entries()) {
      expect(p.x).toBeGreaterThan(a.x0 + 3);
      expect(p.x).toBeLessThan(a.x1 - 3);
      expect(p.z).toBeGreaterThan(a.z0 + 3);
      expect(p.z).toBeLessThan(a.z1 - 3);
      for (const q of spawns.slice(i + 1))
        expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThan(5);
      for (const r of pastureObstacles()) {
        const dx = Math.max(r.x0 - p.x, 0, p.x - r.x1);
        const dz = Math.max(r.z0 - p.z, 0, p.z - r.z1);
        expect(Math.hypot(dx, dz)).toBeGreaterThan(3);
      }
    }
  });
});

describe('the furnishing of the pasture (STA-033d, rule 42)', () => {
  const a = PASTURE.area;

  it('puts the gate into the north fence, wide enough for a horse, apart from the corners and the yard', () => {
    const g = PASTURE.gate;
    expect(g.x1 - g.x0).toBeGreaterThanOrEqual(2.5);
    expect(g.x0).toBeGreaterThan(a.x0 + 2);
    expect(g.x1).toBeLessThan(a.x1 - 2);
    for (const r of LEAD_FREE.rects)
      expect(g.x0 > r.x1 || g.x1 < r.x0 || a.z0 < r.z0 - 1).toBe(true);
    // not in the line of the shelter or in front of the trough
    expect(g.x1).toBeLessThan(PASTURE.shelter.x0);
  });

  it('has a worn place in front of each of the eight paddock doors, at the drinking place, in front of the shelter and the gate', () => {
    const spots = pastureWornSpots();
    expect(spots.map((spot) => spot.name)).toEqual([
      ...BOXES.map((box) => `door.${box}`),
      'trough',
      'shelter',
      'gate',
    ]);
    for (const box of BOXES) {
      const d = boxLayout(box).pastureDoor;
      const spot = spots.find((e) => e.name === `door.${box}`);
      expect(spot.x).toBeCloseTo((d.x0 + d.x1) / 2, 9);
      expect(spot.z + spot.rz).toBeCloseTo(a.z1, 9);
    }
    const trough = spots.find((e) => e.name === 'trough');
    expect(trough.x).toBeCloseTo(PASTURE.trough.x + PASTURE.trough.spots[0], 9);
    const shelter = spots.find((e) => e.name === 'shelter');
    expect(shelter.z - shelter.rz).toBeGreaterThan(PASTURE.shelter.z1);
    const gate = spots.find((e) => e.name === 'gate');
    expect(gate.x).toBeCloseTo((PASTURE.gate.x0 + PASTURE.gate.x1) / 2, 9);
    // all of them lie on the grass and apart from each other
    for (const spot of spots) {
      expect(spot.x - spot.rx).toBeGreaterThan(a.x0);
      expect(spot.x + spot.rx).toBeLessThan(a.x1);
      expect(spot.z - spot.rz).toBeGreaterThanOrEqual(a.z0 - 1e-9);
      expect(spot.z + spot.rz).toBeLessThanOrEqual(a.z1 + 1e-9);
    }
    for (const [i, p] of spots.entries()) {
      for (const q of spots.slice(i + 1)) {
        expect(
          Math.abs(p.x - q.x) >= p.rx + q.rx || Math.abs(p.z - q.z) >= p.rz + q.rz,
          `${p.name} ${q.name}`,
        ).toBe(true);
      }
    }
  });

  it('keeps the worn places off the sand to roll on', () => {
    const roll = PASTURE.roll;
    for (const spot of pastureWornSpots()) {
      expect(
        Math.hypot(spot.x - roll.x, spot.z - roll.z) - Math.max(spot.rx, spot.rz) * 1.1,
      ).toBeGreaterThan(roll.radius);
    }
  });

  it('stands the tree outside the fence with its crown over the pasture, at least 3 m above the grass', () => {
    const t = PASTURE.tree;
    expect(t.trunk.x - t.trunk.radius).toBeGreaterThan(a.x1);
    expect(t.crown.some((b) => b.x - b.rx < a.x1)).toBe(true);
    for (const b of t.crown) {
      expect(b.y - b.ry * BLOB_WOBBLE, 'lowest point of a blob').toBeGreaterThanOrEqual(
        t.minCrownY,
      );
    }
    expect(t.minCrownY).toBeGreaterThanOrEqual(3);
    // the shadow lies on the grass, under the crown
    expect(t.shade.x + t.shade.rx).toBeLessThanOrEqual(a.x1);
    expect(t.shade.z - t.shade.rz).toBeGreaterThan(a.z0);
    expect(t.shade.z + t.shade.rz).toBeLessThan(a.z1);
    const part = {
      kind: 'tree',
      name: 'tree.shade',
      x: t.trunk.x,
      z: t.trunk.z,
      radius: Math.max(...t.crown.map((b) => Math.hypot(b.x - t.trunk.x, b.z - t.trunk.z) + b.rx)),
      min: { x: t.trunk.x - 5, y: 0, z: t.trunk.z - 5 },
      max: { x: t.trunk.x + 5, y: 9, z: t.trunk.z + 5 },
    };
    expect(leadFreeOverlaps(part)).toBe(false);
  });

  it('keeps the tree away from what the pasture view shows: the trough, the shelter, the sand and the gate', () => {
    const t = PASTURE.tree;
    // the crown does not reach over the trough, the sand, the gate or the shelter (they are seen from the north-west)
    const reach = Math.min(...t.crown.map((b) => b.x - b.rx));
    expect(reach).toBeGreaterThan(PASTURE.roll.x + PASTURE.roll.radius);
    expect(reach).toBeGreaterThan(PASTURE.gate.x1);
    expect(reach).toBeGreaterThan(PASTURE.trough.x + PASTURE.trough.length / 2);
    const sh = PASTURE.shelter;
    for (const b of t.crown) {
      expect(b.z - b.rx > sh.z1 || b.x - b.rx > sh.x1 + 0.3).toBe(true);
    }
  });

  it('puts the hay rack and the salt lick inside the footprint of the shelter, hung under the roof', () => {
    const sh = PASTURE.shelter;
    const r = PASTURE.rack;
    const l = PASTURE.lick;
    expect(r.x0).toBeGreaterThan(sh.x0);
    expect(r.x1).toBeLessThan(sh.x1);
    expect(r.z0).toBeGreaterThan(sh.z0 + 0.1);
    expect(r.z1).toBeLessThan(sh.z1);
    expect(r.y1).toBeLessThan(sh.roofY0);
    expect(l.x - l.size / 2).toBeGreaterThan(sh.x0);
    expect(l.x + l.size / 2).toBeLessThan(sh.x1);
    expect(l.z - l.size / 2).toBeGreaterThan(sh.z0 + 0.1);
    expect(l.z + l.size / 2).toBeLessThan(sh.z1);
    // the two do not stand in each other
    expect(l.x - l.size / 2 > r.x1 || l.z - l.size / 2 > r.z1 || l.z + l.size / 2 < r.z0).toBe(
      true,
    );
  });

  it('keeps the tufts low: at most 0.3 m, the height of the grass a pony walks through', () => {
    expect(PASTURE.tufts.maxHeight).toBeLessThanOrEqual(0.3);
  });

  it('keeps the hedge near the viewpoint (north) lower than the one in the east, and both below a horse', () => {
    const { north, east } = PASTURE.surround.hedgeHeight;
    expect(north[1]).toBeLessThanOrEqual(0.75);
    expect(north[1]).toBeLessThan(east[0]);
    expect(east[1]).toBeLessThanOrEqual(1.2);
    for (const [lo, hi] of [north, east]) expect(hi).toBeGreaterThan(lo);
  });

  it('has the clearances that tufts and flowers keep (m), all positive and below a metre', () => {
    for (const key of ['fence', 'wall', 'roll', 'trough', 'shelter']) {
      expect(PASTURE.clearance[key], key).toBeGreaterThan(0);
      expect(PASTURE.clearance[key], key).toBeLessThan(1);
    }
    expect(Object.isFrozen(PASTURE.clearance)).toBe(true);
  });

  it('has the hedges behind the north and the east fence with gaps between the spans, inside the backdrop', () => {
    const s = PASTURE.surround;
    expect(s.north.z0 + s.hedgeThick).toBeLessThan(a.z0 - 1);
    expect(s.east.x0).toBeGreaterThan(a.x1 + 1);
    for (const spans of [s.north.spans, s.east.spans]) {
      expect(spans.length).toBeGreaterThanOrEqual(2);
      for (const [i, [from, to]] of spans.entries()) {
        expect(to).toBeGreaterThan(from);
        if (i > 0) expect(from - spans[i - 1][1], 'a gap').toBeGreaterThan(0.5);
      }
    }
    const b = YARD.backdrop;
    const corner = [s.east.x0 + s.hedgeThick, s.north.z0];
    expect(Math.hypot(corner[0] - b.x, corner[1] - b.z)).toBeLessThan(b.radius);
    // the trees of different heights stand outside the fence, inside the backdrop with their crowns
    expect(new Set(s.trees.map((tree) => tree.height)).size).toBeGreaterThanOrEqual(3);
    for (const tree of s.trees) {
      expect(tree.x > a.x1 + 3 || tree.z < a.z0 - 3, `${tree.x} ${tree.z}`).toBe(true);
      expect(Math.hypot(tree.x - b.x, tree.z - b.z) + tree.radius).toBeLessThan(b.radius);
    }
  });

  it('lets the parts of the pasture outside the fence stay off the ground of the led pairs', () => {
    const outside = outdoorParts('high').filter((p) =>
      /^(hedge|tree\.pasture|tree\.shade)/.test(p.name),
    );
    expect(outside.length).toBeGreaterThan(5);
    for (const part of outside) expect(leadFreeOverlaps(part), part.name).toBe(false);
  });
});
