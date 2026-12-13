// The passes through the paddock door (STA-033b, rules 42 and 43; docs/specs/pferdestall/STA-033b-koppel-orte.md):
// a horse that goes out to the pasture by its own door, and one that is brought in. A pass is not a
// run of the sequences: it has no leader, no halter and no camera, and several passes may run at once
// (a horse goes out by itself while the child fetches another one in).
//
//   createPaddockPasses({ horses, pasture, door, onJump }) → passes
//     horses  the horses of the boxes: lead(box, walk, { pass }), drop(box), lookOf(box), admit(box, look, { blanket }), horse(box)
//     pasture the horses of the pasture: putAt(entry, pose, walkTo), take(box), look(box), call(box, point),
//             called(box), jump(box, point), seen() (true when the pasture horses are drawn: the call is walked)
//     door    door(box, open) opens or closes the paddock door of a box (animated by the scene)
//     onJump  called before a horse that was called too far is put at its door (the scene lays a veil over it)
//   passes.start('out' | 'in', box) → { done: Promise<{ done: boolean }> }
//             out: the horse of the box turns to the door and walks out; at the end of the walk (`handover`) it
//             is a horse of the pasture. in: the horse of the pasture is called to the door of its box (at most
//             TUNING.stable.pasture.bringIn.walkS seconds, then it is put there), the door opens, it walks in and
//             stands at its place. `done` is `{ done: false }` when there is no horse for the pass.
//   passes.update(dt)       advances all passes and the doors that are about to close
//   passes.settleAll()      brings every pass to its end at once (context loss, a view that has no time)
//   passes.boxes()          the boxes with a pass that runs
//   passes.comingIn()       the boxes with a pass that fetches a horse in (the horse is not in its box yet)
//
// The door of an exit stays open for DOOR_LINGER_S after the horse is out (the leaf swings out, the
// horse is a few steps away by then) and closes when the next pass of the box has not started.
import { TUNING } from '../../../domain/sim/tuning.js';
import { bodyCentre, bringInPlan, bringInStart, sampleWalk, turnOutPlan } from './walk-path.js';

/** Seconds that the door stays open after a horse went out (the horse walks away from it). */
export const DOOR_LINGER_S = 1.6;
/** Seconds from the start of the veil of a jump to the moment that the horse is put at its door (the veil is closed). */
export const JUMP_COVER_S = 0.3;
/** How far the horse that went out is sent on (m): out of the way of the door leaf. */
const WALK_ON_M = 3.5;

export function createPaddockPasses({ horses, pasture, door, onJump = () => {} }) {
  const passes = new Map(); // box → pass
  const closing = new Map(); // box → seconds until the door closes

  const callPoint = (box, size) => {
    const start = bringInStart(box, size);
    const centre = bodyCentre({ x: start.x, z: start.z, h: start.h }, size);
    return { x: centre.x, z: centre.z, heading: 0 };
  };

  function finish(pass, done) {
    passes.delete(pass.box);
    pass.resolve({ done });
  }

  /** The horse is out of its box: a horse of the pasture that walks on; the door closes a little later. */
  function handOver(pass) {
    const sample = sampleWalk(pass.plan, pass.plan.handover.from);
    const look = horses.lookOf(pass.box);
    horses.lead(pass.box, null);
    horses.drop(pass.box);
    if (look) {
      const centre = bodyCentre(sample, pass.plan.size);
      const walkTo = { x: centre.x, z: centre.z - WALK_ON_M };
      pasture.putAt(
        { box: pass.box, appearance: look.appearance, blanket: look.blanket },
        sample,
        walkTo,
      );
    }
    closing.set(pass.box, DOOR_LINGER_S);
    finish(pass, Boolean(look));
  }

  /** The horse of the pasture is at its door: it becomes the horse of the box and the way in starts. */
  function enter(pass) {
    const look = pasture.take(pass.box);
    if (!look) {
      finish(pass, false);
      return;
    }
    pass.plan = bringInPlan(pass.box, look.appearance.size);
    pass.phase = 'walk';
    pass.t = 0;
    closing.delete(pass.box);
    door(pass.box, true);
    horses.admit(pass.box, look.appearance, { blanket: look.blanket });
    horses.lead(pass.box, sampleWalk(pass.plan, 0), { pass: true });
  }

  function arrive(pass) {
    horses.lead(pass.box, null);
    door(pass.box, false);
    finish(pass, true);
  }

  function stepOut(pass, dt) {
    pass.t += dt;
    if (!pass.opened) {
      pass.opened = true;
      closing.delete(pass.box);
      door(pass.box, true);
    }
    if (pass.t >= pass.plan.handover.from) {
      handOver(pass);
      return;
    }
    horses.lead(pass.box, sampleWalk(pass.plan, pass.t), { pass: true });
  }

  function stepIn(pass, dt) {
    if (pass.phase === 'call') {
      pass.t += dt;
      if (!pass.asked) {
        pass.asked = true;
        if (pasture.seen()) pasture.call(pass.box, pass.point);
        else pasture.jump(pass.box, pass.point);
      }
      if (pasture.called(pass.box)) enter(pass);
      else if (pass.t >= TUNING.stable.pasture.bringIn.walkS) {
        onJump(pass.box);
        pass.phase = 'veil';
        pass.veilT = 0;
      }
      return;
    }
    if (pass.phase === 'veil') {
      // the veil covers the picture (the scene lays it); under it the horse is put at its door
      pass.veilT += dt;
      if (pass.veilT >= JUMP_COVER_S) {
        pasture.jump(pass.box, pass.point);
        enter(pass);
      }
      return;
    }
    pass.t += dt;
    if (pass.t >= pass.plan.duration) {
      arrive(pass);
      return;
    }
    horses.lead(pass.box, sampleWalk(pass.plan, pass.t), { pass: true });
  }

  function settle(pass) {
    if (pass.kind === 'out') {
      if (!pass.opened) door(pass.box, true);
      handOver(pass);
      return;
    }
    if (pass.phase === 'call' || pass.phase === 'veil') {
      pasture.jump(pass.box, pass.point);
      enter(pass);
      if (!passes.has(pass.box)) return;
    }
    arrive(pass);
  }

  const api = {
    start(kind, box) {
      const old = passes.get(box);
      if (old) settle(old);
      let resolve;
      const done = new Promise((r) => {
        resolve = r;
      });
      const handle = { done };
      if (kind === 'out') {
        const look = horses.lookOf(box);
        if (!look) {
          resolve({ done: false });
          return handle;
        }
        passes.set(box, {
          kind,
          box,
          resolve,
          t: 0,
          opened: false,
          plan: turnOutPlan(box, look.appearance.size),
        });
        return handle;
      }
      const look = pasture.look(box);
      if (!look) {
        resolve({ done: false });
        return handle;
      }
      const size = look.appearance.size;
      passes.set(box, { kind, box, resolve, t: 0, phase: 'call', point: callPoint(box, size) });
      return handle;
    },
    update(dt) {
      for (const pass of [...passes.values()]) {
        if (passes.get(pass.box) !== pass) continue;
        if (pass.kind === 'out') stepOut(pass, dt);
        else stepIn(pass, dt);
      }
      for (const [box, left] of [...closing]) {
        if (passes.has(box)) continue;
        if (left - dt <= 0) {
          closing.delete(box);
          door(box, false);
        } else closing.set(box, left - dt);
      }
    },
    settleAll() {
      for (const pass of [...passes.values()]) if (passes.get(pass.box) === pass) settle(pass);
      for (const box of [...closing.keys()]) {
        closing.delete(box);
        door(box, false);
      }
    },
    boxes: () => new Set(passes.keys()),
    comingIn: () => new Set([...passes.values()].filter((p) => p.kind === 'in').map((p) => p.box)),
  };
  return api;
}
