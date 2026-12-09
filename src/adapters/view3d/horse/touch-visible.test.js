// Every knock shows a touch (rule 23, SRT-018, criterion 6): within 4 frames (at 60 fps) of the
// start of the fall a touching hoof is at most 0.15 m along and 0.1 m in height from the pole. The
// grid covers the speeds from the trot to the full gallop (8 m/s), straight and angled to 28
// degrees, every take-off from the last point (also the self-jump of a horse that is not asked to
// jump) to the reach. Frame-exact it need not be (decision of the user, 2026-12-05). Why not a
// unit test: where the hoof is on the screen is what the IK, the joint limiter and the pose blend
// make of the contact (poses.test.js and jump.test.js cover the pure part).
import { describe, expect, it } from 'vitest';
import { measureKnocked } from '../../../../tests/support/knock-helper.js';

const ALONG = 0.15;
const HEIGHT = 0.1;

const kinds = [
  ['cross 0.45', { kind: 'cross', height: 0.45 }, [3, 5.5, 7.5, 8]],
  ['vertical 0.7', { kind: 'vertical', height: 0.7 }, [5.8, 7.5, 8]],
  ['vertical 0.85', { kind: 'vertical', height: 0.85 }, [6.2, 7.5, 8]],
  ['oxer 0.7/0.7', { kind: 'oxer', height: 0.7, spread: 0.7 }, [5.8, 7.5, 8]],
];
const spots = [
  ['self-jump at the last point', () => -5], // Space is never pressed
  ['the last point', (z) => z.lastPoint + 0.02],
  ['the near edge', (z) => z.near],
  ['0.3 m before the near edge', (z) => z.near - 0.3],
  ['the reach', (z) => z.reach - 0.05],
];
const ANGLES = [0, 10, 20, 28];

// Known open (SRT-018): an approach at 8 m/s (straight, 10 degrees or 28 degrees) with a fore
// contact from the last point or about 0.3 m before the near edge: the forelegs reach the pole within 2 frames, a hoof hovers above
// the tolerance at the fall. Tried: smaller maxTrail (breaks knock.test.js), lower contact sink
// and reach limit (break the fore-hoof guards of continuity.test.js). The flip test below turns
// red when solved.
const OPEN = {
  horse: [
    'cross 0.45 at 8 m/s, 28 deg, self-jump at the last point',
    'cross 0.45 at 8 m/s, 28 deg, the last point',
    'vertical 0.85 at 8 m/s, 0 deg, self-jump at the last point',
    'vertical 0.85 at 8 m/s, 0 deg, the last point',
    'vertical 0.85 at 8 m/s, 10 deg, the last point',
    'cross 0.45 at 8 m/s, 28 deg, 0.3 m before the near edge',
    'vertical 0.85 at 8 m/s, 10 deg, 0.3 m before the near edge',
  ],
  pony: [
    'vertical 0.7 at 8 m/s, 10 deg, self-jump at the last point',
    'vertical 0.85 at 8 m/s, 10 deg, self-jump at the last point',
    'vertical 0.7 at 8 m/s, 10 deg, 0.3 m before the near edge',
  ],
};

function touchVisible(scenario) {
  const r = measureKnocked(scenario);
  if (r.falls.length === 0) return true; // not knocked from this take-off (risk 0 there)
  return r.falls[0].window.some((t) =>
    t.hooves.some((h) => Math.abs(h.dz) <= ALONG && Math.abs(h.dy) <= HEIGHT),
  );
}

describe.each(['horse', 'pony'])('a knock shows a touch around the fall (%s)', (size) => {
  const cases = [];
  for (const [kn, k, speeds] of kinds)
    for (const speed of speeds)
      for (const angle of ANGLES)
        for (const [spot, dist] of spots)
          cases.push({
            name: `${kn} at ${speed} m/s, ${angle} deg, ${spot}`,
            k,
            speed,
            angle,
            dist,
          });
  const open = new Set(OPEN[size]);

  it('every take-off of the grid shows a touch (except the open cases)', () => {
    const bad = cases
      .filter((c) => !open.has(c.name))
      .filter((c) => !touchVisible({ ...c.k, speed: c.speed, angle: c.angle, dist: c.dist, size }))
      .map((c) => c.name);
    expect(bad).toEqual([]);
  }, 600000);

  it('the known open cases are still open (turns red when they are solved: remove them)', () => {
    const solved = cases
      .filter((c) => open.has(c.name))
      .filter((c) => touchVisible({ ...c.k, speed: c.speed, angle: c.angle, dist: c.dist, size }))
      .map((c) => c.name);
    expect(solved).toEqual([]);
  }, 600000);

  it('the named case: oxer 0.7 at 8 m/s, 20 deg, self-jump', () => {
    expect(
      touchVisible({
        kind: 'oxer',
        height: 0.7,
        spread: 0.7,
        speed: 8,
        angle: 20,
        dist: () => -5,
        size,
      }),
    ).toBe(true);
  }, 300000);
});
