// The sequences of the stable (STA-013a): only saddling. The timeline is pure, the runner drives
// the saddle gear of a stable horse.
import * as THREE from 'three';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { installFakeCanvas } from '../../../../tests/support/fake-canvas.js';
import { TACK_FADE, tackFade } from '../horse/care-look.js';
import { DECOR_SHAPES } from './decor.js';
import { decorParts, frontDecorParts } from './decor-plan.js';
import { buildPartGeometries } from './props.js';
import { TUNING } from '../../../domain/sim/tuning.js';
import { STABLE_LAYOUT, stableParts } from './layout.js';
import {
  DRY_S,
  FAR_START_M,
  HALTER_FADE_S,
  CAMERA_BLEND_S,
  SADDLE_UP_S,
  createSequences,
  jetPoint,
  saddleTack,
  veilCover,
} from './sequences.js';
import { JET_EMIT_S, JET_TRAVEL_S } from './particles.js';
import { TEST_RECTS, closeShot, aisleShot, followShot } from './stable-camera.js';
import { createStableHorses, rosterTargets } from './stable-horses.js';
import {
  VEIL_S,
  bodyCentre,
  dryWalkPlan,
  feedWalkPlan,
  moveInPlan,
  outdoorTestPlan,
  rideLeadPlan,
  sampleWalk,
  washPlan,
} from './walk-path.js';
import { leaderTrack } from './lead-figure.js';
import { leadRun } from './lead-run.js';

beforeAll(() => installFakeCanvas());

const fakeHorse = () => ({ setTack: vi.fn() });
function runner(boxes = [3]) {
  const horses = new Map(boxes.map((box) => [box, fakeHorse()]));
  return { horses, seq: createSequences({ horse: (box) => horses.get(box) ?? null }) };
}
const lastTack = (h) => h.setTack.mock.calls.at(-1)?.[0];

describe('saddleTack (A1)', () => {
  it('goes from the start of the gear fade to 1 in SADDLE_UP_S and never leaves 0..1', () => {
    expect(saddleTack(0)).toBe(TACK_FADE[0]);
    expect(saddleTack(SADDLE_UP_S)).toBe(1);
    expect(saddleTack(SADDLE_UP_S * 3)).toBe(1);
    expect(saddleTack(-1)).toBeGreaterThan(0);
    let last = 0;
    for (let s = 0; s <= SADDLE_UP_S; s += 0.05) {
      const t = saddleTack(s);
      expect(t).toBeGreaterThanOrEqual(last);
      last = t;
    }
  });

  it('fades the gear in from the first frame by at most 1/20 of its pixels per frame (A2)', () => {
    let last = tackFade(saddleTack(0));
    for (let s = 1 / 60; s <= SADDLE_UP_S; s += 1 / 60) {
      const now = tackFade(saddleTack(s));
      expect(now - last).toBeLessThanOrEqual(0.05);
      last = now;
    }
    expect(tackFade(saddleTack(0.1))).toBeGreaterThan(0);
  });
});

describe('play saddleUp (A1, T3)', () => {
  it('shows the saddle gear at once (t > 0 from the start) and runs to 1 with update', () => {
    const { seq, horses } = runner();
    const run = seq.play('saddleUp', 3);
    expect(seq.playing).toBe(true);
    expect(lastTack(horses.get(3))).toBeGreaterThan(0);
    for (let i = 0; i < 11; i += 1) seq.update(0.1);
    expect(seq.playing).toBe(true);
    seq.update(0.15);
    expect(seq.playing).toBe(false);
    expect(lastTack(horses.get(3))).toBe(1);
    return expect(run.done).resolves.toEqual({ cancelled: false });
  });

  it('cancel in the middle takes the gear off at once and resolves cancelled', async () => {
    const { seq, horses } = runner();
    const run = seq.play('saddleUp', 3);
    seq.update(0.5);
    expect(lastTack(horses.get(3))).toBeGreaterThan(0);
    run.cancel();
    expect(seq.playing).toBe(false);
    expect(lastTack(horses.get(3))).toBe(0);
    await expect(run.done).resolves.toEqual({ cancelled: true });
    seq.update(0.5);
    expect(lastTack(horses.get(3))).toBe(0);
  });

  it('cancel after the end takes the gear off as well', async () => {
    const { seq, horses } = runner();
    const run = seq.play('saddleUp', 3);
    for (let i = 0; i < 20; i += 1) seq.update(0.1);
    expect(lastTack(horses.get(3))).toBe(1);
    await expect(run.done).resolves.toEqual({ cancelled: false });
    run.cancel();
    expect(lastTack(horses.get(3))).toBe(0);
    expect(seq.playing).toBe(false);
  });

  it('counts as running from the start until the end or cancel', () => {
    const { seq } = runner();
    expect(seq.playing).toBe(false);
    const run = seq.play('saddleUp', 3);
    expect(seq.playing).toBe(true);
    run.cancel();
    expect(seq.playing).toBe(false);
  });

  it('a stale cancel handle does not cancel a newer saddling of the same box', async () => {
    const { seq } = runner();
    const first = seq.play('saddleUp', 3);
    seq.settle();
    const second = seq.play('saddleUp', 3);
    first.cancel();
    expect(seq.playing).toBe(true);
    second.cancel();
    expect(seq.playing).toBe(false);
  });

  it('settle ends a running saddling at once with the gear complete', async () => {
    const { seq, horses } = runner();
    const run = seq.play('saddleUp', 3);
    seq.settle();
    expect(seq.playing).toBe(false);
    expect(lastTack(horses.get(3))).toBe(1);
    await expect(run.done).resolves.toEqual({ cancelled: false });
  });

  it('abortFor takes the gear off when the horse of the box leaves', async () => {
    const { seq, horses } = runner([3, 4]);
    const run = seq.play('saddleUp', 3);
    seq.abortFor(4);
    expect(seq.playing).toBe(true);
    seq.abortFor(3);
    expect(seq.playing).toBe(false);
    expect(lastTack(horses.get(3))).toBe(0);
    await expect(run.done).resolves.toEqual({ cancelled: true });
  });
});

describe('what play refuses (T7)', () => {
  it('throws for unknown kinds and changes nothing', () => {
    const { seq, horses } = runner();
    for (const kind of ['gallop', 'sleep', undefined]) {
      expect(() => seq.play(kind, 3), String(kind)).toThrow();
    }
    expect(seq.playing).toBe(false);
    expect(horses.get(3).setTack).not.toHaveBeenCalled();
  });

  it('throws for a free or invalid box and while another run plays', () => {
    const { seq, horses } = runner([3, 4]);
    expect(() => seq.play('saddleUp', 5)).toThrow();
    expect(() => seq.play('saddleUp', 0)).toThrow();
    seq.play('saddleUp', 3);
    expect(() => seq.play('saddleUp', 4)).toThrow();
    expect(horses.get(4).setTack).not.toHaveBeenCalled();
  });
});

describe('with the real horse (A2)', () => {
  it('hides the blanket from the first frame, keeps it wanted, and shows it after cancel', () => {
    const parent = new THREE.Group();
    const stable = createStableHorses({ level: 'high' });
    parent.add(stable.group);
    const box = (blanket) => [
      {
        box: 3,
        condition: null,
        horse: {
          box: 3,
          size: 'horse',
          coat: 'bay',
          marking: 'star',
          open: [],
          spotDirt: {},
          boxState: 'clean',
          blanket,
        },
      },
    ];
    stable.apply(rosterTargets(box(true)));
    stable.setFocus(3);
    const horse = () => stable.horse(3);
    expect(horse().careState().blanketVisible).toBe(true);
    const seq = createSequences({ horse: stable.horse });
    const run = seq.play('saddleUp', 3);
    expect(horse().careState().blanketVisible).toBe(false);
    expect(horse().careState().blanket).toBe(true);
    seq.update(0.6);
    expect(horse().careState().blanketVisible).toBe(false);
    run.cancel();
    expect(horse().careState().blanketVisible).toBe(true);
    expect(horse().careState().tack).toBe(0);
    // the roster does not touch a saddle: set while it runs, the gear stays
    seq.play('saddleUp', 3);
    stable.apply(rosterTargets(box(true)));
    expect(horse().careState().tack).toBeGreaterThan(0);
  });
});

// --- the walks (STA-013b) -------------------------------------------------------------------------

const FRAME = 1 / 60;
const APPEARANCE = { size: 'horse', coat: 'bay', marking: 'star' };

/** A runner with fake ports that note every call with the time of the run. */
function rig({
  box = 3,
  size = 'horse',
  close = true,
  reduced = false,
  start = aisleShot(STABLE_LAYOUT, box),
  led = false,
} = {}) {
  const horses = new Map([[box, { size, setTack: vi.fn(), setLook: vi.fn(), emote: vi.fn() }]]);
  const clock = { s: 0 };
  const log = [];
  const note =
    (name) =>
    (...args) => {
      log.push({ name, s: clock.s, args });
    };
  const goal = { cutBox: close ? box : null };
  const afterPose = close
    ? closeShot(STABLE_LAYOUT, box, size, TEST_RECTS[1])
    : aisleShot(STABLE_LAYOUT, box);
  const ports = {
    lead: vi.fn(note('lead')),
    door: vi.fn(note('door')),
    front: vi.fn(note('front')),
    burst: vi.fn(note('burst')),
    clearWater: vi.fn(note('clearWater')),
    veil: vi.fn(note('veil')),
    admit: vi.fn((b, appearance) => {
      note('admit')(b, appearance);
      horses.set(b, { size: appearance.size, setTack: vi.fn(), setLook: vi.fn() });
      return horses.get(b);
    }),
    camera: {
      current: () => start,
      after: () => ({ pose: afterPose, cutBox: goal.cutBox }),
      set: vi.fn(note('camera')),
    },
    doorSeconds: 0.8,
    reducedMotion: () => reduced,
    ...(led
      ? {
          leader: vi.fn(note('leader')),
          halter: vi.fn(note('halter')),
          rope: vi.fn(note('rope')),
          outdoors: vi.fn(note('outdoors')),
          portion: vi.fn(note('portion')),
          eat: vi.fn(note('eat')),
        }
      : {}),
  };
  const seq = createSequences({ horse: (b) => horses.get(b) ?? null, ...ports });
  const step = (dt = FRAME) => {
    seq.update(dt);
    clock.s += dt;
  };
  /** Steps until the run ends (or `limit` seconds); returns the seconds that it took. */
  const runOut = (limit = 40) => {
    let t = 0;
    while (seq.playing && t < limit) {
      step();
      t += FRAME;
    }
    return t;
  };
  const calls = (name) => log.filter((c) => c.name === name);
  return { seq, ports, horses, log, calls, step, runOut, clock, box, size, afterPose, goal };
}
const fronts = (calls) => {
  const shown = new Map();
  for (const c of calls) shown.set(c.args[0], c.args[1]);
  return shown;
};

describe('dryWalk (A1, A3, A13, A14, T1)', () => {
  it('puts the horse on the start of the plan in the first frame and leads it along the plan', () => {
    const r = rig();
    const plan = dryWalkPlan(3, 'horse');
    r.seq.play('dryWalk', 3);
    expect(r.calls('lead')[0].args).toEqual([3, sampleWalk(plan, 0)]);
    for (let i = 1; i <= 120; i += 1) {
      r.step();
      const [box, sample] = r.calls('lead').at(-1).args;
      expect(box).toBe(3);
      const want = sampleWalk(plan, i * FRAME);
      expect(sample.x).toBeCloseTo(want.x, 6);
      expect(sample.z).toBeCloseTo(want.z, 6);
    }
  });

  it('takes the duration of the care time, ends at its place and resolves (A3, T1)', async () => {
    const r = rig();
    const run = r.seq.play('dryWalk', 3);
    expect(r.seq.playing).toBe(true);
    const took = r.runOut();
    expect(Math.abs(took - dryWalkPlan(3, 'horse').duration)).toBeLessThanOrEqual(FRAME + 1e-9);
    expect(r.seq.playing).toBe(false);
    expect(r.calls('lead').at(-1).args).toEqual([3, null]);
    await expect(run.done).resolves.toEqual({ cancelled: false });
    expect(r.ports.camera.set).toHaveBeenLastCalledWith(null);
    const last = r.ports.camera.set.mock.calls.at(-2)[0];
    for (const axis of ['x', 'y', 'z']) {
      expect(last.position[axis]).toBeCloseTo(r.afterPose.position[axis], 9);
      expect(last.target[axis]).toBeCloseTo(r.afterPose.target[axis], 9);
    }
  });

  it('follows the body centre with the camera in the middle of the run (A1)', () => {
    const r = rig();
    const plan = dryWalkPlan(3, 'horse');
    r.seq.play('dryWalk', 3);
    const first = r.ports.camera.set.mock.calls[0][0];
    expect(first.position).toEqual(aisleShot(STABLE_LAYOUT, 3).position);
    r.runOut();
    // box 3 has its first veil in the aisle: the follow shot is checked up to it
    const veilAt = plan.cuts[0].at;
    const sets = r.calls('camera').filter((c) => c.s >= 1 && c.s <= veilAt - 0.5 - FRAME);
    expect(sets.length).toBeGreaterThan(100);
    for (const c of sets) {
      const at = bodyCentre(sampleWalk(plan, c.s + FRAME), 'horse');
      const pose = c.args[0];
      expect(Math.hypot(pose.target.x - at.x, pose.target.z - at.z)).toBeLessThanOrEqual(0.3);
    }
  });

  it('shows all fronts and opens the door from the start and closes it before the end (A13)', () => {
    const r = rig();
    const plan = dryWalkPlan(3, 'horse');
    r.seq.play('dryWalk', 3);
    const startFronts = r.calls('front').filter((c) => c.s === 0);
    expect(startFronts.map((c) => c.args[0]).sort()).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(startFronts.every((c) => c.args[1] === true && c.args[2].animate === true)).toBe(true);
    expect(r.calls('door')[0].args).toEqual([3, true, { animate: true }]);
    r.runOut();
    const closes = r.calls('door').filter((c) => c.args[1] === false);
    expect(closes).toHaveLength(1);
    const want = Math.min(plan.doorCloseAt, plan.duration - 0.8);
    expect(closes[0].s).toBeGreaterThanOrEqual(want - 2 * FRAME);
    expect(closes[0].s).toBeLessThanOrEqual(want + 2 * FRAME);
    expect(closes[0].s).toBeLessThanOrEqual(plan.duration - 0.8 + 2 * FRAME);
  });

  it('cuts away the front of the box of the close view after the end, all others are back (A14)', () => {
    const r = rig({ close: true });
    r.seq.play('dryWalk', 3);
    r.runOut();
    const shown = fronts(r.calls('front'));
    for (let b = 1; b <= 8; b += 1) expect(shown.get(b), `front ${b}`).toBe(b !== 3);
    const aisle = rig({ close: false });
    aisle.seq.play('dryWalk', 3);
    aisle.runOut();
    for (const v of fronts(aisle.calls('front')).values()) expect(v).toBe(true);
  });

  it('brings the fronts back during the last camera blend, not after the camera arrived (STA-013b#2)', () => {
    const r = rig({ close: true });
    const plan = dryWalkPlan(3, 'horse');
    r.seq.play('dryWalk', 3);
    r.runOut();
    const late = r.calls('front').filter((c) => c.s > 0);
    expect(late.length).toBeGreaterThan(0);
    // every change after the start happens while the camera still blends (before the last second ends)
    for (const c of late) {
      expect(c.s, `front ${c.args[0]}`).toBeLessThanOrEqual(plan.duration - 0.5);
      expect(c.s).toBeGreaterThanOrEqual(plan.duration - CAMERA_BLEND_S - 2 * FRAME);
    }
    // the front of the box of the close view is cut away before the camera settles
    const cut = late.filter((c) => c.args[0] === 3);
    expect(cut.at(-1).args[1]).toBe(false);
  });

  it('re-applies the fronts without animation when the goal of the camera changed after they came back', () => {
    const r = rig({ close: true });
    const plan = dryWalkPlan(3, 'horse');
    r.seq.play('dryWalk', 3);
    while (r.clock.s < plan.duration - CAMERA_BLEND_S + 4 * FRAME) r.step();
    // the fronts are back and box 3 is cut away; then the view moves on to box 4
    expect(fronts(r.calls('front')).get(3)).toBe(false);
    r.goal.cutBox = 4;
    r.runOut();
    const last = r.calls('front').filter((c) => c.args[2].animate === false);
    expect(last.length).toBe(8);
    expect(fronts(last).get(3)).toBe(true);
    expect(fronts(last).get(4)).toBe(false);
    expect([...fronts(last).entries()].filter(([, shown]) => !shown)).toHaveLength(1);
  });

  it('keeps the fronts alone at the end when the goal of the camera did not change', () => {
    const r = rig({ close: true });
    r.seq.play('dryWalk', 3);
    r.runOut();
    expect(r.calls('front').filter((c) => c.args[2].animate === false)).toHaveLength(0);
  });

  it('with reduced motion the camera cuts: no blend at the start or at the end (STA-013b#3)', () => {
    const r = rig({ close: true, reduced: true });
    const plan = dryWalkPlan(3, 'horse');
    r.seq.play('dryWalk', 3);
    r.runOut();
    const sets = r.calls('camera').filter((c) => c.args[0]);
    for (const c of sets) {
      const at = bodyCentre(sampleWalk(plan, Math.min(c.s + FRAME, plan.duration)), 'horse');
      if (at.x < 0) continue; // outdoors the yard camera takes over
      const want = followShot(STABLE_LAYOUT, at, 'horse', plan.lead);
      expect(c.args[0].position.x).toBeCloseTo(want.position.x, 2);
    }
    // the fronts change once, with the end of the run
    const late = r.calls('front').filter((c) => c.s > 0);
    for (const c of late) expect(c.s).toBeGreaterThanOrEqual(plan.duration - 2 * FRAME);
  });

  it('cuts under a veil instead of flying when the start is far from the view (STA-013b#3)', () => {
    const far = aisleShot(STABLE_LAYOUT, 8);
    const r = rig({ box: 8, close: false, start: far });
    r.horses.delete(8);
    const plan = moveInPlan(8, 'horse');
    const first = followShot(STABLE_LAYOUT, bodyCentre(sampleWalk(plan, 0), 'horse'), 'horse', 1);
    expect(Math.abs(far.position.x - first.position.x)).toBeGreaterThan(FAR_START_M);
    r.seq.play('moveIn', 8, { appearance: APPEARANCE });
    for (let i = 0; i < 60; i += 1) r.step();
    const sets = r.calls('camera').filter((c) => c.args[0] && c.s < 0.6);
    // the old view stays until the veil is closed, then the camera stands on the follow shot at once
    const jumps = sets.filter(
      (c, i) => i > 0 && Math.abs(c.args[0].position.x - sets[i - 1].args[0].position.x) > 1,
    );
    expect(jumps).toHaveLength(1);
    expect(jumps[0].s).toBeGreaterThanOrEqual(VEIL_S / 2 - 2 * FRAME);
    expect(jumps[0].s).toBeLessThanOrEqual(VEIL_S / 2 + 2 * FRAME);
    const closed = r.calls('veil').filter((c) => Math.abs(c.s - VEIL_S / 2) <= 2 * FRAME);
    expect(Math.max(...closed.map((c) => c.args[0]))).toBeGreaterThan(0.9);
    r.runOut(60);
  });

  it('has two veils, no jet and no water (the dry walk)', () => {
    const r = rig();
    r.seq.play('dryWalk', 3);
    r.runOut();
    const veils = r.calls('veil').map((c) => c.args[0]);
    let peaks = 0;
    for (let i = 1; i < veils.length - 1; i += 1) {
      if (veils[i] > 0.9 && veils[i] >= veils[i - 1] && veils[i] > veils[i + 1]) peaks += 1;
    }
    expect(peaks).toBeGreaterThanOrEqual(2);
    expect(veils.at(-1)).toBe(0);
    expect(r.ports.burst).not.toHaveBeenCalled();
  });

  it('cancel at ten moments: horse at its place, camera on its goal, door and fronts at once (A4)', async () => {
    const total = dryWalkPlan(3, 'horse').duration;
    for (let k = 0; k < 10; k += 1) {
      const r = rig();
      const run = r.seq.play('dryWalk', 3);
      const until = (total * (k + 0.5)) / 10;
      for (let t = 0; t < until; t += FRAME) r.step();
      const before = r.log.length;
      run.cancel();
      const after = r.log.slice(before);
      const names = after.map((c) => `${c.name}:${JSON.stringify(c.args[1] ?? null)}`);
      expect(after.find((c) => c.name === 'lead').args).toEqual([3, null]);
      expect(after.some((c) => c.name === 'clearWater')).toBe(true);
      expect(after.find((c) => c.name === 'veil').args).toEqual([0]);
      expect(after.find((c) => c.name === 'door').args).toEqual([3, false, { animate: false }]);
      expect(
        after.filter((c) => c.name === 'front').every((c) => c.args[2].animate === false),
      ).toBe(true);
      expect(fronts(after.filter((c) => c.name === 'front')).get(3), names.join()).toBe(false);
      expect(after.find((c) => c.name === 'camera').args).toEqual([null]);
      expect(r.seq.playing).toBe(false);
      await expect(run.done).resolves.toEqual({ cancelled: true });
      r.step();
      expect(r.calls('lead').at(-1).args).toEqual([3, null]);
    }
  });

  it('refuses a second run, a free box and changes nothing', () => {
    const r = rig();
    r.seq.play('dryWalk', 3);
    expect(() => r.seq.play('wash', 3)).toThrow();
    const free = rig();
    expect(() => free.seq.play('dryWalk', 4)).toThrow();
    expect(free.ports.lead).not.toHaveBeenCalled();
    expect(free.ports.door).not.toHaveBeenCalled();
  });
});

describe('wash (A2, A5, A6, T2)', () => {
  const plan = washPlan(3, 'horse');

  it('takes the duration of the care time and ends in the box', async () => {
    const r = rig();
    const run = r.seq.play('wash', 3);
    const took = r.runOut();
    expect(Math.abs(took - TUNING.stable.aftercareDurationS)).toBeLessThanOrEqual(FRAME + 1e-9);
    expect(r.calls('lead').at(-1).args).toEqual([3, null]);
    await expect(run.done).resolves.toEqual({ cancelled: false });
  });

  it('sprays from the nozzle at the horse on the wash place, only inside the jet window', () => {
    const r = rig();
    r.seq.play('wash', 3);
    r.runOut();
    const bursts = r.calls('burst');
    expect(bursts.length).toBeGreaterThanOrEqual(
      Math.floor((plan.jet.end - plan.jet.start) / JET_EMIT_S),
    );
    const pivot = plan.washPivot;
    for (const b of bursts) {
      const [kind, point, strength, options] = b.args;
      expect(kind).toBe('water');
      expect(strength).toBeGreaterThan(0);
      expect(options.from).toEqual(STABLE_LAYOUT.washBay.nozzle);
      expect(b.s).toBeGreaterThanOrEqual(plan.jet.start - FRAME);
      expect(b.s).toBeLessThan(plan.jet.end + FRAME);
      // on the flank: within 1.6 m of the pivot of the horse and at body height
      expect(Math.hypot(point.x - pivot.x, point.z - pivot.z)).toBeLessThan(1.6);
      expect(point.y).toBeGreaterThan(0.6);
      expect(point.y).toBeLessThan(1.6);
    }
    expect(r.calls('lead').find((c) => c.s >= plan.jet.start + 1).args[1].x).toBeCloseTo(
      STABLE_LAYOUT.washBay.place.x,
      6,
    );
  });

  it('lets the jet wander on the flank from the shoulder to the croup and back', () => {
    const sample = { x: 31.2, z: 2.0, heading: Math.PI / 2 }; // looks towards +x, right flank at +z
    const [shoulder, middle, croup, again] = [0, 0.6, 1.2, 2.4].map((s) =>
      jetPoint(sample, 'horse', s),
    );
    expect(shoulder.x).toBeGreaterThan(croup.x);
    expect(middle.x).toBeLessThan(shoulder.x);
    expect(middle.x).toBeGreaterThan(croup.x);
    expect(again.x).toBeCloseTo(shoulder.x, 9);
    for (const p of [shoulder, middle, croup]) {
      expect(p.x).toBeLessThan(sample.x);
      expect(p.z).toBeGreaterThan(sample.z); // the right flank: towards the aisle wall
    }
    const pony = jetPoint(sample, 'pony', 0);
    expect(sample.x - pony.x).toBeLessThan(sample.x - shoulder.x);
  });

  it('keeps the veil closed at the middle of a cut and open elsewhere', () => {
    expect(plan.cuts.length).toBeGreaterThan(0);
    for (const cut of plan.cuts) {
      expect(veilCover(plan, cut.at)).toBe(1);
      expect(veilCover(plan, cut.from)).toBeCloseTo(0, 9);
      expect(veilCover(plan, cut.to)).toBeCloseTo(0, 9);
      expect(veilCover(plan, cut.at - 0.15)).toBeGreaterThan(0.5);
    }
    expect(veilCover(plan, 0)).toBe(0);
    const r = rig();
    r.seq.play('wash', 3);
    r.runOut();
    const covers = r.calls('veil').map((c) => c.args[0]);
    expect(Math.max(...covers)).toBe(1);
    expect(r.calls('veil').at(-1).args).toEqual([0]);
  });

  it('reports the jet with onJet: start and end, also on cancel (T2)', async () => {
    const regular = rig();
    const events = [];
    const run = regular.seq.play('wash', 3);
    run.onJet((e) => events.push(e));
    regular.runOut();
    expect(events).toEqual(['start', 'end']);

    const inside = rig();
    const inEvents = [];
    const second = inside.seq.play('wash', 3);
    second.onJet((e) => inEvents.push(e));
    while (inEvents.length === 0) inside.step();
    expect(inEvents).toEqual(['start']);
    second.cancel();
    expect(inEvents).toEqual(['start', 'end']);
    expect(inside.ports.clearWater).toHaveBeenCalled();
    expect(inside.calls('lead').at(-1).args).toEqual([3, null]);

    const before = rig();
    const none = [];
    const third = before.seq.play('wash', 3);
    third.onJet((e) => none.push(e));
    for (let i = 0; i < 60; i += 1) before.step();
    third.cancel();
    expect(none).toEqual([]);
  });

  it('stops reporting after the off function and gives no onJet to the other kinds', () => {
    const r = rig();
    const run = r.seq.play('wash', 3);
    const seen = [];
    const off = run.onJet((e) => seen.push(e));
    off();
    r.runOut();
    expect(seen).toEqual([]);
    const dryRun = rig().seq.play('dryWalk', 3);
    expect(dryRun.onJet).toBeUndefined();
  });

  it('wets the fur from the jet at the horse to 1 at the end and dries it in 25 s (A5)', () => {
    const r = rig();
    const stable = r.horses.get(3);
    r.seq.play('wash', 3);
    const wetOf = () => stable.setLook.mock.calls.at(-1)?.[0].wet ?? 0;
    let last = 0;
    let rise = 0;
    while (r.seq.playing) {
      r.step();
      const t = r.clock.s;
      const w = r.seq.wetness(3);
      if (t < plan.jet.start + JET_TRAVEL_S - FRAME) expect(w).toBe(0);
      expect(w).toBeGreaterThanOrEqual(last - 1e-12);
      rise = Math.max(rise, w - last);
      last = w;
    }
    expect(wetOf()).toBe(1);
    expect(r.seq.wetness(3)).toBe(1);
    // drying: linear, the same step every frame, 0 after DRY_S
    let prev = 1;
    let t = 0;
    while (r.seq.wetness(3) > 0 && t < DRY_S + 1) {
      r.step();
      t += FRAME;
      const w = r.seq.wetness(3);
      expect(prev - w).toBeLessThanOrEqual(1 / (DRY_S * 60) + 1e-9);
      prev = w;
    }
    expect(t).toBeGreaterThan(DRY_S - 0.1);
    expect(t).toBeLessThan(DRY_S + 0.1);
    expect(r.seq.wetness(3)).toBe(0);
    expect(wetOf()).toBe(0);
  });

  it('keeps the wetness on cancel, before and in the jet, and dries it at the same rate (A6)', () => {
    for (const at of [3, plan.jet.start + JET_TRAVEL_S + 1]) {
      const r = rig();
      const run = r.seq.play('wash', 3);
      while (r.clock.s < at) r.step();
      const w = r.seq.wetness(3);
      run.cancel();
      expect(r.seq.wetness(3)).toBe(w);
      r.step();
      if (w > 0) expect(w - r.seq.wetness(3)).toBeCloseTo(FRAME / DRY_S, 9);
    }
  });

  it('forgets a horse that has left the box', () => {
    const r = rig();
    r.seq.play('wash', 3);
    r.runOut();
    expect(r.seq.wetness(3)).toBe(1);
    r.horses.delete(3);
    r.step();
    expect(r.seq.wetness(3)).toBe(0);
  });

  it('dries every horse at once with dryAll (leaving the stable, A8)', () => {
    const r = rig();
    r.seq.play('wash', 3);
    r.runOut();
    expect(r.seq.wetness(3)).toBe(1);
    r.seq.dryAll();
    expect(r.seq.wetness(3)).toBe(0);
    expect(r.horses.get(3).setLook).toHaveBeenLastCalledWith({ wet: 0 });
  });

  it('dries the horses of the other boxes meanwhile, also during a dry walk', () => {
    const r = rig();
    r.seq.play('wash', 3);
    r.runOut();
    r.seq.play('dryWalk', 3);
    for (let i = 0; i < 60; i += 1) r.step();
    expect(r.seq.wetness(3)).toBeCloseTo(1 - 1 / DRY_S, 6);
  });
});

describe('moveIn (A10, A11, P1, P2)', () => {
  it('needs a valid appearance and changes nothing without one (P2)', () => {
    for (const opts of [
      undefined,
      {},
      { appearance: { size: 'giraffe', coat: 'bay', marking: 'star' } },
      { appearance: { size: 'horse', coat: 'plaid', marking: 'star' } },
      { appearance: { size: 'horse', coat: 'bay', marking: 'stripe' } },
    ]) {
      const r = rig({ box: 8 });
      r.horses.delete(8);
      expect(() => r.seq.play('moveIn', 8, opts)).toThrow();
      expect(r.seq.playing).toBe(false);
      expect(r.log).toEqual([]);
      expect(r.horses.has(8)).toBe(false);
    }
  });

  it('admits the horse with the look, starts at the entrance and ends at its place (P1, A10)', async () => {
    const r = rig({ box: 8, close: false });
    r.horses.delete(8);
    const look = { size: 'pony', coat: 'dun', marking: 'blaze' };
    const run = r.seq.play('moveIn', 8, { appearance: look });
    expect(r.ports.admit).toHaveBeenCalledWith(8, look);
    expect(r.log.findIndex((c) => c.name === 'admit')).toBeLessThan(
      r.log.findIndex((c) => c.name === 'lead'),
    );
    const plan = moveInPlan(8, 'pony');
    expect(r.calls('lead')[0].args).toEqual([8, sampleWalk(plan, 0)]);
    expect(r.calls('lead')[0].args[1].x).toBeCloseTo(-0.5, 6); // at the entrance of the aisle
    const took = r.runOut(60);
    expect(took).toBeCloseTo(plan.duration, 1);
    expect(r.calls('lead').at(-1).args).toEqual([8, null]);
    await expect(run.done).resolves.toEqual({ cancelled: false });
    // the move-in ends in the aisle shot of the box: no front is cut away
    for (const v of fronts(r.calls('front')).values()) expect(v).toBe(true);
  });

  it('keeps nose and body centre in the cone of the follow camera, except under a full veil (A10)', () => {
    const r = rig({ box: 8, close: false });
    r.horses.delete(8);
    const plan = moveInPlan(8, 'horse');
    r.seq.play('moveIn', 8, { appearance: APPEARANCE });
    const fov = (58 / 2) * (Math.PI / 180);
    const angle = (pose, p) => {
      const look = [
        pose.target.x - pose.position.x,
        pose.target.y - pose.position.y,
        pose.target.z - pose.position.z,
      ];
      const to = [p.x - pose.position.x, p.y - pose.position.y, p.z - pose.position.z];
      const dot = look[0] * to[0] + look[1] * to[1] + look[2] * to[2];
      return Math.acos(Math.min(1, dot / (Math.hypot(...look) * Math.hypot(...to))));
    };
    let worst = 0;
    for (let t = 0; t <= plan.duration; t += 0.1) {
      if (veilCover(plan, t) > 0.9) continue;
      const sample = sampleWalk(plan, t);
      const centre = bodyCentre(sample, 'horse');
      const pose = followShot(STABLE_LAYOUT, centre, 'horse', 1, { pastBoxRow: true });
      const nose = {
        x: sample.x + Math.sin(sample.heading) * 1.1,
        y: 1.4,
        z: sample.z + Math.cos(sample.heading) * 1.1,
      };
      worst = Math.max(worst, angle(pose, nose), angle(pose, { ...centre, y: 1.0 }));
    }
    expect(worst).toBeLessThan(fov);
    r.runOut(60);
  });

  it('cancel puts the horse at its place, closes the door and ends cancelled (A11)', async () => {
    const r = rig({ box: 8, close: false });
    r.horses.delete(8);
    const run = r.seq.play('moveIn', 8, { appearance: APPEARANCE });
    for (let i = 0; i < 90; i += 1) r.step();
    run.cancel();
    expect(r.calls('lead').at(-1).args).toEqual([8, null]);
    expect(r.calls('door').at(-1).args).toEqual([8, false, { animate: false }]);
    await expect(run.done).resolves.toEqual({ cancelled: true });
  });

  it('takes over the horse that stands in the box (P4)', () => {
    const r = rig({ box: 8, close: false });
    const run = r.seq.play('moveIn', 8, { appearance: APPEARANCE });
    expect(r.ports.admit).toHaveBeenCalledWith(8, APPEARANCE);
    run.cancel();
  });
});

describe('settle and abortFor with the walks', () => {
  it('settle ends a walk at once as cancelled; abortFor leaves a walk alone (A12)', async () => {
    const r = rig();
    const run = r.seq.play('dryWalk', 3);
    r.seq.abortFor(3);
    expect(r.seq.playing).toBe(true);
    r.seq.settle();
    expect(r.seq.playing).toBe(false);
    expect(r.calls('lead').at(-1).args).toEqual([3, null]);
    await expect(run.done).resolves.toEqual({ cancelled: true });
  });

  it('reports the state of the run for the test hook', () => {
    const r = rig();
    expect(r.seq.state).toBeNull();
    r.seq.play('wash', 3);
    for (let i = 0; i < 120; i += 1) r.step();
    expect(r.seq.state).toMatchObject({ kind: 'wash', box: 3, jet: false });
    expect(r.seq.state.s).toBeCloseTo(2, 6);
    expect(r.seq.state.seconds).toBeCloseTo(TUNING.stable.aftercareDurationS, 6);
    r.runOut();
    expect(r.seq.state).toBeNull();
  });
});

describe('the follow camera sees the horse (X1)', () => {
  const LEVELS = ['low', 'medium', 'high'];
  const SIZES = ['horse', 'pony'];
  const BOXES = [1, 2, 3, 4, 5, 6, 7, 8];

  /** Mouth, neck, trunk and croup of the horse at a sample: world points at body height. */
  const bodyPoints = (sample, size) => {
    const k = size === 'pony' ? STABLE_LAYOUT.ponyScale : 1;
    const fx = Math.sin(sample.heading);
    const fz = Math.cos(sample.heading);
    const at = (along, y) => ({
      x: sample.x + fx * along * k,
      y: y * k,
      z: sample.z + fz * along * k,
    });
    return [at(1.1, 1.4), at(0.5, 1.6), at(-0.6, 1.3), at(-1.4, 1.5)];
  };

  /** Does the segment a→b cross the box of a decor part (the middle part of it, not its ends)? */
  const crosses = (a, b, part) => {
    let t0 = 0;
    let t1 = 1;
    for (const axis of ['x', 'y', 'z']) {
      const d = b[axis] - a[axis];
      if (Math.abs(d) < 1e-12) {
        if (a[axis] < part.min[axis] || a[axis] > part.max[axis]) return false;
      } else {
        const u0 = (part.min[axis] - a[axis]) / d;
        const u1 = (part.max[axis] - a[axis]) / d;
        t0 = Math.max(t0, Math.min(u0, u1));
        t1 = Math.min(t1, Math.max(u0, u1));
        if (t0 > t1) return false;
      }
    }
    return t1 > 0.02 && t0 < 0.98;
  };

  it('sees a part in the way (the check can fail)', () => {
    const part = { min: { x: 1, y: 0, z: -1 }, max: { x: 2, y: 3, z: 1 } };
    expect(crosses({ x: 0, y: 1, z: 0 }, { x: 4, y: 1, z: 0 }, part)).toBe(true);
    expect(crosses({ x: 0, y: 1, z: 3 }, { x: 4, y: 1, z: 3 }, part)).toBe(false);
    expect(crosses({ x: 0, y: 1, z: 0 }, { x: 0.5, y: 1, z: 0 }, part)).toBe(false);
  });

  it('has no part of the decoration between the camera and mouth, neck, trunk or croup, on every level', () => {
    for (const level of LEVELS) {
      const parts = [...decorParts(level), ...frontDecorParts()];
      for (const size of SIZES) {
        for (const box of BOXES) {
          const plans = {
            dryWalk: dryWalkPlan(box, size),
            wash: washPlan(box, size),
            moveIn: moveInPlan(box, size),
          };
          for (const [kind, plan] of Object.entries(plans)) {
            for (let t = 0; t <= plan.duration + 1e-9; t += 0.1) {
              if (veilCover(plan, t) > 0.9) continue;
              const sample = sampleWalk(plan, t);
              if (sample.x < 0) continue; // outdoors: the yard camera, see outdoor-camera.test.js
              const pose = followShot(STABLE_LAYOUT, bodyCentre(sample, size), size, plan.lead, {
                pastBoxRow: kind !== 'wash',
              });
              for (const [i, p] of bodyPoints(sample, size).entries()) {
                const hit = parts.find((part) => crosses(pose.position, p, part));
                expect(
                  hit?.name ?? null,
                  `${level} ${size} box ${box} ${kind} t ${t.toFixed(1)} point ${i}`,
                ).toBeNull();
              }
            }
          }
        }
      }
    }
  });
});

describe('the follow camera sees the horse through the real geometry (STA-013b#7)', () => {
  const BODY = [1.1, 0.5, -0.6, -1.4];

  /** One mesh of the real parts of the building and the decoration (windows and holes included). */
  function realWorld() {
    const parts = [...stableParts('high'), ...decorParts('high')].filter(
      (p) => !/^outlook/.test(p.name),
    );
    const geometries = buildPartGeometries(parts, 'high', { shapes: DECOR_SHAPES, bake: false });
    const group = new THREE.Group();
    for (const g of Object.values(geometries)) {
      group.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })));
    }
    group.updateMatrixWorld(true);
    return { group, geometries };
  }

  it('meets no triangle of the building or the decoration between camera and body (the check can fail)', () => {
    const { group, geometries } = realWorld();
    const caster = new THREE.Raycaster();
    const blocked = (from, to) => {
      const dir = new THREE.Vector3(to.x - from.x, to.y - from.y, to.z - from.z);
      const far = dir.length();
      caster.set(new THREE.Vector3(from.x, from.y, from.z), dir.normalize());
      caster.far = far - 0.02;
      return caster.intersectObject(group, true).length > 0;
    };
    // the check sees a wall: from the aisle through the rear wall of a box
    expect(blocked({ x: 3.5, y: 1.5, z: 2 }, { x: 3.5, y: 1.5, z: -6 })).toBe(true);
    let checked = 0;
    for (const size of ['horse', 'pony']) {
      const k = size === 'pony' ? STABLE_LAYOUT.ponyScale : 1;
      for (const box of [1, 5, 8]) {
        for (const plan of [dryWalkPlan(box, size), washPlan(box, size), moveInPlan(box, size)]) {
          for (let s = 0; s <= plan.duration + 1e-9; s += 0.7) {
            if (veilCover(plan, s) > 0.9) continue;
            const sample = sampleWalk(plan, s);
            if (sample.x < 0) continue; // outdoors: the yard camera
            const pose = followShot(STABLE_LAYOUT, bodyCentre(sample, size), size, plan.lead, {
              pastBoxRow: plan.kind !== 'wash',
            });
            for (const along of BODY) {
              const point = {
                x: sample.x + Math.sin(sample.heading) * along * k,
                y: 1.4 * k,
                z: sample.z + Math.cos(sample.heading) * along * k,
              };
              // inside the box the partitions stand between a camera in another box column and the horse
              if (point.z < 0.3) continue;
              expect(
                blocked(pose.position, point),
                `${size} box ${box} ${plan.kind} t ${s.toFixed(1)} at ${along}`,
              ).toBe(false);
              checked += 1;
            }
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(300);
    for (const g of Object.values(geometries)) g.dispose();
  });
});

describe('the mouth stays in the picture of the follow camera (L5)', () => {
  const FOV_DEG = 58;
  const ASPECT = 4 / 3; // the tablet window of 1024 x 768

  /** Is the point inside the picture of the camera (normalised device coordinates within +-1)? */
  const inPicture = (pose, p) => {
    const camera = new THREE.PerspectiveCamera(FOV_DEG, ASPECT, 0.1, 100);
    camera.position.set(pose.position.x, pose.position.y, pose.position.z);
    camera.lookAt(pose.target.x, pose.target.y, pose.target.z);
    camera.updateMatrixWorld(true);
    const ndc = new THREE.Vector3(p.x, p.y, p.z).project(camera);
    return Math.abs(ndc.x) <= 1 && Math.abs(ndc.y) <= 1 && ndc.z < 1;
  };

  const mouthShare = (plan, size) => {
    let seen = 0;
    let all = 0;
    for (let t = 0; t <= plan.duration + 1e-9; t += 0.1) {
      const sample = sampleWalk(plan, t);
      if (sample.x < 0) continue; // outdoors: the yard camera
      const pose = followShot(STABLE_LAYOUT, bodyCentre(sample, size), size, plan.lead, {
        pastBoxRow: plan.kind !== 'wash',
      });
      const k = size === 'pony' ? STABLE_LAYOUT.ponyScale : 1;
      const mouth = {
        x: sample.x + Math.sin(sample.heading) * 1.1 * k,
        y: 1.4 * k,
        z: sample.z + Math.cos(sample.heading) * 1.1 * k,
      };
      all += 1;
      if (inPicture(pose, mouth)) seen += 1;
    }
    return seen / all;
  };

  it('sees a point behind the camera as outside the picture (the check can fail)', () => {
    const pose = { position: { x: 0, y: 1, z: 0 }, target: { x: 0, y: 1, z: 5 } };
    expect(inPicture(pose, { x: 0, y: 1, z: 3 })).toBe(true);
    expect(inPicture(pose, { x: 0, y: 1, z: -3 })).toBe(false);
    expect(inPicture(pose, { x: 40, y: 1, z: 3 })).toBe(false);
  });

  it.each(['horse', 'pony'])(
    'keeps the mouth of the %s in the picture for at least 80 %% of the dry walk and of the wash',
    (size) => {
      for (const box of [1, 3, 8]) {
        expect(
          mouthShare(dryWalkPlan(box, size), size),
          `dryWalk box ${box}`,
        ).toBeGreaterThanOrEqual(0.8);
        expect(mouthShare(washPlan(box, size), size), `wash box ${box}`).toBeGreaterThanOrEqual(
          0.8,
        );
      }
      // the move-in into the last box (STA-013b#1): the camera keeps its distance at the end of the aisle
      expect(mouthShare(moveInPlan(8, size), size), 'moveIn box 8').toBeGreaterThanOrEqual(0.8);
    },
  );
});

describe('the shadow spot of the led horse (D4)', () => {
  it('lies under the horse, at 0.85 m behind the forefeet, on the floor outside the box', () => {
    const stable = createStableHorses({ level: 'low', bedHeight: () => 0.12 });
    stable.apply(
      rosterTargets([
        {
          box: 3,
          condition: null,
          horse: {
            box: 3,
            size: 'pony',
            coat: 'bay',
            marking: 'star',
            open: [],
            spotDirt: {},
            boxState: 'clean',
            blanket: false,
          },
        },
      ]),
    );
    const seq = createSequences({ horse: stable.horse, lead: stable.lead });
    seq.play('dryWalk', 3);
    const plan = dryWalkPlan(3, 'pony');
    const m = new THREE.Matrix4();
    const spot = new THREE.Vector3();
    for (let t = 0; t < plan.duration - 0.1; t += 0.1) {
      seq.update(0.1);
      stable.update(0.1);
      const sample = sampleWalk(plan, Math.min(t + 0.1, plan.duration));
      stable.shadow.getMatrixAt(0, m);
      spot.setFromMatrixPosition(m);
      const k = STABLE_LAYOUT.ponyScale;
      const under = {
        x: sample.x - Math.sin(sample.heading) * 0.85 * k,
        z: sample.z - Math.cos(sample.heading) * 0.85 * k,
      };
      expect(Math.hypot(spot.x - under.x, spot.z - under.z)).toBeLessThanOrEqual(0.05);
      const centre = bodyCentre(sample, 'pony');
      if (centre.z > 0.2) expect(spot.y).toBeCloseTo(0.008, 6);
      if (centre.z < -0.7) expect(spot.y).toBeCloseTo(0.12 + 0.008, 6);
    }
  });
});

// --- the leader, the halter and the rope in wash and move-in (STA-028) ---------------------------

describe('wash with a leader (STA-028)', () => {
  it('takes exactly the time of the plan, for every box, horse and pony: the entry and the exit are part of it (R22, R38)', async () => {
    for (const size of ['horse', 'pony']) {
      for (let box = 1; box <= 8; box += 1) {
        const r = rig({ led: true, box, size });
        const plan = washPlan(box, size);
        const handle = r.seq.play('wash', box);
        expect(r.seq.state.seconds).toBe(plan.duration);
        expect(r.seq.state.s).toBe(0);
        const took = r.runOut();
        expect(Math.abs(took - plan.duration), `${size} box ${box}`).toBeLessThanOrEqual(2 * FRAME);
        expect(plan.duration).toBeLessThanOrEqual(15 + 1e-9);
        await expect(handle.done).resolves.toEqual({ cancelled: false });
        // the run has ended with its plan; she walks on out of the picture, then she is gone
        expect(r.calls('leader').at(-1).args[0]).not.toBeNull();
        for (let t = 0; t < 2.5; t += FRAME) r.step();
        expect(r.calls('leader').at(-1).args).toEqual([null]);
      }
    }
  });

  it('has her in the door at the start, then walks the horse out with her', () => {
    const r = rig({ led: true, box: 3 });
    const plan = washPlan(3, 'horse');
    r.seq.play('wash', 3);
    const first = r.calls('leader')[0].args[0];
    expect(first.z).toBeGreaterThan(0.1);
    expect(r.calls('lead')[0].args[1]).toEqual(sampleWalk(plan, 0));
  });

  it('puts the halter on when she has come and takes it off in the box before she goes (R26, R38)', () => {
    const r = rig({ led: true, box: 3 });
    const plan = washPlan(3, 'horse');
    const run = leadRun(plan, 3, { entry: true });
    r.seq.play('wash', 3);
    r.runOut();
    const halter = r.calls('halter');
    expect(halter.every((c) => c.args[0] === 3)).toBe(true);
    const values = halter.map((c) => c.args[1]);
    expect(values.at(-1)).toBe(0);
    expect(Math.max(...values)).toBe(1);
    // none before she is near (the first value comes in the last half second before she is there)
    expect(halter[0].s).toBeGreaterThanOrEqual(run.comeS - 0.5 - 2 * FRAME);
    // the halter comes off in the box, before she goes through the door, and within the plan
    const off = halter.find((c, i) => i > 0 && c.args[1] === 0);
    expect(off.s).toBeGreaterThanOrEqual(run.goAt - 2 * FRAME);
    expect(off.s).toBeLessThanOrEqual(plan.duration + 2 * FRAME);
    // and the rope: on with the halter, off before she is out
    const rope = r.calls('rope').map((c) => c.args[0]);
    expect(rope[0]).toBe(true);
    expect(rope.at(-1)).toBe(false);
  });

  it('keeps the door open until she is out of it and closes it then (R38)', () => {
    const r = rig({ led: true, box: 3 });
    const plan = washPlan(3, 'horse');
    const run = leadRun(plan, 3, { entry: true });
    r.seq.play('wash', 3);
    r.runOut();
    const close = r.calls('door').find((c) => c.args[1] === false);
    expect(close.s).toBeGreaterThanOrEqual(run.doorOutAt - 2 * FRAME);
  });

  it('leads the dry walk by hand: halter on before the horse goes, off at the end, out and back (STA-029)', () => {
    const r = rig({ led: true, box: 3 });
    const plan = dryWalkPlan(3, 'horse');
    const run = leadRun(plan, 3, { entry: true });
    expect(run.comeS).toBe(plan.startHoldS);
    r.seq.play('dryWalk', 3);
    r.runOut();
    expect(r.calls('leader').length).toBeGreaterThan(100);
    const halter = r.calls('halter');
    // the halter is fully on when she steps off, a moment before the hold ends, and it is off again at the end
    const onBy = halter.find((c) => c.args[1] >= 1);
    expect(onBy.s).toBeLessThanOrEqual(run.halterOnAt + 2 * FRAME);
    expect(halter.at(-1).args).toEqual([3, 0]);
    const outdoors = r.calls('outdoors').map((c) => c.args[0]);
    expect(outdoors).toContain(true);
    expect(outdoors.at(-1)).toBe(false);
    expect(r.calls('rope').some((c) => c.args[0] === true)).toBe(true);
    expect(r.calls('rope').at(-1).args).toEqual([false]);
    // the horse is led, the blanket is left alone
    expect(r.horses.get(3).setLook).not.toHaveBeenCalled();
  });

  it('films the round outdoors and jumps only under a veil (STA-029)', () => {
    for (const box of [1, 3, 8]) {
      const r = rig({ led: true, box });
      const plan = dryWalkPlan(box, 'horse');
      r.seq.play('dryWalk', box);
      r.runOut();
      const sets = r.calls('camera').filter((c) => c.args[0]);
      // the pair is outdoors from the moment that its middle has left the entrance
      let outAt = 0;
      while (bodyCentre(sampleWalk(plan, outAt), 'horse').x > -0.5) outAt += FRAME;
      expect(r.calls('outdoors').some((c) => c.args[0] === true && c.s < outAt + 0.5)).toBe(true);
      const outside = sets.filter((c) => c.s > outAt + 2 && c.s < plan.cuts.at(-1).from - 0.5);
      expect(outside.length).toBeGreaterThan(300);
      expect(outside.every((c) => c.args[0].position.x < 0)).toBe(true);
      for (let i = 1; i < sets.length; i += 1) {
        const a = sets[i - 1].args[0].position;
        const b = sets[i].args[0].position;
        const jump = Math.hypot(a.x - b.x, a.z - b.z);
        if (jump <= 0.5) continue;
        const under = plan.cuts.some((c) => sets[i].s >= c.from && sets[i].s <= c.to + 2 * FRAME);
        // the start of the run and its end blend from and to the goal of the camera
        const edge = sets[i].s < 1 || sets[i].s > plan.duration - 1.5;
        expect(under || edge, `box ${box} t ${sets[i].s.toFixed(2)} jump ${jump.toFixed(2)}`).toBe(
          true,
        );
      }
    }
  });

  it('works without the leader ports (the plain rig of the run)', () => {
    const plain = rig({ box: 3 });
    plain.seq.play('dryWalk', 3);
    const took = plain.runOut();
    expect(Math.abs(took - dryWalkPlan(3, 'horse').duration)).toBeLessThanOrEqual(2 * FRAME);
  });

  it('sets leader, halter and rope back when it is cancelled or settled (R10, R22)', async () => {
    for (const how of ['cancel', 'settle']) {
      const r = rig({ led: true, box: 3 });
      const handle = r.seq.play('wash', 3);
      for (let i = 0; i < 240; i += 1) r.step();
      expect(r.calls('rope').at(-1).args[0]).toBe(true);
      if (how === 'cancel') handle.cancel();
      else r.seq.settle();
      expect(r.calls('leader').at(-1).args).toEqual([null]);
      expect(r.calls('halter').at(-1).args).toEqual([3, 0]);
      expect(r.calls('rope').at(-1).args).toEqual([false]);
      await expect(handle.done).resolves.toEqual({ cancelled: true });
      expect(r.seq.playing).toBe(false);
    }
  });

  it('stays inside the aisle: no outdoors, the follow shot all the way', () => {
    const r = rig({ led: true, box: 3 });
    r.seq.play('wash', 3);
    r.runOut();
    expect(r.calls('outdoors')).toEqual([]);
    for (const c of r.calls('camera')) {
      if (c.args[0]) expect(c.args[0].position.x).toBeGreaterThan(0.7);
    }
  });
});

describe('moveIn with a leader (STA-028)', () => {
  const walk = (box = 2) => rig({ led: true, box, start: aisleShot(STABLE_LAYOUT, box) });

  it('takes exactly the time of the plan, for every box, horse and pony (R38: the move-in keeps its duration)', () => {
    for (const size of ['horse', 'pony']) {
      for (let box = 1; box <= 8; box += 1) {
        const r = walk(box);
        r.seq.play('moveIn', box, { appearance: { ...APPEARANCE, size } });
        const took = r.runOut();
        const plan = moveInPlan(box, size);
        expect(Math.abs(took - plan.duration), `${size} box ${box}`).toBeLessThanOrEqual(2 * FRAME);
      }
    }
  });

  it('brings the horse with its halter on from the first frame and takes it off in the box', async () => {
    const r = walk();
    const plan = moveInPlan(2, 'horse');
    const handle = r.seq.play('moveIn', 2, { appearance: APPEARANCE });
    expect(r.calls('halter')[0].args).toEqual([2, 1]);
    expect(r.calls('rope')[0].args).toEqual([true]);
    const took = r.runOut();
    const run = leadRun(plan, 2, { entry: false });
    expect(Math.abs(took - plan.duration)).toBeLessThanOrEqual(2 * FRAME);
    expect(run.exitS).toBe(0);
    expect(r.calls('halter').at(-1).args).toEqual([2, 0]);
    await expect(handle.done).resolves.toEqual({ cancelled: false });
    expect(r.calls('leader').at(-1).args[0]).not.toBeNull();
    for (let t = 0; t < 2.5; t += FRAME) r.step();
    expect(r.calls('leader').at(-1).args).toEqual([null]);
    expect(r.calls('rope').at(-1).args).toEqual([false]);
  });

  it('ends her walk out at once when the stable settles', () => {
    const r = walk();
    r.seq.play('moveIn', 2, { appearance: APPEARANCE });
    r.runOut();
    expect(r.calls('leader').at(-1).args[0]).not.toBeNull();
    r.seq.settle();
    expect(r.calls('leader').at(-1).args).toEqual([null]);
  });

  it('ends her walk out at once when the next run starts', () => {
    const r = walk();
    r.seq.play('moveIn', 2, { appearance: APPEARANCE });
    r.runOut();
    expect(r.calls('leader').at(-1).args[0]).not.toBeNull();
    r.seq.play('saddleUp', 2); // a run that does not lead: only the end of the tail clears her
    expect(r.calls('leader').at(-1).args).toEqual([null]);
    r.seq.settle();
  });

  it('ends her walk out at once on endTail', () => {
    const r = walk();
    r.seq.play('moveIn', 2, { appearance: APPEARANCE });
    r.runOut();
    expect(r.calls('leader').at(-1).args[0]).not.toBeNull();
    r.seq.endTail();
    expect(r.calls('leader').at(-1).args).toEqual([null]);
  });

  it('starts outside, goes in through the entrance and the camera goes with it through the opening', () => {
    const r = walk();
    r.seq.play('moveIn', 2, { appearance: APPEARANCE });
    expect(r.calls('outdoors')[0].args).toEqual([true]);
    expect(r.seq.state.outdoors).toBe(true);
    r.runOut();
    const flips = r.calls('outdoors').map((c) => c.args[0]);
    expect(flips).toEqual([true, false]);
    // the camera goes out and in again; none of its poses is ever in the wall of the entrance
    const poses = r.calls('camera').filter((c) => c.args[0]);
    expect(poses.some((c) => c.args[0].position.x < 0)).toBe(true);
    let outside = poses[0].args[0].position.x < 0;
    let crossed = 0;
    for (const { args } of poses) {
      const { x, y, z } = args[0].position;
      if (x > -0.12 && x < 0.02) {
        expect(z).toBeGreaterThan(0.55);
        expect(z).toBeLessThan(3.45);
        expect(y).toBeLessThan(2.9);
      }
      if (outside !== x < 0) crossed += 1;
      outside = x < 0;
    }
    expect(crossed).toBe(2); // the view of the stable, outside, the view of the box
  });

  it('never has a jump of the camera of more than 0.25 m per frame except under a veil', () => {
    const r = walk(2);
    r.seq.play('moveIn', 2, { appearance: APPEARANCE });
    let before = null;
    let worst = 0;
    while (r.seq.playing) {
      r.step();
      const pose = r.calls('camera').at(-1).args[0];
      const veil = r.calls('veil').at(-1)?.args[0] ?? 0;
      if (pose && before && veil < 0.01) {
        worst = Math.max(
          worst,
          Math.hypot(
            pose.position.x - before.position.x,
            pose.position.y - before.position.y,
            pose.position.z - before.position.z,
          ),
        );
      }
      before = pose;
    }
    expect(worst).toBeLessThanOrEqual(0.25);
  });

  it('ends with nothing outside, and cancelling outside puts the other horses back', () => {
    const r = walk();
    const handle = r.seq.play('moveIn', 2, { appearance: APPEARANCE });
    for (let i = 0; i < 20; i += 1) r.step();
    handle.cancel();
    expect(r.calls('outdoors').at(-1).args).toEqual([false]);
    expect(r.calls('leader').at(-1).args).toEqual([null]);
  });
});

describe('leadYard, the test route outdoors (STA-028)', () => {
  const yard = (size = 'horse') =>
    rig({ led: true, box: 6, size, start: aisleShot(STABLE_LAYOUT, 6) });

  it('leads the horse of the box over the route outdoors and back to its box', async () => {
    const r = yard();
    const plan = outdoorTestPlan('horse');
    const handle = r.seq.play('leadYard', 6);
    // the route starts at the entrance of the aisle and goes out into the yard
    expect(r.seq.state).toMatchObject({ kind: 'leadYard', box: 6, outdoors: false });
    expect(r.calls('lead')[0].args[1]).toMatchObject({ x: sampleWalk(plan, 0).x });
    expect(r.calls('halter')[0].args).toEqual([6, 1]);
    const took = r.runOut(80);
    expect(took).toBeGreaterThan(plan.duration);
    expect(took).toBeLessThan(plan.duration + 3);
    await expect(handle.done).resolves.toEqual({ cancelled: false });
    expect(r.calls('lead').at(-1).args).toEqual([6, null]);
    expect(r.calls('leader').at(-1).args).toEqual([null]);
    expect(r.calls('halter').at(-1).args).toEqual([6, 0]);
    expect(r.calls('rope').at(-1).args).toEqual([false]);
    // out into the yard, and the horses are shown again at the end
    expect(r.calls('outdoors').map((c) => c.args[0])).toEqual([true, false]);
  });

  it('keeps the leader on the track of the leader along the route', () => {
    const r = yard('pony');
    const plan = outdoorTestPlan('pony');
    r.seq.play('leadYard', 6);
    const track = leaderTrack((t) => sampleWalk(plan, t), plan.duration, 'pony', null);
    for (let i = 0; i < 40 && r.seq.playing; i += 1) r.step(0.5);
    const placed = r.calls('leader').filter((c) => c.args[0]);
    expect(placed.length).toBeGreaterThan(10);
    const at = r.seq.state.s;
    const here = r.calls('leader').at(-1).args[0];
    expect(Math.hypot(here.x - track.at(at).x, here.z - track.at(at).z)).toBeLessThan(0.6);
  });

  it('cancels at once: leader, rope, halter and the other horses are back', async () => {
    const r = yard();
    const handle = r.seq.play('leadYard', 6);
    for (let i = 0; i < 100; i += 1) r.step();
    handle.cancel();
    await expect(handle.done).resolves.toEqual({ cancelled: true });
    expect(r.seq.playing).toBe(false);
    expect(r.calls('leader').at(-1).args).toEqual([null]);
    expect(r.calls('rope').at(-1).args).toEqual([false]);
    expect(r.calls('halter').at(-1).args).toEqual([6, 0]);
    expect(r.calls('outdoors').at(-1).args).toEqual([false]);
  });
});

describe('saddleUp without the bridle and halterOn (STA-030, rule 39)', () => {
  it('shows saddle and blanket-free gear without bridle and reins when asked, to the end', async () => {
    const { seq, horses } = runner();
    const run = seq.play('saddleUp', 3, { bridle: false });
    seq.update(0.3);
    const calls = horses.get(3).setTack.mock.calls;
    expect(calls.length).toBeGreaterThan(1);
    for (const call of calls) expect(call[1]).toEqual({ bridle: false });
    for (let i = 0; i < 20; i += 1) seq.update(0.1);
    expect(horses.get(3).setTack).toHaveBeenLastCalledWith(1, { bridle: false });
    await expect(run.done).resolves.toEqual({ cancelled: false });
  });

  it('keeps the plain call (with the bridle) without the option', () => {
    const { seq, horses } = runner();
    seq.play('saddleUp', 3);
    expect(horses.get(3).setTack.mock.calls[0]).toHaveLength(1);
  });

  it('fades the halter in over HALTER_FADE_S through the halter port and resolves', async () => {
    const halter = vi.fn();
    const seq = createSequences({ horse: () => ({ setTack: vi.fn() }), halter });
    const run = seq.play('halterOn', 3);
    expect(seq.playing).toBe(true);
    expect(seq.state).toMatchObject({ kind: 'halterOn', box: 3, seconds: HALTER_FADE_S });
    expect(halter.mock.calls[0][0]).toBe(3);
    expect(halter.mock.calls[0][1]).toBeGreaterThan(0);
    let last = 0;
    for (let s = 0; s < HALTER_FADE_S - 0.05; s += 0.05) {
      seq.update(0.05);
      const t = halter.mock.calls.at(-1)[1];
      expect(t).toBeGreaterThanOrEqual(last);
      last = t;
    }
    expect(seq.playing).toBe(true);
    seq.update(0.1);
    expect(seq.playing).toBe(false);
    expect(halter).toHaveBeenLastCalledWith(3, 1);
    await expect(run.done).resolves.toEqual({ cancelled: false });
  });

  it('takes the halter off when halterOn is cancelled or the horse leaves, and finishes it on settle', async () => {
    const halter = vi.fn();
    const seq = createSequences({ horse: () => ({ setTack: vi.fn() }), halter });
    const a = seq.play('halterOn', 3);
    seq.update(0.2);
    a.cancel();
    expect(halter).toHaveBeenLastCalledWith(3, 0);
    await expect(a.done).resolves.toEqual({ cancelled: true });
    const b = seq.play('halterOn', 3);
    seq.settle();
    expect(halter).toHaveBeenLastCalledWith(3, 1);
    await expect(b.done).resolves.toEqual({ cancelled: false });
    const c = seq.play('halterOn', 3);
    seq.abortFor(3);
    expect(halter).toHaveBeenLastCalledWith(3, 0);
    await expect(c.done).resolves.toEqual({ cancelled: true });
    expect(seq.playing).toBe(false);
  });
});

describe('rideLead, the lead to the gate (STA-030, rules 38 and 39)', () => {
  const lead = (box = 3, size = 'horse') =>
    rig({ led: true, box, size, start: closeShot(STABLE_LAYOUT, box, size, TEST_RECTS[1]) });

  it('lasts exactly the time of the plan, for every box, horse and pony, and then has arrived', async () => {
    for (const size of ['horse', 'pony']) {
      for (let box = 1; box <= 8; box += 1) {
        const r = lead(box, size);
        const handle = r.seq.play('rideLead', box);
        let took = 0;
        while (!r.seq.state.arrived && took < 40) {
          r.step();
          took += FRAME;
        }
        const plan = rideLeadPlan(box, size);
        expect(Math.abs(took - plan.duration), `${size} box ${box}`).toBeLessThanOrEqual(
          FRAME + 1e-9,
        );
        await expect(handle.done).resolves.toEqual({ cancelled: false, arrived: true });
      }
    }
  });

  it('keeps the halter on from the first frame and the rope in her hand when she steps off', () => {
    const r = lead(3);
    r.seq.play('rideLead', 3);
    expect(r.calls('halter')[0].args).toEqual([3, 1]);
    const plan = rideLeadPlan(3, 'horse');
    for (let t = 0; t < plan.startHoldS + 0.2; t += FRAME) r.step();
    expect(r.calls('rope').map((c) => c.args[0])).toEqual([true]);
    expect(r.calls('halter').map((c) => c.args[1])).toEqual([1]);
  });

  it('stays at the gate: horse, leader, halter and rope are not reset, the camera stays outdoors', () => {
    const r = lead(3);
    r.seq.play('rideLead', 3);
    while (!r.seq.state.arrived) r.step();
    const leads = r.calls('lead').length;
    for (let i = 0; i < 120; i += 1) r.step();
    // after the arrival nothing moves any more
    expect(r.calls('lead')).toHaveLength(leads);
    expect(r.calls('lead').at(-1).args[1]).not.toBeNull();
    expect(r.calls('leader').at(-1).args[0]).not.toBeNull();
    expect(r.calls('halter').at(-1).args).toEqual([3, 1]);
    expect(r.calls('rope').at(-1).args).toEqual([true]);
    expect(r.calls('outdoors').at(-1).args).toEqual([true]);
    expect(r.calls('camera').at(-1).args[0].position.x).toBeLessThan(0);
    expect(r.calls('veil').at(-1).args[0]).toBe(0);
    expect(r.ports.camera.set).not.toHaveBeenLastCalledWith(null);
  });

  it('never blends the camera back to the box in the last second', () => {
    const r = lead(3);
    r.seq.play('rideLead', 3);
    while (!r.seq.state.arrived) r.step();
    expect(
      r.calls('front').filter((c) => c.s > 5 && c.args[1] === true && c.s > r.seq.state.s - 1.5),
    ).toEqual([]);
    const end = r.calls('camera').at(-1).args[0];
    expect(end.position.x).toBeLessThan(-1);
  });

  it('skip arrives at once where the horse is and keeps it there; a second skip changes nothing', async () => {
    const r = lead(3);
    const handle = r.seq.play('rideLead', 3);
    for (let i = 0; i < 90; i += 1) r.step();
    const at = r.calls('lead').at(-1).args[1];
    handle.skip();
    expect(r.seq.state.arrived).toBe(true);
    await expect(handle.done).resolves.toEqual({ cancelled: false, arrived: true });
    for (let i = 0; i < 30; i += 1) r.step();
    expect(r.calls('lead').at(-1).args[1]).toEqual(at);
    expect(r.calls('lead').at(-1).args[1]).not.toBeNull();
    expect(r.calls('veil').at(-1).args[0]).toBe(0);
    handle.skip();
    expect(r.seq.state.arrived).toBe(true);
  });

  it('skip works in the first frame, before the horse has moved', async () => {
    const r = lead(5);
    const handle = r.seq.play('rideLead', 5);
    handle.skip();
    await expect(handle.done).resolves.toEqual({ cancelled: false, arrived: true });
  });

  it('cancel puts the horse in its box and the leader and the rope away, and leaves the halter to the screen', async () => {
    const r = lead(3);
    const handle = r.seq.play('rideLead', 3);
    for (let i = 0; i < 500; i += 1) r.step();
    expect(r.calls('outdoors').at(-1).args).toEqual([true]);
    handle.cancel();
    await expect(handle.done).resolves.toEqual({ cancelled: true, arrived: false });
    expect(r.seq.playing).toBe(false);
    expect(r.calls('lead').at(-1).args).toEqual([3, null]);
    expect(r.calls('leader').at(-1).args).toEqual([null]);
    expect(r.calls('rope').at(-1).args).toEqual([false]);
    expect(r.calls('outdoors').at(-1).args).toEqual([false]);
    expect(r.calls('halter').every((c) => c.args[1] === 1)).toBe(true);
  });

  it('cancel after the arrival puts everything back as well; settle ends it at once', () => {
    for (const how of ['cancel', 'settle']) {
      const r = lead(3);
      const handle = r.seq.play('rideLead', 3);
      while (!r.seq.state.arrived) r.step();
      if (how === 'cancel') handle.cancel();
      else r.seq.settle();
      expect(r.seq.playing).toBe(false);
      expect(r.calls('lead').at(-1).args).toEqual([3, null]);
      expect(r.calls('leader').at(-1).args).toEqual([null]);
      expect(r.calls('outdoors').at(-1).args).toEqual([false]);
    }
  });

  it('puts the leader outside the aisle only through the entrance: outdoors flips once, to true', () => {
    const r = lead(3);
    r.seq.play('rideLead', 3);
    while (!r.seq.state.arrived) r.step();
    expect(r.calls('outdoors').map((c) => c.args[0])).toEqual([true]);
  });
});

describe('feedWalk, the way to the feeding place (STA-032b, rule 46)', () => {
  const feed = (box = 3, size = 'horse') =>
    rig({ led: true, box, size, start: closeShot(STABLE_LAYOUT, box, size, TEST_RECTS[1]) });
  const arrive = (r) => {
    let took = 0;
    while (r.seq.state?.phase !== 'choice' && took < 40) {
      r.step();
      took += FRAME;
    }
    return took;
  };

  it('walks to the trough in the time of the plan, for every box, horse and pony, and waits there', () => {
    for (const size of ['horse', 'pony']) {
      for (let box = 1; box <= 8; box += 1) {
        const r = feed(box, size);
        const arrived = vi.fn();
        r.seq.play('feedWalk', box).onArrive(arrived);
        const took = arrive(r);
        const plan = feedWalkPlan(box, size);
        expect(Math.abs(took - plan.stand.t0), `${size} box ${box}`).toBeLessThanOrEqual(
          FRAME + 1e-9,
        );
        expect(arrived).toHaveBeenCalledTimes(1);
      }
    }
  });

  it('stops the clock at the trough until a kind is chosen: nothing moves, the camera stays outdoors', () => {
    const r = feed();
    r.seq.play('feedWalk', 3);
    arrive(r);
    const s0 = r.seq.state.s;
    for (let i = 0; i < 300; i += 1) r.step();
    expect(r.seq.state.s).toBe(s0);
    expect(r.seq.state.phase).toBe('choice');
    const poses = r
      .calls('lead')
      .slice(-60)
      .map((c) => JSON.stringify(c.args[1]));
    expect(new Set(poses).size).toBe(1);
    expect(r.calls('portion')).toHaveLength(0);
    expect(r.calls('outdoors').at(-1).args).toEqual([true]);
    expect(r.calls('camera').at(-1).args[0].position.x).toBeLessThan(0);
  });

  it('ignores a choice before the trough, an unknown kind and a second choice', () => {
    const r = feed();
    const handle = r.seq.play('feedWalk', 3);
    expect(handle.choose('oats')).toBe(false);
    arrive(r);
    expect(handle.choose('carrot')).toBe(false);
    expect(handle.choose(undefined)).toBe(false);
    expect(handle.choose('pellets')).toBe(true);
    expect(handle.choose('oats')).toBe(false);
    expect(r.calls('portion').map((c) => c.args[0])).toEqual(['pellets']);
  });

  it('puts the portion in the trough, lets the horse eat for the eating time, then snorts and goes back', async () => {
    const r = feed(2);
    const handle = r.seq.play('feedWalk', 2);
    const eaten = vi.fn();
    handle.onEaten(eaten);
    arrive(r);
    handle.choose('muesli');
    expect(r.seq.state.phase).toBe('eat');
    expect(r.calls('portion').map((c) => c.args[0])).toEqual(['muesli']);
    expect(r.calls('eat').at(-1).args).toEqual([2, true, TUNING.stable.feedWalk.eatS]);
    const start = r.clock.s;
    while (r.seq.state?.phase === 'eat') r.step();
    expect(r.clock.s - start).toBeGreaterThanOrEqual(TUNING.stable.feedWalk.eatS - FRAME);
    expect(r.clock.s - start).toBeLessThanOrEqual(TUNING.stable.feedWalk.eatS + 2 * FRAME);
    expect(eaten).toHaveBeenCalledTimes(1);
    expect(r.calls('portion').at(-1).args).toEqual([null]);
    expect(r.calls('eat').at(-1).args).toEqual([2, false, 0]);
    expect(r.horses.get(2).emote).toHaveBeenCalledWith('snort');
    // then exactly one veil takes it to the door of the box
    const veilsBefore = r.calls('veil').filter((c) => c.args[0] >= 0.99).length;
    r.runOut();
    const veilsAfter = r.calls('veil').filter((c) => c.args[0] >= 0.99).length;
    expect(veilsAfter - veilsBefore).toBeGreaterThanOrEqual(1);
    await expect(handle.done).resolves.toEqual({ cancelled: false });
    expect(r.calls('lead').at(-1).args).toEqual([2, null]);
    // she walks out of the picture after the end, as after the dry walk
    for (let i = 0; i < 240; i += 1) r.step();
    expect(r.calls('leader').at(-1).args).toEqual([null]);
    expect(r.seq.playing).toBe(false);
  });

  it('ends in the box at once when it is cancelled at any moment, with nothing left in the trough', async () => {
    const plan = feedWalkPlan(3, 'horse');
    const total = plan.duration + 2;
    for (let at = 0; at < total; at += 1.1) {
      const r = feed(3);
      const handle = r.seq.play('feedWalk', 3);
      let t = 0;
      let chose = false;
      while (t < at) {
        r.step();
        t += FRAME;
        if (!chose && r.seq.state?.phase === 'choice' && at > plan.stand.t0 + 1) {
          handle.choose('oats');
          chose = true;
        }
        if (!r.seq.playing) break;
      }
      if (r.seq.playing) {
        handle.cancel();
        await expect(handle.done).resolves.toEqual({ cancelled: true });
        expect(r.calls('lead').at(-1).args).toEqual([3, null]);
        expect(r.calls('leader').at(-1).args).toEqual([null]);
        expect(r.calls('rope').at(-1).args).toEqual([false]);
        expect(r.calls('outdoors').at(-1)?.args ?? [false]).toEqual([false]);
        const portions = r.calls('portion');
        if (portions.length > 0) expect(portions.at(-1).args).toEqual([null]);
        const eats = r.calls('eat');
        if (eats.length > 0) expect(eats.at(-1).args[1]).toBe(false);
      }
      expect(r.seq.playing, `at ${at}`).toBe(false);
    }
  });

  it('settle ends it like a cancel, also while it waits at the trough', async () => {
    const r = feed();
    const handle = r.seq.play('feedWalk', 3);
    arrive(r);
    r.seq.settle();
    await expect(handle.done).resolves.toEqual({ cancelled: true });
    expect(r.calls('lead').at(-1).args).toEqual([3, null]);
    expect(r.seq.playing).toBe(false);
  });
});

describe('a piece of gear that still fades in when the next run starts (STA-030)', () => {
  it('is finished at once, complete, so the lead to the gate or the other piece can start', async () => {
    const halter = vi.fn();
    const horses = new Map([[3, { size: 'horse', setTack: vi.fn(), setLook: vi.fn() }]]);
    const seq = createSequences({ horse: (b) => horses.get(b) ?? null, halter });
    const saddle = seq.play('saddleUp', 3, { bridle: false });
    seq.update(0.3);
    const next = seq.play('halterOn', 3);
    expect(horses.get(3).setTack).toHaveBeenLastCalledWith(1, { bridle: false });
    await expect(saddle.done).resolves.toEqual({ cancelled: false });
    expect(seq.state.kind).toBe('halterOn');
    next.cancel();
  });

  it('does not let a tack run end the run of a way when its stale handle is cancelled', () => {
    const r = rig({
      led: true,
      box: 3,
      start: closeShot(STABLE_LAYOUT, 3, 'horse', TEST_RECTS[1]),
    });
    const tack = r.seq.play('saddleUp', 3, { bridle: false });
    const lead = r.seq.play('rideLead', 3);
    expect(r.seq.state.kind).toBe('rideLead');
    tack.cancel();
    expect(r.seq.state?.kind).toBe('rideLead');
    lead.cancel();
  });
});
