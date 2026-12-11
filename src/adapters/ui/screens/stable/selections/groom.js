// Selection "grooming" of the close view (STA-019; docs/specs/pferdestall/STA-019-putzen.md): six
// tool buttons (curry comb ... hoof pick) in the place of the strip. A stroke or a tap with the
// chosen tool on one of its spots goes through the care path (`care.run`); dirt, dust, sounds, the
// blanket, the satisfied reaction and the cared-for counter come from there. This file decides no
// rule: what is done or suggested comes from the read model of the horse, the rest from the answer
// of the care. Its own matter is the raised hoof of the hoof pick.
//
// The interface is fixed (STA-016a): `createSelection(deps) → { available, open(slot), close(),
// notify(msg), dispose() }`; `notify` gets { type: 'lost' | 'restored' | 'reconciled' | 'cancelRun' }.
import { TUNING } from '../../../../../domain/sim/tuning.js';
import { TOOL_SPOTS, TOOLS } from '../../../../../domain/stable/grooming.js';
import { orbitHint, spotYaw } from '../orbit.js';

const HOOF_TOOL = 'hoofPick';
const HOOVES = TOOL_SPOTS[HOOF_TOOL];
const GESTURES = ['tap', 'stroke', 'drop', 'cancel'];

/**
 * The state of each tool button in the order of `TOOLS`: `suggested` (the tool the read model
 * suggests), `chosen` (it is held) and `done` (all its spots are done). `view` is the read model of
 * the horse (`toolsDone`, `suggestedTool`) or null.
 * @returns {{ tool: string, suggested: boolean, chosen: boolean, done: boolean }[]}
 */
export function toolStates(view, held) {
  return TOOLS.map((tool) => ({
    tool,
    suggested: view?.suggestedTool === tool,
    chosen: held === tool,
    done: view?.toolsDone?.[tool] === true,
  }));
}

/**
 * How many strokes the symbol performs on a tap: the strokes the spot still needs, at least 1 (a
 * done spot or a clean horse gets one stroke for the answer "already clean").
 */
export function tapStrokes(grooming, tool, spot) {
  if (grooming === null || grooming === undefined) return 1;
  const value = grooming[tool]?.[spot];
  const have = Number.isFinite(value) && value > 0 ? value : 0;
  return Math.max(1, TUNING.stable.strokesPerSpot - have);
}

/** The calls of the point getter between two searches of the hoof point (about every 4th frame). */
const SPOT_POINT_REFRESH = 4;

/**
 * The screen point the symbol of the game works at on a tap. A hoof moves up when the hoof pick hits
 * it, so for the hooves the point follows the spot (`scene.spotPoints`) and falls back to the world
 * point of the tap; every other spot keeps the world point of the tap.
 * @returns {() => { x: number, y: number, visible?: boolean }}
 */
export function ghostPointOf(scene, box, spot, point) {
  const follows = HOOVES.includes(spot) && typeof scene.spotPoints === 'function';
  let cached = null; // the world point of the hoof; searched again only every few calls
  let age = 0;
  return () => {
    if (follows && (cached === null || age >= SPOT_POINT_REFRESH)) {
      cached = scene.spotPoints(box)?.[spot] || null;
      age = 0;
    }
    age += 1;
    return scene.project((follows && cached) || point);
  };
}

/**
 * The raised hoof after an event: a hit of the hoof pick on a hoof lifts it; another tool and
 * closing the selection put it down; everything else keeps it.
 * @param {string|null} raised the hoof that is raised now
 * @param {{ type: string, tool?: string, spot?: string, held?: string }|null} event
 */
export function hoofAfter(raised, event) {
  switch (event?.type) {
    case 'hit':
      return event.tool === HOOF_TOOL && HOOVES.includes(event.spot) ? event.spot : raised;
    case 'tool':
      return event.held === HOOF_TOOL ? raised : null;
    case 'close':
      return null;
    default:
      return raised;
  }
}

/** @param {object} deps see the header */
export function createSelection(deps) {
  let opened = false;
  let buttons = new Map(); // tool -> button element
  let offs = [];
  let lastHeld = null;
  let raised = null; // the hoof this file raised
  let raisedBox = null; // the box of that horse
  let sticky = null; // the hoof a running wipe of the hoof pick cleans; it lifts when the wipe ends

  const heldTool = () => {
    const { held } = deps.flow.state();
    return TOOLS.includes(held) ? held : null;
  };

  /** Tells the scene the raised hoof, only when the value changes (and only the field `hoof`). */
  function setHoof(next) {
    if (next === raised) return;
    const box = next === null ? raisedBox : deps.box();
    raised = next;
    raisedBox = next === null ? null : box;
    deps.scene.horse(box)?.setCare({ hoof: next });
  }

  /** A change of the held tool ends a stroke of the game and puts the hoof down. */
  function sync() {
    const { held } = deps.flow.state();
    if (held === lastHeld) return;
    lastHeld = held;
    deps.ghost.cancel();
    sticky = null;
    setHoof(hoofAfter(raised, { type: 'tool', held }));
  }

  function refresh() {
    if (!opened) return;
    sync();
    const states = toolStates(deps.horse(), deps.flow.state().held);
    for (const { tool, suggested, chosen, done } of states) {
      const el = buttons.get(tool);
      el.setAttribute('aria-pressed', String(chosen));
      el.dataset.suggested = String(suggested);
      el.dataset.done = String(done);
    }
  }

  function chooseTool(tool) {
    deps.ghost.cancel();
    deps.flow.send({ type: 'pick', item: tool });
    refresh();
  }

  /** The target of a gesture when it is a spot with a point, else null. */
  const spotOf = (event) => {
    const target = event?.target;
    return target?.kind === 'spot' && typeof target.spot === 'string' && target.point
      ? target
      : null;
  };

  /**
   * After "this spot is already clean" (STA-031): shows where the work goes on. The open spot that a
   * tap meets from here (the nearest to the one just worked on), else the button that turns the
   * view toward an open spot of the tool; nothing when the tool has none. The decision is
   * `orbitHint`; this only gathers what it needs from the scene and the read model.
   */
  function hintAfter(tool, worked, point) {
    const { scene, hint } = deps;
    const open = deps.horse()?.openSpots?.[tool];
    if (!hint) return;
    const left = Array.isArray(open) ? open.filter((spot) => spot !== worked) : [];
    if (left.length === 0 || typeof scene.orbitSpots !== 'function') {
      hint.clear();
      return;
    }
    const box = deps.box();
    const { centre, spots } = scene.orbitSpots(box);
    const points = scene.spotPoints(box) ?? {};
    const from = scene.project(point);
    const entries = left
      .filter((spot) => spots[spot])
      .map((spot) => {
        const seen = points[spot] ?? null;
        const at = seen && scene.project(seen);
        return {
          spot,
          yaw: spotYaw(spots[spot], centre),
          inView: seen !== null,
          dist: at ? Math.hypot(at.x - from.x, at.y - from.y) : Infinity,
        };
      });
    const result = orbitHint(scene.orbitYaw(), entries);
    if (result === null) hint.clear();
    else if (result.spot) hint.show({ spot: result.spot, point: points[result.spot] });
    else hint.show(result);
  }

  function onGesture(type, event) {
    const tool = heldTool();
    if (type === 'drop' || type === 'cancel') {
      // the hoof lifts when the wipe ends: lifting it under the finger would make the rest of the
      // drag miss it (the stroke gesture counts a stroke only while the target stays the same)
      if (type === 'drop' && sticky !== null) {
        setHoof(hoofAfter(raised, { type: 'hit', tool: HOOF_TOOL, spot: sticky }));
      }
      sticky = null;
      refresh();
      return;
    }
    const target = tool && (type === 'stroke' || type === 'tap') ? spotOf(event) : null;
    if (target) {
      const { point, spot } = target;
      if (type === 'stroke') {
        const outcome = deps.care.run({ type: 'groomStroke', tool, spot }, deps.box(), point);
        reacted(outcome, tool, spot, point);
        if (tool === HOOF_TOOL && HOOVES.includes(spot)) sticky = spot;
        else setHoof(hoofAfter(raised, { type: 'hit', tool, spot }));
      } else {
        sticky = null;
        // read before the care changes the read model
        const strokes = tapStrokes(deps.horse()?.grooming, tool, spot);
        deps.ghost.stroke(ghostPointOf(deps.scene, deps.box(), spot, point), { strokes });
        const outcome = deps.care.run({ type: 'groomSpot', tool, spot }, deps.box(), point);
        reacted(outcome, tool, spot, point);
        setHoof(hoofAfter(raised, { type: 'hit', tool, spot }));
      }
    }
    refresh();
  }

  /** A new reaction replaces a hint that still shows: only `spotClean` brings a new one. */
  function reacted(outcome, tool, spot, point) {
    if (outcome?.reaction === 'spotClean') hintAfter(tool, spot, point);
    else if (outcome?.reaction) deps.hint?.clear();
  }

  return {
    available: true,
    open(slot) {
      opened = true;
      lastHeld = deps.flow.state().held;
      for (const tool of TOOLS) {
        const entry = slot.add({
          id: tool,
          icon: tool,
          labelKey: `stable.item.${tool}`,
          variant: 'plain',
          onTap: () => chooseTool(tool),
        });
        buttons.set(tool, entry.el);
        offs.push(deps.pointer.registerDragStart(entry.el, tool));
      }
      offs.push(
        deps.pointer.on('down', (message) => {
          // the screen has sent the pick of a drag that began on a button already
          if (TOOLS.includes(message?.button)) deps.ghost.cancel();
          sticky = null; // a new press starts a new wipe
          refresh();
        }),
      );
      for (const type of GESTURES) offs.push(deps.gesture.on(type, (e) => onGesture(type, e)));
      refresh();
    },
    close() {
      if (!opened) return;
      deps.ghost.cancel();
      deps.hint?.clear();
      sticky = null;
      setHoof(hoofAfter(raised, { type: 'close' }));
      for (const off of offs) off?.();
      offs = [];
      buttons = new Map();
      opened = false;
    },
    notify(msg) {
      if (msg?.type === 'lost' || msg?.type === 'cancelRun') sticky = null;
      if (msg?.type === 'reconciled') refresh();
    },
    dispose() {
      this.close();
    },
  };
}
