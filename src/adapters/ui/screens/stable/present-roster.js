// What the stable shows of a horse while the selection that cares for a need is greyed out
// (docs/specs/pferdestall/architecture.md, "Release 2 – reduziertes Verhalten", row R38; coordinator
// decision 2026-12-07). Display only: the save keeps every need. A need whose selection reports
// `available: false` is shown as fulfilled (no need symbol, the cared-for look in the 3D view), so
// the child never sees a need she cannot care for yet. Once STA-018, STA-019 and STA-020 set
// `available: true`, each selection lifts its part of this rule by itself.
//
//   presentHorse(view, available)  the HorseView as the stable shows it (`null` stays `null`)
//   presentBoxes(boxes, available) the same for every entry of StableView.boxes
//
// `available` is { feed, groom, box, afterRide } (a missing entry counts as greyed out). Neither
// function changes its input; without anything to hide the view itself comes back.
import { canBedDown } from '../../../../domain/stable/care.js';
import {
  openSpots,
  spotDirt,
  suggestedTool,
  toolDone,
} from '../../../../domain/stable/grooming.js';

/** The selection of the close view that fulfils each need. */
export const NEED_SELECTION = Object.freeze({
  hunger: 'feed',
  thirst: 'feed',
  grooming: 'groom',
  sweaty: 'afterRide',
});

/** The stored state of the box is cared for with the selection "Box". */
const BOX_SELECTION = 'box';
const CLEAN_BOX = 'clean';

const mapKeys = (object, fn) =>
  Object.fromEntries(Object.keys(object ?? {}).map((key) => [key, fn(key)]));

/** The HorseView as the stable shows it; see the header. */
export function presentHorse(view, available = {}) {
  if (!view) return view;
  const on = (name) => available?.[name] === true;
  const open = view.open ?? [];
  const shownOpen = open.filter((need) => on(NEED_SELECTION[need]));
  const hideDirt = !on(NEED_SELECTION.grooming) && view.grooming !== null;
  const hideBox = !on(BOX_SELECTION) && view.boxState !== CLEAN_BOX;
  if (shownOpen.length === open.length && !hideDirt && !hideBox) return view;

  const shown = { ...view, open: shownOpen };
  if (hideDirt) {
    // a clean coat is `grooming: null` in the domain: the same read functions give its look
    shown.grooming = null;
    shown.toolsDone = mapKeys(view.toolsDone, (tool) => toolDone(null, tool));
    shown.openSpots = mapKeys(view.openSpots, (tool) => openSpots(null, tool));
    shown.suggestedTool = suggestedTool(null);
    shown.spotDirt = mapKeys(view.spotDirt, (spot) => spotDirt(null, spot));
  }
  if (hideBox) {
    shown.boxState = CLEAN_BOX;
    shown.canBedDown = canBedDown({ boxState: CLEAN_BOX });
  }
  return shown;
}

/** Every entry of `StableView.boxes` with its horse as the stable shows it. */
export function presentBoxes(boxes, available = {}) {
  return (boxes ?? []).map((entry) => {
    const horse = presentHorse(entry.horse, available);
    return horse === entry.horse ? entry : { ...entry, horse };
  });
}

/** The boxes whose horse is on the pasture (R43), ascending. */
export function outsideBoxes(boxes) {
  return (boxes ?? []).filter((entry) => entry.horse?.place === 'pasture').map((e) => e.box);
}

/** The boxes whose horse stands in its box (R43), ascending. */
export function insideBoxes(boxes) {
  return (boxes ?? [])
    .filter((entry) => entry.horse && entry.horse.place !== 'pasture')
    .map((e) => e.box);
}

/** What the 3D scene needs of the horses on the pasture: [{ box, appearance, blanket }] (R42, R43). */
export function pastureEntries(boxes) {
  return (boxes ?? [])
    .filter((entry) => entry.horse?.place === 'pasture')
    .map(({ box, horse }) => ({
      box,
      appearance: { size: horse.size, coat: horse.coat, marking: horse.marking },
      blanket: horse.blanket,
    }));
}
