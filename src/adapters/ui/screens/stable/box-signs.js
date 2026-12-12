// Signs at the boxes of the aisle (STA-016a): the name of the horse on the name board, or - at a
// free box - the symbol and the short text of its move-in condition at the door, so that the board
// stays empty (STA-025b). `signContents` and `boardCorners` are pure; `createBoxSigns` puts the
// DOM elements over the picture (pointer-events: none, so a tap hits the box behind, rule 4).
// STA-033b: the box of a horse that is on the pasture keeps its name board and gets a second sign at its
// door: the symbol and "on the pasture" (`away`).
import { BOX_COUNT } from '../../../../domain/stable/boxes.js';
import { BOARD_WINDOW } from '../../../view3d/stable/decor-plan.js';
import { boxLayout } from '../../../view3d/stable/layout.js';
import { displayName } from '../../../../application/horse-service.js';
import { createIcon } from './stable-icons.js';

const CONDITION_KEY = { course: 'free.course', badges: 'free.badges', cared: 'free.cared' };

/**
 * What every box shows: `{ box, kind: 'name'|'free', text, icon, anchor }`; `anchor` names the
 * scene anchor the sign sits at ('sign' on the board, 'door' for a free box). `boxes` is
 * `stableView(store).boxes`; `t` translates.
 */
export function signContents(boxes, t) {
  return boxes.map(({ box, condition, horse }) => {
    if (horse) {
      return {
        box,
        kind: 'name',
        text: displayName(horse, t(horse.nameKey)),
        icon: null,
        anchor: 'sign',
        away: horse.place === 'pasture',
      };
    }
    const key = condition ? CONDITION_KEY[condition.kind] : null;
    return {
      box,
      kind: 'free',
      text: key ? t(`stable.${key}`, { n: condition.value }) : '',
      icon: key ? `free-${condition.kind}` : null,
      anchor: 'door',
      away: false,
    };
  });
}

/** The sign of a free box sits a little above its anchor: it clears the latch and halter of the box next to it. */
export const FREE_SIGN_LIFT = 12;

/** The vertical shift in px of a sign from its anchor (negative = up). */
export const signLift = (kind) => (kind === 'free' ? -FREE_SIGN_LIFT : 0);

/** The four corners of the name board of a box in the world (the front plate at z = zMax). */
export function boardCorners(box) {
  const { x0 } = boxLayout(box);
  const { dx0, dx1, y0, y1, zMax } = BOARD_WINDOW;
  return [
    { x: x0 + dx0, y: y0, z: zMax },
    { x: x0 + dx1, y: y0, z: zMax },
    { x: x0 + dx1, y: y1, z: zMax },
    { x: x0 + dx0, y: y1, z: zMax },
  ];
}

/**
 * The sign elements inside `container`. `update(boxes)` writes the content (and reads the anchors
 * of the scene once: they do not move), `place({ shown })` projects them for the current camera
 * (call it every frame); signs only show in the aisle (`shown`) and while their anchor is in view.
 */
export function createBoxSigns({ container, h, scene, t }) {
  const els = Array.from({ length: BOX_COUNT }, (_, i) =>
    h('div', { class: 'box-sign', dataset: { boxSign: String(i + 1) }, hidden: true }),
  );
  // the second sign of a box whose horse is on the pasture (STA-033b), at the door of the box
  const awayEls = Array.from({ length: BOX_COUNT }, (_, i) =>
    h('div', { class: 'box-sign is-away', dataset: { boxAway: String(i + 1) }, hidden: true }),
  );
  container.append(...els, ...awayEls);
  let contents = [];
  let anchors = [];
  let awayAnchors = [];

  return {
    update(boxes) {
      contents = signContents(boxes, t);
      anchors = contents.map((c) => scene.anchors(c.box)[c.anchor]);
      awayAnchors = contents.map((c) => (c.away ? scene.anchors(c.box).door : null));
      awayEls.forEach((el, i) => {
        el.replaceChildren(
          createIcon('away'),
          h('span', { class: 'box-sign-text' }, t('stable.away')),
        );
      });
      contents.forEach((c, i) => {
        const el = els[i];
        el.dataset.kind = c.kind;
        el.classList.toggle('is-free', c.kind === 'free');
        el.replaceChildren(
          ...(c.icon ? [createIcon(c.icon)] : []),
          h('span', { class: 'box-sign-text' }, c.text),
        );
      });
    },
    place({ shown }) {
      awayEls.forEach((el, i) => {
        const anchor = awayAnchors[i];
        const p = shown && anchor ? scene.project(anchor) : null;
        el.hidden = !p?.visible;
        if (!p?.visible) return;
        el.style.left = `${Math.round(p.x)}px`;
        el.style.top = `${Math.round(p.y)}px`;
        el.style.transform = `translate(-50%, calc(-50% + ${signLift('free')}px))`;
      });
      els.forEach((el, i) => {
        const anchor = anchors[i];
        const p = shown && anchor ? scene.project(anchor) : null;
        el.hidden = !p?.visible;
        if (!p?.visible) return;
        el.style.left = `${Math.round(p.x)}px`;
        el.style.top = `${Math.round(p.y)}px`;
        const lift = signLift(contents[i]?.kind);
        el.style.transform =
          lift === 0 ? 'translate(-50%, -50%)' : `translate(-50%, calc(-50% + ${lift}px))`;
      });
    },
    dispose() {
      for (const el of [...els, ...awayEls]) el.remove();
    },
  };
}
