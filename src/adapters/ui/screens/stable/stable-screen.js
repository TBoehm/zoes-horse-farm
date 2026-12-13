// The stable screen (STA-016a; docs/specs/pferdestall/STA-016a-stall-bildschirm.md): opens the 3D
// stable behind a veil, shows the aisle and the close view, pets per button, edits "Look/Name" and
// gives the riding ground back on every way out. It holds no rule: the transitions come from
// application/stable-flow.js, the care from the stable service, the free files of later tickets
// (selections, ride choice, getting ready, move-in, tips) are plugged in with a fixed interface.
//
// STA-016b: the hand and the chosen item follow the pointer in the close view, a tap or a drag at
// the neck and shoulder pets, the frame of the selections (`selections.js`) opens the selection of
// the state, and the care path (`care-runner.js`) is complete.
//
// Events for the flow are queued and handled one after the other: `reduceStable` → state →
// picture → effects in order, so that a file that ends its step at once (`done()` inside `run`)
// never sends from inside a running transition.
import { enterStable, reduceStable } from '../../../../application/stable-flow.js';
import { createStableTime, stableTimeRuns } from '../../../../application/stable-time.js';
import { displayName } from '../../../../application/horse-service.js';
import {
  autoMoveHorse,
  bringIn as bringInService,
  careFor,
  horseView,
  moveIn as moveInService,
  renameHorse,
  selectHorse,
  sendOut as sendOutService,
  setHorseAppearance,
  stableView,
} from '../../../../application/stable-service.js';
import { getEngine } from '../../../view3d/engine.js';
import { createRestoreWatchdog } from '../../../view3d/resilience.js';
import { createPointerSurface } from '../../../input/pointer-surface.js';
import { createStrokeGesture } from '../../../input/stroke-gesture.js';
import { createEmitter } from '../../../../shared/events.js';
import { createFpsMeter, formatFpsText } from '../../fps-display.js';
import { createGraphicsLostOverlay } from '../../graphics-lost-overlay.js';
import { h } from '../../dom.js';
import { onLangChange, t } from '../../i18n.js';
import { createAppearanceEditor } from './appearance-editor.js';
import { boardCorners, createBoxSigns } from './box-signs.js';
import { bubblePlace, headRect, troughRect } from './bubble-place.js';
import { createCareRunner } from './care-runner.js';
import { createDragGhost } from './drag-ghost.js';
import { createMoveIn } from './move-in.js';
import {
  insideBoxes,
  outsideBoxes,
  pastureEntries,
  presentBoxes,
  presentHorse,
} from './present-roster.js';
import { createPastureView } from './pasture-view.js';
import { createRideChoice } from './ride-choice.js';
import { createSelectionsFrame } from './selections.js';
import { createSelection as createAfterRide } from './selections/after-ride.js';
import { createSelection as createBoxSelection } from './selections/box.js';
import { createSelection as createFeed } from './selections/feed.js';
import { createSelection as createGroom } from './selections/groom.js';
import { createStableHud, layoutViewOf, SELECTIONS } from './stable-hud.js';
import { createStableHelp } from './stable-help.js';
import { createTackUp } from './tack-up.js';
import { stableLayout } from './stable-layout.js';
import { createPlaces } from './stable-places.js';
import { gestureRoute, isFoodPress, pickQuery, pointerAction } from './stable-pointer.js';
import { stableKeyEvent } from './stable-keys.js';
import { nextStop, orbitIntent, pressKind, swipeYaw } from './orbit.js';
import { createOrbitHint } from './orbit-hint.js';

/** How long the speech bubble of a reaction stays (seconds); a display value of this screen. */
const BUBBLE_VISIBLE_S = 2.5;
/** The strokes of the symbol on the button "Pet" (there and back, one stroke is one way). */
const PET_BUTTON_STROKES = 2;
const ANCHOR_KEYS = ['sign', 'door', 'manger', 'trough', 'bedding', 'mouth', 'pet'];
const TYPING = 'input, textarea, select, [contenteditable]';

/** `rng` is the random source of the stable time (R43); without one the horses never change by themselves. */
export function createStableScreen(ctx, params = {}, { rng = null } = {}) {
  const { app, store, settings, services } = ctx;
  const engine = getEngine(ctx);
  const entryName = params.entry ?? 'menu';

  // --- the service the screen and the files use (the store is bound here, once) ---
  const service = {
    stableView: () => stableView(store),
    horseView: (box) => horseView(store, box),
    moveIn: (box) => moveInService(store, box),
    careFor: (box, action) => careFor(store, box, action),
    selectHorse: (box) => selectHorse(store, box),
    renameHorse: (box, input, options) => renameHorse(store, box, input, options),
    setAppearance: (box, looks) => setHorseAppearance(store, box, looks),
    sendOut: (box) => sendOutService(store, box),
    bringIn: (box) => bringInService(store, box),
    autoMove: (options) => autoMoveHorse(store, options, rng),
  };
  // the stable time (R43): the horses change their place by themselves about once a minute
  const stableTime = createStableTime({ rng: rng ?? (() => 0.5) });
  const pinned = new Set(); // the boxes of the horses that the child moved in this visit

  // --- DOM ---
  const stage = h('div', { class: 'stable-stage' });
  const signLayer = h('div', { class: 'stable-signs' });
  const bubbleEl = h('div', { class: 'stable-bubble', role: 'status', hidden: true });
  const veilText = h('p', { class: 'stable-veil-text' }, t('stable.loading'));
  const veil = h('div', { class: 'stable-veil', dataset: { overlay: 'veil' } }, veilText);
  const el = h('section', { class: 'stable-root' }, stage, signLayer);
  const hud = createStableHud({
    root: el,
    onBack: () => inputOpen() && send({ type: 'back' }),
    onArrow: (dir) => inputOpen() && send({ type: 'arrow', dir }),
    onAction: (id) => onAction(id),
    onOrbit: (dir) => inputOpen() && orbitTurn(dir),
  });
  el.append(bubbleEl, veil);
  const ghost = createDragGhost({ root: el });
  // the hint after "this spot is already clean" (STA-031): a ring or a glow on a turn button
  const orbitHint = createOrbitHint({
    root: el,
    project: (point) => scene.project(point),
    button: (id) => hud.registry.list().find((entry) => entry.id === id)?.el ?? null,
  });
  const lost = createGraphicsLostOverlay({ layer: el });

  // --- state ---
  let scene = null;
  let state = null;
  let layout = null;
  let signs = null;
  let files = null; // { selections (the frame), rideChoice, moveIn, help, editor }
  let places = null; // which file fills which place of the HUD
  let focusedOnce = false;
  let care = null;
  let veilOn = true;
  let ready = false;
  let left = false;
  let failed = false; // the stable or the riding ground did not come: the reload note stays
  let destroyed = false;
  let moveInRunning = false;
  let bubble = null; // { key, box, point, remaining }
  const testFiles = {}; // the test selections that the test hook set (name → file)
  const unavailable = new Set();
  const events = [];
  let handling = false;

  // fps display (rule 4) like the ride screen
  const fpsMeter = createFpsMeter();
  let showFps = settings.get().showFps;
  let autoGraphics = settings.get().graphicsAuto;
  let fps = null;
  const renderFps = () => {
    hud.fps.hidden = !showFps;
    if (showFps)
      hud.fps.textContent = formatFpsText({ fps, level: engine.level, auto: autoGraphics }, t);
  };
  const offSettings = settings.onChange((s) => {
    if (s.showFps !== showFps) {
      fpsMeter.reset();
      fps = null;
    }
    showFps = s.showFps;
    autoGraphics = s.graphicsAuto;
    renderFps();
  });

  // The veil and the lost-graphics note cover the whole HUD, the buttons of the fixed files (editor,
  // choices) included: `inert` takes them out of focus and the pointer; the capture guard stops
  // what still reaches them (a script click, a key on a button that had the focus before).
  const renderVeil = () => {
    veil.hidden = !veilOn || lost.shown;
    hud.el.toggleAttribute('inert', !inputOpen());
  };
  for (const type of ['click', 'keydown', 'pointerdown']) {
    hud.el.addEventListener(
      type,
      (event) => {
        if (!inputOpen()) {
          event.stopPropagation();
          event.preventDefault();
        }
      },
      true,
    );
  }

  // --- facts and view helpers ---
  const currentBox = () => state.box;
  const readView = () => service.stableView();
  // `occupied`: horses IN their box; `outside`: horses on the pasture (R43)
  // a horse that walks in by itself is not in its box yet: no close view, no care (R43)
  const arrivingBoxes = () =>
    [passActive, ...passQueue].filter((p) => p?.kind === 'in').map((p) => p.box);
  const occupiedBoxes = (view) => {
    const arriving = arrivingBoxes();
    return insideBoxes(view.boxes).filter((box) => !arriving.includes(box));
  };
  const currentHorse = () => service.horseView(currentBox());
  const availability = () =>
    Object.fromEntries(
      SELECTIONS.map((name) => [name, files.selections.available(name) && !unavailable.has(name)]),
    );

  // the needs and the look the stable shows: a need whose selection is greyed out is shown as
  // fulfilled (R38 in "Release 2 – reduziertes Verhalten"); the save keeps it
  const shownBoxes = (view) => presentBoxes(view.boxes, availability());

  /** The 3D roster follows what is shown (the box signs read only names). */
  function showRoster(view) {
    scene.setPastureHorses(pastureEntries(view.boxes));
    scene.setRoster(shownBoxes(view));
    signs.update(view.boxes);
  }

  // Facts a test hook entry (`restart`) forces. `occupied` and `helpSeen` hold until the next entry;
  // `selectedBox` and `pending` are consumed by the entry itself (the move-in then reads the save).
  let enteredFacts = {};

  function facts(override = {}) {
    const view = readView();
    return {
      occupied: occupiedBoxes(view),
      outside: outsideBoxes(view.boxes),
      selectedBox: view.selectedBox,
      pending: files.moveIn.pendingMoveIns(),
      helpSeen: files.help.helpSeen(),
      boosted: state ? currentHorse()?.boost === true : false,
      ...enteredFacts,
      ...override,
    };
  }

  const layoutView = () => layoutViewOf(state);

  // walking round the horse (STA-031): only while the groom selection is open and nothing runs
  const orbitOpen = () =>
    state?.view === 'close' && state.selection === 'groom' && (state.run ?? null) === null;
  let orbitWasOpen = false;
  let orbitPress = null; // { start, threshold, decided: 'pending' | 'orbit' | 'none', x0, yaw0 }
  /** One quarter turn in direction `dir` from where the camera is now (button, arrow key). */
  function orbitTurn(dir) {
    if (!orbitOpen() || !scene) return;
    // the hint goes only when the camera takes the turn (it refuses while it glides in from elsewhere)
    if (scene.setOrbit(nextStop(scene.orbitYaw(), dir), { animate: true })) orbitHint.clear();
  }

  const windowSize = () => ({ width: window.innerWidth, height: window.innerHeight });

  // --- the picture of the state ---
  function present() {
    if (!ready || !state || left) return;
    const { width, height } = windowSize();
    const view = readView();
    const outside = outsideBoxes(view.boxes);
    layout = stableLayout({
      width,
      height,
      view: layoutView(),
      orbit: orbitOpen(),
      outside: outside.includes(state.box),
    });
    const horse = currentHorse();
    hud.render({
      state,
      occupied: occupiedBoxes(view),
      outside,
      available: availability(),
      layout,
      name: horse ? displayName(horse, t(horse.nameKey)) : '',
      open: horse ? presentHorse(horse, availability()).open : [],
      boost: horse?.boost === true,
    });
    places.show(state.view);
    files.tackUp.sync();
    files.pasture.sync({
      horses: state.view === 'pasture' ? pastureNames(view) : [],
      bring: state.bring,
      layout,
    });
    files.selections.show(state, layout);
    ghost.hold(state.held);
    if (!symbolShown()) ghost.unfollow();
    // after the places: they fill the slots (ride choice, editor) with their own buttons
    hud.fitLabels();
    // the camera: aisle for the aisle and the steps without a horse in view, close for the rest
    // the tips keep the camera of the view they were opened from (no change behind the veil)
    const shownView = state.view === 'help' ? (state.helpReturn?.view ?? 'help') : state.view;
    // the horse of the box is in the scene: a horse that left through its paddock door (R43) has no close shot
    const close =
      ['close', 'rideChoice', 'tackUp', 'leadOut', 'editor'].includes(shownView) &&
      horse !== null &&
      scene.horse(state.box) !== null;
    if (shownView === 'pasture') showPastureCamera();
    else {
      if (pastureCamera !== null) {
        pastureCamera = null;
        scene.setPastureView(false);
      }
      scene.setFocus(state.box, close ? 'close' : 'aisle', {
        viewRect: close ? layout.free : undefined,
        immediate: !focusedOnce,
        // the editor shows a pony from the distance of a horse, so the size difference shows
        cameraSize: state.view === 'editor' ? 'horse' : undefined,
      });
    }
    focusedOnce = true;
    // the selection opens on the aisle side and gives the view back when it closes
    const groomOpen = orbitOpen();
    if (groomOpen !== orbitWasOpen) {
      orbitWasOpen = groomOpen;
      if (groomOpen) scene.setOrbit(0);
      else {
        orbitPress = null;
        orbitHint.clear();
        scene.setOrbit(0, { animate: true });
      }
    }
    renderFps();
  }

  // the camera of the pasture view: it glides there once and is put there again when the free area changes
  // (a resize); the cut from the paddock door after going out is hidden by a blink
  let pastureCamera = null; // the free area it was set for, or null while the view is not shown
  let cutToPasture = false;
  function showPastureCamera() {
    const key = JSON.stringify(layout.free);
    if (pastureCamera === key) return;
    const again = pastureCamera !== null;
    const veil = cutToPasture && !again;
    cutToPasture = false;
    pastureCamera = key;
    scene.setPastureView(true, { viewRect: layout.free, immediate: again || !focusedOnce, veil });
  }

  /** The names of the horses on the pasture, in box order, for the buttons of the pasture view. */
  const pastureNames = (view) =>
    view.boxes
      // the horse that walks in is in its box for the save already, its button stays until it is there
      .filter((b) => b.horse?.place === 'pasture' || b.box === state.bring?.current)
      .map((b) => ({ box: b.box, name: displayName(b.horse, t(b.horse.nameKey)) }));

  // the veil and the lost-graphics note cover the screen: a focused button must not act then
  const inputOpen = () => !veilOn && !lost.shown;

  // --- the flow ---
  function send(event) {
    if (left || !ready) return;
    events.push(event);
    drain();
  }

  function drain() {
    if (handling) return;
    handling = true;
    try {
      while (events.length > 0 && !left) {
        const result = reduceStable(state, events.shift(), facts());
        apply(result);
      }
    } finally {
      handling = false;
    }
  }

  function apply(result) {
    // only a new view or box ends the reaction that runs: choosing, closing a selection and the
    // start or end of a run must not cut off the satisfied reaction (R17)
    if (!state || result.state.view !== state.view || result.state.box !== state.box) {
      cancelPetting();
    }
    const previous = state;
    state = result.state;
    // the horse that went out: the pasture view comes behind a blink, not a glide through the wall
    if (previous?.run === 'turnOut' && state.view === 'pasture') cutToPasture = true;
    present();
    for (const effect of result.effects) execute(effect, previous);
  }

  function execute(effect, previous) {
    switch (effect.type) {
      case 'markHelpSeen':
        files.help.markHelpSeen();
        break;
      case 'moveIn':
        runMoveIn(effect.box);
        break;
      case 'select':
        files.rideChoice.select(effect.box);
        break;
      case 'leave':
        if (effect.to === 'menu') leaveStable('menu');
        else files.tackUp.leave(effect.to);
        break;
      case 'cancelRun':
        // the lead to the gate, or the file of the selection that was open
        if (previous?.view === 'leadOut') files.tackUp.effect(effect);
        else if (previous?.selection) files.selections.cancelRun(previous.selection);
        break;
      case 'turnOut':
        pinned.add(effect.box);
        queuePass({
          kind: 'out',
          box: effect.box,
          write: true,
          done: () => send({ type: 'turnOutDone' }),
        });
        break;
      case 'bringIn':
        pinned.add(effect.box);
        queuePass({
          kind: 'in',
          box: effect.box,
          write: true,
          done: () => send({ type: 'bringInDone', box: effect.box }),
        });
        break;
      case 'settlePasses':
        settleAll(effect);
        break;
      case 'tack':
      case 'untack':
        files.tackUp.effect(effect);
        break;
      case 'concentrate':
      case 'feedHas':
        // the feed file gives the portion (care path) and shows it (scene)
        files.selections.notify({ type: 'feedEffect', effect });
        break;
      default:
        break;
    }
  }

  function runMoveIn(box) {
    service.moveIn(box);
    moveInRunning = true;
    files.moveIn.run(box, {
      textSlot: hud.slots.text,
      done() {
        moveInRunning = false;
        reconcile();
        send({ type: 'moveInDone' });
      },
    });
  }

  // --- the passes through the paddock door (R43): one after the other, the save is written at the start ---
  const passQueue = []; // [{ kind, box, write, done }]
  let passActive = null;
  const passesBusy = () => passActive !== null || passQueue.length > 0;

  function queuePass(spec) {
    passQueue.push(spec);
    pumpPasses();
  }

  function pumpPasses() {
    if (passActive !== null || left || destroyed || !scene) return;
    const spec = passQueue.shift();
    if (!spec) return;
    passActive = spec;
    // the pass takes its horse first, then the save data and the picture follow (the pasture horse of a
    // box in a pass belongs to the pass)
    let handle;
    try {
      handle = scene.paddockPass(spec.kind, spec.box);
    } catch (err) {
      console.error('The pass through the paddock door could not start', err);
      handle = { done: Promise.resolve({ done: false }) };
    }
    if (spec.write) (spec.kind === 'out' ? service.sendOut : service.bringIn)(spec.box);
    showRoster(readView());
    present();
    handle.done.then(() => {
      if (passActive !== spec) return; // settled meanwhile
      passActive = null;
      if (left || destroyed) return;
      reconcile();
      spec.done?.();
      pumpPasses();
    });
  }

  /**
   * Every horse that is on its way (or waits for it) is at its place now: the save, the scene and the flow agree.
   * The flow says who goes where (`in`: into the box, `out`: onto the pasture); the child moved them, so the
   * stable time leaves them alone in this visit.
   */
  function settleAll({ in: inside = [], out = [] } = {}) {
    passQueue.length = 0;
    passActive = null;
    for (const box of inside) {
      service.bringIn(box);
      pinned.add(box);
    }
    for (const box of out) {
      service.sendOut(box);
      pinned.add(box);
    }
    scene?.settlePasses();
    if (ready && !left) reconcile();
  }

  /** The stable time found a horse to change its place by itself (R43): at most one at a time. */
  function autoChange() {
    const move = service.autoMove({
      focusBox: state.box,
      pinned: [...pinned],
      busy: passesBusy(),
    });
    if (move === null) {
      stableTime.defer();
      return;
    }
    queuePass({ kind: move.to === 'pasture' ? 'out' : 'in', box: move.box, write: false });
  }

  function notifyFiles(msg) {
    if (!files) return;
    files.pasture.notify(msg);
    files.selections.notify(msg);
    files.rideChoice.notify(msg);
    files.tackUp.notify(msg);
    files.moveIn.notify(msg);
  }

  /** Scene and display follow the save game: the one place for care, editor and move-in. */
  function reconcile() {
    if (!ready || left) return;
    showRoster(readView());
    present();
    notifyFiles({ type: 'reconciled' });
  }

  // --- petting and the speech bubble ---
  function cancelPetting() {
    ghost.cancel();
    ghost.unfollow();
    strokeGesture.reset();
    care?.cancel();
    bubble = null;
    bubbleEl.hidden = true;
  }

  /** The hand (or the item) pets at `point` of the world: `strokes` strokes of the symbol, care. */
  function petAt(point, strokes) {
    if (strokes > 0) ghost.stroke(() => scene.project(point), { strokes });
    care.run({ type: 'pet' }, currentBox(), point);
  }

  function pet() {
    const point = scene.anchors(currentBox()).pet;
    if (point) petAt(point, PET_BUTTON_STROKES);
  }

  function onAction(id) {
    if (left || !ready || !inputOpen()) return;
    if (id === 'pet') pet();
    else if (id === 'looks') send({ type: 'openEditor' });
    else if (id === 'ride') send({ type: 'openRide' });
    else if (id === 'toPasture') send({ type: 'toPasture' });
    else if (id === 'pastureOpen') send({ type: 'openPasture' });
    else if (id === 'bringIn') send({ type: 'bringIn', box: state.box });
    else if (SELECTIONS.includes(id) && availability()[id]) send({ type: 'open', selection: id });
    // a selection without content stays greyed out and opens nothing (R38)
  }

  function placeBubble() {
    if (!bubble || !layout) return;
    const p = scene.project(bubble.point);
    bubbleEl.hidden = !p.visible;
    if (!p.visible) return;
    // above the head, clear of the head and the trough (bubble-place.js)
    const anchors = scene.anchors(bubble.box);
    const mouth = anchors.mouth ? scene.project(anchors.mouth) : null;
    const neck = anchors.pet ? scene.project(anchors.pet) : null;
    const trough = anchors.trough ? scene.project(anchors.trough) : null;
    const headKnown = mouth?.visible && neck?.visible;
    const head = headKnown ? headRect(mouth, neck) : null;
    const scale = headKnown ? Math.hypot(mouth.x - neck.x, mouth.y - neck.y) : 0;
    const avoid = trough?.visible && scale > 0 ? [troughRect(trough, scale)] : [];
    const at = bubblePlace({
      point: p,
      head,
      avoid,
      free: layout.free,
      size: { width: bubbleEl.offsetWidth || 120, height: bubbleEl.offsetHeight || 36 },
    });
    bubbleEl.style.left = `${Math.round(at.x)}px`;
    bubbleEl.style.top = `${Math.round(at.y)}px`;
  }

  function renderBubbleText() {
    if (bubble) bubbleEl.textContent = t(bubble.key);
  }

  // --- leaving ---
  async function leaveStable(to) {
    if (left) return;
    left = true;
    events.length = 0;
    cancelPetting();
    veilOn = true;
    renderVeil();
    try {
      await engine.useScene('arena');
    } catch (err) {
      console.error('The riding ground could not be loaded', err);
      failed = true;
      lost.showReload();
      renderVeil();
      return;
    }
    if (destroyed) return;
    if (to === 'menu') app.go('menu');
    else if (to === 'free') app.go('ride', { mode: 'free' });
    else app.go('courseSelect');
  }

  // --- 3D loss (rule 10) ---
  const restoreWatchdog = createRestoreWatchdog({
    onTimeout() {
      lost.showReload();
      renderVeil();
    },
  });
  function onContextLost() {
    lost.show({ hint: engine.takeGraphicsHint() });
    ghost.unfollow();
    renderVeil();
    restoreWatchdog.start();
    notifyFiles({ type: 'lost' });
    // the horses on their way and those that wait are at their places, the view stays (R43)
    if (ready && !left) {
      send({ type: 'settle' });
      settleAll(); // the passes of the stable time are not the flow's
    }
  }
  function onContextRestored() {
    restoreWatchdog.cancel();
    // the target did not come before the picture was lost: the reload note stays, no veil returns
    if (failed) return;
    lost.hide();
    renderVeil();
    notifyFiles({ type: 'restored' });
  }
  const offContextLost = engine.on('contextLost', onContextLost);
  const offContextRestored = engine.on('contextRestored', onContextRestored);

  // --- input ---
  const pointer = createPointerSurface(stage);
  const inputOn = () => ready && !left && !veilOn && !lost.shown;

  // the aisle: a tap on a box (rule 23); the close view works through the stroke gesture below
  pointer.on('tap', ({ x, y }) => {
    if (!inputOn() || state?.view !== 'aisle') return;
    const ray = scene.rayAt(x, y);
    const hit = ray ? scene.pick(ray, 'box') : null;
    const action = pointerAction(state, { type: 'tap' }, hit);
    if (action) send(action);
  });

  // the close view: the target under a point depends on the item that is held and on whether the
  // pointer was dragged (stable-pointer.js asks, the scene answers)
  const strokeGesture = createStrokeGesture({
    resolve(x, y, { dragged }) {
      const query = pickQuery(state, { dragged, horse: currentHorse() });
      if (!query || !scene) return null;
      const ray = scene.rayAt(x, y);
      const { filter, ...options } = query;
      return ray ? scene.pick(ray, filter, options) : null;
    },
    isFoodPress: () => isFoodPress(state),
  });
  // what the open selection hears: taps, strokes, drops and cancels with the target resolved
  const gestureOut = createEmitter();
  const gesture = { on: (type, fn) => gestureOut.on(type, fn) };

  function onGesture(type, event) {
    if (!inputOn()) return;
    const route = gestureRoute(state);
    if (route === 'hand') {
      const action = pointerAction(state, { type }, event.target, { busy: Boolean(care.busy) });
      if (action) petAt(action.point, action.strokes);
    } else if (route === 'selection') {
      gestureOut.emit(type, event);
    }
  }
  for (const type of ['tap', 'stroke', 'drop', 'cancel']) {
    strokeGesture.on(type, (event) => onGesture(type, event));
  }

  // the symbol of the held item follows the pointer in the close view (not in a run, not under the
  // veil, not after a loss); a finger lifts it off, a mouse or pen hovers
  const symbolShown = () =>
    inputOn() && ((state?.view === 'close' && state.run === null) || state?.view === 'tackUp');
  const followAt = (x, y) => (symbolShown() ? ghost.follow(x, y) : ghost.unfollow());

  /** Is the press at (x, y) on the horse (rule 40: then it strokes, never turns the view)? */
  function onHorseAt(x, y) {
    const ray = scene?.rayAt(x, y);
    return Boolean(ray && scene.pick(ray, 'horse'));
  }

  /** A press on free space may become a swipe that turns the view; true when it did not go on. */
  function orbitDown(message) {
    if (message.button !== undefined || !orbitOpen()) return false;
    if (pressKind({ onHorse: onHorseAt(message.x, message.y) }) !== 'orbit') return false;
    orbitPress = {
      start: { x: message.x, y: message.y },
      threshold: message.threshold,
      decided: 'pending',
      x0: 0,
      yaw0: 0,
    };
    return true;
  }

  function orbitMove(message) {
    const press = orbitPress;
    if (press.decided === 'pending') {
      const intent = orbitIntent(press.start, message, press.threshold);
      if (intent === 'pending') return;
      press.decided = intent;
      if (intent === 'orbit') {
        ghost.cancel(); // a swipe ends the strokes of the game
        press.x0 = message.x;
        press.yaw0 = scene.orbitYaw();
      }
      return;
    }
    if (press.decided === 'orbit') {
      if (scene.setOrbit(swipeYaw(press.yaw0, message.x - press.x0, layout.free.width))) {
        orbitHint.clear();
      } else {
        // refused (the camera glides in from elsewhere): go on from here, not by the whole swipe at once
        press.x0 = message.x;
        press.yaw0 = scene.orbitYaw();
      }
    }
  }

  pointer.on('down', (message) => {
    if (!inputOn()) return;
    if (orbitDown(message)) {
      followAt(message.x, message.y);
      return;
    }
    // a drag that begins on the button of an item chooses the item at once; the click that
    // follows chooses the same item again without effect
    if (message.button !== undefined) send({ type: 'pick', item: message.button });
    else if (state?.view === 'leadOut') files.tackUp.pictureDown();
    strokeGesture.handle('down', message);
    if (message.button === undefined) {
      ghost.cancel(); // a press in the picture ends a stroke of the game
      followAt(message.x, message.y);
    }
  });
  pointer.on('move', (message) => {
    if (!inputOn()) return;
    if (orbitPress) orbitMove(message);
    else strokeGesture.handle('move', message);
    if (message.inside) followAt(message.x, message.y);
    else ghost.unfollow();
  });
  pointer.on('up', (message) => {
    if (orbitPress) orbitPress = null;
    else strokeGesture.handle('up', message);
    if (message.pointerType === 'touch' || !message.inside) ghost.unfollow();
  });
  pointer.on('cancel', (message) => {
    if (orbitPress) orbitPress = null;
    else strokeGesture.handle('cancel', message);
    ghost.unfollow();
  });

  const onHover = (event) => {
    if (event.pointerType === 'touch' || event.buttons !== 0 || !inputOn()) return;
    const rect = stage.getBoundingClientRect();
    followAt(event.clientX - rect.left, event.clientY - rect.top);
  };
  const onLeave = (event) => {
    if (event.buttons === 0 || event.pointerType === 'touch') ghost.unfollow();
  };
  stage.addEventListener('pointermove', onHover);
  stage.addEventListener('pointerleave', onLeave);

  function onKey(e) {
    if (app.current !== 'stable' || !ready || left || veilOn || lost.shown || e.repeat) return;
    const element = e.target instanceof Element ? e.target : null;
    const event = stableKeyEvent(e.key, {
      typing: Boolean(element?.closest(TYPING)),
      onButton: Boolean(element?.closest('button')),
      orbit: orbitOpen(),
    });
    if (!event) return;
    if (event.type !== 'enter') e.preventDefault();
    if (event.type === 'orbit') orbitTurn(event.dir);
    else send(event);
  }
  window.addEventListener('keydown', onKey);
  const onResize = () => present();
  window.addEventListener('resize', onResize);

  // --- the frame ---
  let drawLease = null;
  function frame(dt, rawDt) {
    drawLease?.frame({ level: engine.level, auto: autoGraphics });
    if (showFps) {
      const value = fpsMeter.frame(rawDt);
      if (value !== null) {
        fps = value;
        renderFps();
      }
    }
    const active = engine.scene === scene && !left;
    if (active) scene.update(dt, engine.camera);
    care.update(dt);
    if (!left) files.tackUp.update(dt);
    ghost.update(dt);
    orbitHint.frame(rawDt);
    if (bubble) {
      bubble.remaining -= rawDt;
      if (bubble.remaining <= 0) {
        bubble = null;
        bubbleEl.hidden = true;
      } else placeBubble();
    }
    if (rng && services.stableTime?.off !== true && ready && !left && state) {
      const running = stableTimeRuns(state, {
        foreground: document.visibilityState !== 'hidden',
        ready: inputOpen() && !moveInRunning && !passesBusy(),
      });
      if (stableTime.advance(dt, running)) autoChange();
    }
    signs.place({ shown: active && state?.view === 'aisle' && !veilOn });
    // the veil goes once the target is on screen and a picture of it was drawn
    if (veilOn && ready && !left && engine.sceneState().frames >= 1) {
      veilOn = false;
      renderVeil();
    }
  }

  // --- opening ---
  function begin(name, override = {}) {
    events.length = 0;
    moveInRunning = false;
    focusedOnce = false;
    // a new visit: the stable time starts anew, no horse is "moved by the child" yet
    stableTime.reset();
    pinned.clear();
    // the entry goes through the same queue: a file that ends its step at once (`done()` inside
    // `run`) sends into the queue, never into a running `reduceStable`
    handling = true;
    try {
      const { occupied, helpSeen } = override;
      enteredFacts = Object.fromEntries(
        Object.entries({ occupied, helpSeen }).filter(([, value]) => value !== undefined),
      );
      apply(enterStable({ entry: name }, facts(override)));
    } finally {
      handling = false;
    }
    drain();
  }

  function createFiles() {
    const deps = {
      box: currentBox,
      horse: currentHorse,
      stableView: readView,
      scene,
      flow: { state: () => state, send },
      service,
      reconcile,
      care,
      pointer,
      gesture,
      ghost,
      hint: orbitHint,
      leaveStable,
      app,
      sfx: (name) => services.audio?.sfx[name]?.(),
      inputMode: ctx.inputMode,
      t,
      h,
    };
    return {
      selections: createSelectionsFrame({
        factories: {
          feed: createFeed,
          groom: createGroom,
          box: createBoxSelection,
          afterRide: createAfterRide,
        },
        deps,
        slot: hud.slots.strip,
      }),
      rideChoice: createRideChoice(deps),
      tackUp: createTackUp(deps),
      moveIn: createMoveIn(deps),
      help: createStableHelp({ ...deps, settings }), // the only file that reads the settings
      editor: createAppearanceEditor(deps),
      pasture: createPastureView(deps),
    };
  }

  function onSceneReady(stable) {
    if (destroyed) return;
    scene = stable;
    care = createCareRunner({
      careFor: service.careFor,
      reconcile,
      horse: (box) => scene.horse(box),
      playSfx: (name) => services.audio?.sfx[name]?.(),
      burst: (kind, point) => scene.burst(kind, point),
      showBubble({ key, box, point }) {
        // a reaction without a place of its own (the satisfied one) speaks at the neck
        const where = point ?? scene.anchors(box)?.pet;
        if (!where) return;
        bubble = { key, box, point: where, remaining: BUBBLE_VISIBLE_S };
        renderBubbleText();
        // placed before it shows: otherwise it sits at the corner until the next frame
        placeBubble();
      },
    });
    signs = createBoxSigns({ container: signLayer, h, scene, t });
    files = createFiles();
    places = createPlaces({ slots: hud.slots, files });
    drawLease =
      services.crashGuard?.markRendering({ level: engine.level, auto: autoGraphics }) ?? null;
    showRoster(readView());
    ready = true;
    begin(entryName);
    engine.run(frame);
  }

  function onSceneFailed(err) {
    if (destroyed) return;
    console.error('The stable could not be loaded', err);
    failed = true;
    lost.showReload();
    renderVeil();
  }

  // --- language ---
  const offLang = onLangChange(() => {
    veilText.textContent = t('stable.loading');
    lost.relabel();
    hud.relabel();
    files?.pasture.relabel();
    renderBubbleText();
    if (!ready || left) return;
    signs.update(readView().boxes);
    if (places.shown === 'editor') places.reopen();
    present();
  });

  // --- the test hook (adapters/platform/test-hooks.js) ---
  const isVisible = (node) => !node.hidden && !node.closest('[hidden]');
  function projectedAnchors() {
    if (!scene || !state) return null;
    const anchors = scene.anchors(state.box);
    const out = {};
    for (const key of ANCHOR_KEYS) out[key] = anchors[key] ? scene.project(anchors[key]) : null;
    out.board = boardCorners(state.box).map((p) => scene.project(p));
    return out;
  }
  function projectedSpots() {
    if (!scene || !state) return null;
    const points = scene.spotPoints(state.box);
    return Object.fromEntries(
      Object.entries(points).map(([spot, p]) => [spot, p ? scene.project(p) : null]),
    );
  }
  const info = () => ({
    ready,
    state: state && {
      view: state.view,
      box: state.box,
      selection: state.selection,
      held: state.held,
      run: state.run,
      feed: state.feed,
      mode: state.mode,
      tack: state.tack,
      bring: state.bring ?? null,
    },
    // where the horses are (R43): the boxes of the horses outside, the passes that run or wait
    outside: ready ? outsideBoxes(readView().boxes) : [],
    passes: scene ? scene.passBoxes() : [],
    passQueue: passQueue.map((p) => p.box),
    pastureButtons: files?.pasture.buttons() ?? [],
    veil: veilOn,
    switching: engine.sceneState().switching,
    lost: lost.shown || engine.contextLost,
    level: engine.level,
    careBusy: Boolean(care?.busy),
    ghostBusy: ghost.busy,
    hint: orbitHint.shown,
    moveInRunning,
    boxes: ready ? readView().boxes : [],
    names: ready
      ? readView().boxes.map((b) => (b.horse ? displayName(b.horse, t(b.horse.nameKey)) : null))
      : [],
    // the open needs the screen shows per box (`boxes` holds the stored ones)
    shown: ready ? shownBoxes(readView()).map((b) => (b.horse ? b.horse.open : null)) : [],
    fronts: ready ? Array.from({ length: 8 }, (_, i) => scene.boxInfo(i + 1).front) : [],
    anchors: projectedAnchors(),
    spots: projectedSpots(),
    buttons: hud.registry
      .list()
      .filter(({ el: node }) => isVisible(node))
      .map(({ id, el: node }) => {
        const r = node.getBoundingClientRect();
        return {
          id,
          rect: { x: r.x, y: r.y, width: r.width, height: r.height },
          disabled: node.getAttribute('aria-disabled') === 'true',
        };
      }),
    restart(name, override) {
      if (!ready) return false;
      cancelPetting();
      begin(name, override);
      return true;
    },
    unavailable(name) {
      unavailable.add(name);
      if (ready && !left) showRoster(readView());
      present();
    },
    // test content for a selection (platform/test-selection.js), see the test hook
    testSelection(name, make) {
      if (!ready || left) return;
      files.selections.replace(name, (deps) => (testFiles[name] = make(deps)));
      showRoster(readView());
      present();
    },
    testSelectionLog: (name) => testFiles[name]?.log?.() ?? null,
  });
  services.stableScreen = { info };

  // --- start: the veil is already on; the stable is built, then the target of the entry shows ---
  renderFps();
  renderVeil();
  if (engine.contextLost) onContextLost();
  engine.useScene('stable').then(onSceneReady, onSceneFailed);

  return {
    el,
    music: false,
    ambience: 'stable',
    rerenderOnLang: false,
    screenClass: 'screen-stable',
    destroy() {
      destroyed = true;
      engine.run(null);
      drawLease?.release();
      offSettings();
      offLang();
      offContextLost();
      offContextRestored();
      restoreWatchdog.cancel();
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
      stage.removeEventListener('pointermove', onHover);
      stage.removeEventListener('pointerleave', onLeave);
      pointer.dispose();
      ghost.dispose();
      orbitHint.dispose();
      signs?.dispose();
      hud.dispose();
      lost.dispose();
      if (files) {
        files.selections.dispose();
        files.rideChoice.dispose();
        files.tackUp.dispose();
        files.moveIn.dispose();
        files.help.dispose();
        files.editor.dispose();
        files.pasture.dispose();
      }
      if (services.stableScreen?.info === info) delete services.stableScreen;
      // closed without `leave` (another way): the riding ground comes back all the same (rule 9)
      if (!left) {
        engine
          .useScene('arena')
          .catch((err) => console.error('The riding ground could not be loaded', err));
      }
    },
  };
}
