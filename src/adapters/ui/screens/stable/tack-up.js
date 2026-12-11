// Getting ready for a ride and leading the saddled horse to the gate of the arena (STA-030; rules 28 and
// 39; docs/specs/pferdestall/STA-028-fuehren-und-fertigmachen.md). One file for the two views of the
// flow: `tackUp` (the buttons halter and saddle, put on by dragging them to the horse or by tapping
// the button and then the horse) and `leadOut` (the button "Next"; the wait of a moment, then the lead
// of the scene). It holds no rule: the state comes from application/stable-flow.js, it only shows it,
// plays the sequences of the scene and measures the two times of the lead (the wait `leadStartDelayS`
// and the lock `leadSkipLockS` of a tap into the picture; time only passes through `update(dt)`).
//
// Interface (like ride-choice.js, plus): open(slot), close(), notify(msg), effect(effect), sync(),
// update(dt), pictureDown(), leave(to), dispose(). `effect` hears `tack`, `untack` and `cancelRun`
// of the flow. `notify` gets { type: 'lost' | 'restored' | 'reconciled' | 'cancelRun' }, also while closed.
import { TACK_ITEMS } from '../../../../application/stable-flow.js';
import { TUNING } from '../../../../domain/sim/tuning.js';

const GROUP_LABEL_KEY = 'stable.tackUp.hint';
const SKIP_ID = 'skip';
/** The sound of the friendly reaction when a piece is on (a sound that exists already). */
const REACTION_SFX = 'snort';

/**
 * The piece that a gesture puts on, or null: only a tap or a drop at the horse (any place of it
 * counts, rule 39) with a piece chosen that is not on yet; the hand does nothing.
 * @param {{ view: string, held: string, tack: object|null }} state
 * @param {'tap'|'stroke'|'drop'|'cancel'} type
 * @param {{ kind: string }|null|undefined} target
 */
export function tackAction(state, type, target) {
  if (state?.view !== 'tackUp') return null;
  if (type !== 'tap' && type !== 'drop') return null;
  if (target?.kind !== 'horse') return null;
  return TACK_ITEMS.includes(state.held) && state.tack?.[state.held] === false ? state.held : null;
}

/** The piece that is suggested next: the first that is not on (the real order, halter first). */
export const suggestedItem = (tack) => TACK_ITEMS.find((item) => tack?.[item] === false) ?? null;

/** @param {object} deps box, flow, scene, gesture, pointer, leaveStable, app, sfx, t */
export function createTackUp(deps) {
  let slot = null;
  let entries = []; // { item, el } of the pieces (tackUp) or the one skip button (leadOut)
  let offs = [];
  let dragOffs = new Map(); // item → off of its drag start
  let lost = false;
  let left = false; // the stable is being left: the scene is not touched any more
  let waitS = 0; // seconds in the wait before the lead
  let leadS = 0; // seconds since the start of the lead
  let lead = null; // the handle of the lead
  const tackRuns = new Map(); // item → handle of its fade-in

  const state = () => deps.flow.state();
  const horse = () => deps.scene.horse(deps.box());

  function mark() {
    const s = state();
    const next = suggestedItem(s.tack);
    for (const { item, el } of entries) {
      if (item === SKIP_ID) continue;
      const done = s.tack?.[item] === true;
      el.setAttribute('aria-pressed', String(s.held === item && !done));
      el.setAttribute('aria-disabled', String(done));
      el.dataset.done = String(done);
      el.dataset.suggested = String(!done && item === next && s.view === 'tackUp');
      if (done && dragOffs.has(item)) {
        dragOffs.get(item)?.();
        dragOffs.delete(item);
      }
    }
  }

  function onGesture(type, event) {
    if (lost) return;
    const item = tackAction(state(), type, event?.target);
    if (item) deps.flow.send({ type: 'place', item });
  }

  function clearView() {
    for (const off of offs) off?.();
    for (const off of dragOffs.values()) off?.();
    offs = [];
    dragOffs = new Map();
    entries = [];
  }

  function openTackUp() {
    slot.el.setAttribute('role', 'group');
    slot.el.setAttribute('aria-label', deps.t(GROUP_LABEL_KEY));
    for (const item of TACK_ITEMS) {
      const entry = slot.add({
        id: item,
        icon: item,
        labelKey: `stable.item.${item}`,
        variant: 'tack',
        onTap: () => {
          if (!lost) deps.flow.send({ type: 'pick', item });
          mark();
        },
      });
      entries.push({ item, el: entry.el });
      dragOffs.set(item, deps.pointer.registerDragStart(entry.el, item));
    }
    for (const type of ['tap', 'stroke', 'drop', 'cancel']) {
      offs.push(deps.gesture.on(type, (event) => onGesture(type, event)));
    }
    offs.push(deps.pointer.on('down', mark));
  }

  function openLeadOut() {
    const entry = slot.add({
      id: SKIP_ID,
      icon: 'next',
      labelKey: 'stable.lead.skip',
      variant: 'tack',
      onTap: () => {
        if (!lost) deps.flow.send({ type: 'skip' });
      },
    });
    entries.push({ item: SKIP_ID, el: entry.el });
  }

  function reapply() {
    const s = state();
    const stable = horse();
    if (!stable || !s.tack) return;
    if (s.tack.halter) stable.setHalter?.(1);
    if (s.tack.saddle) stable.setTack(1, { bridle: false });
  }

  function startTack(item) {
    const box = deps.box();
    try {
      const handle =
        item === 'halter'
          ? deps.scene.play('halterOn', box)
          : deps.scene.play('saddleUp', box, { bridle: false });
      tackRuns.set(item, handle);
    } catch (error) {
      console.error('Putting on could not start', error);
      reapply();
    }
    horse()?.emote?.('snort');
    deps.sfx?.(REACTION_SFX);
  }

  function startLead() {
    leadS = 0;
    deps.flow.send({ type: 'leadStart' });
    const box = deps.box();
    try {
      const handle = deps.scene.play('rideLead', box);
      lead = handle;
      handle.done.then((result) => {
        if (lead === handle && result?.arrived) deps.flow.send({ type: 'runEnd' });
      });
    } catch (error) {
      // no lead without the scene: go on to the arena as with "Next"
      console.error('The lead could not start', error);
      deps.flow.send({ type: 'skip' });
    }
  }

  function untack() {
    for (const handle of tackRuns.values()) handle.cancel();
    tackRuns.clear();
    const stable = horse();
    stable?.setTack(0);
    stable?.setHalter?.(0);
    waitS = 0;
    leadS = 0;
  }

  return {
    open(place) {
      this.close();
      slot = place;
      if (state().view === 'leadOut') openLeadOut();
      else openTackUp();
      mark();
    },
    close() {
      if (slot === null) return;
      clearView();
      slot.clear();
      slot.el.removeAttribute('role');
      slot.el.removeAttribute('aria-label');
      slot = null;
    },
    /** Brings the marks of the buttons up to date (after every state of the flow). */
    sync: mark,
    notify(msg) {
      if (left) return; // the gate veil waits for the arena: nothing is put back on (rule 28)
      if (msg?.type === 'lost') lost = true;
      else if (msg?.type === 'restored') {
        lost = false;
        reapply();
        // rule 10: a lead that runs when the picture is lost counts as ended, as with "Next"
        if (state().view === 'leadOut') deps.flow.send({ type: 'skip' });
      }
    },
    effect(effect) {
      if (effect.type === 'tack') startTack(effect.item);
      else if (effect.type === 'cancelRun') {
        lead?.cancel();
        lead = null;
      } else if (effect.type === 'untack') untack();
    },
    /** Time of the screen (seconds): the wait before the lead starts, and the age of the lead. */
    update(dt) {
      const s = state();
      if (s?.view !== 'leadOut') {
        waitS = 0;
        return;
      }
      if (lost) return;
      if (s.run === null) {
        waitS += dt;
        if (waitS >= TUNING.stable.leadStartDelayS) startLead();
      } else leadS += dt;
    },
    /**
     * A press into the picture (rule 39): it skips the lead only when it comes at least
     * `leadSkipLockS` after the start of the lead, so tapping on while putting on does not end it.
     */
    pictureDown() {
      const s = state();
      if (lost || s?.view !== 'leadOut' || s.run === null) return;
      if (leadS >= TUNING.stable.leadSkipLockS) deps.flow.send({ type: 'skip' });
    },
    /** The effect `leave` of the flow: the lead ends where it is and the stable is left for the arena. */
    leave(to) {
      lead?.skip?.();
      left = true;
      deps.app.services?.rideOrigin?.leftStable();
      deps.leaveStable(to);
      // the veil is up now: behind it the stable scene gets its horse back, without gear, for the way
      // back to the stable ("Back" of the course selection, rule 28)
      lead?.cancel();
      lead = null;
      untack();
    },
    dispose() {
      this.close();
      if (!left) lead?.cancel();
      untack(); // idempotent: whichever way the stable is left, nothing stays on the horse
      lead = null;
      tackRuns.clear();
    },
  };
}
