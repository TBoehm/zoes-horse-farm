// Test content for the selections of the stable (STA-016b; docs/specs/pferdestall/
// STA-016b-streicheln-hand.md, decision 12). `createTestSelection(deps, content)` is a selection
// file (the interface of selections/*.js) that reports `available: true` and builds its buttons,
// the symbol at the pointer, the answers of the care and the messages of a run from a JSON
// description, so that the browser tests can prove the frame, the care path and the pointer before
// STA-018 to STA-020 bring the real content. It is only reachable through the test hook
// `__zhfTest.stableTestSelection`; the game never loads it.
//
//   content = { buttons: [{ id, icon?, labelKey?, disabled?, item?, action?, answer?, strokes?,
//                           run?, content? }], endRunOnLost? }       at most six buttons
//
//   item     a tap or the start of a drag on the button chooses the item; with this item chosen a
//            tap at a target of the picture lets the symbol stroke (`strokes`, default 1) and calls
//            the care with `action` and the prepared `answer`; a stroke or a drop only calls the
//            care; without `action` and `answer` only the log is written
//   run      'dryWalk' | 'wash': the care with the `answer`, `runStart`, the run of the scene (the
//            water follows the jet of a wash), `runEnd` at its end, then the end for the care
//   content  the satisfied reaction on its own; the end is counted in `contentDone`
//   action + answer without item/run/content: the care at once, without a point
//   endRunOnLost  a run that is going is ended with `back` when the picture is lost
//
// `log()` → { open, messages, gestures: [{ type, kind, spot }], contentDone, runs: [{ kind, cancelled }] }
const MAX_BUTTONS = 6;
const GESTURES = ['tap', 'stroke', 'drop', 'cancel'];
const DEFAULT_LABEL = 'stable.action.box';

/** Throws for content this file cannot build (the test hook checks before it replaces anything). */
export function checkTestContent(content) {
  if (!content || !Array.isArray(content.buttons)) {
    throw new Error('Test content needs a list of buttons');
  }
  if (content.buttons.length > MAX_BUTTONS) {
    throw new Error(`Test content has at most ${MAX_BUTTONS} (six) buttons`);
  }
  for (const button of content.buttons) {
    if (typeof button?.id !== 'string' || button.id === '') {
      throw new Error('Every test button needs an id');
    }
  }
}

const labelKeyOf = (name) =>
  typeof name !== 'string' ? DEFAULT_LABEL : name.includes('.') ? name : `stable.action.${name}`;

/**
 * @param {object} deps the deps of a selection file (box, flow, scene, care, ghost, pointer,
 *   gesture, ...)
 * @param {object} content see the header
 */
export function createTestSelection(deps, content) {
  checkTestContent(content);
  const { buttons, endRunOnLost = false } = content;
  const log = { open: 0, messages: [], gestures: [], contentDone: 0, runs: [] };
  let offs = [];
  let run = null; // { kind, handle }
  let lost = false;
  let endedWhileLost = false;

  const box = () => deps.box();

  function endForCare() {
    if (lost) endedWhileLost = true;
    else deps.care.runEnded();
  }

  function finishRun(kind, cancelled) {
    log.runs.push({ kind, cancelled });
    run = null;
    if (deps.flow.state().run !== null) deps.flow.send({ type: 'runEnd' });
    endForCare();
  }

  function startRun(button) {
    if (run || deps.flow.state().run) return;
    deps.care.run({ type: button.run }, box(), null, { outcome: button.answer });
    deps.flow.send({ type: 'runStart', kind: button.run });
    let handle;
    try {
      handle = deps.scene.play(button.run, box());
    } catch (error) {
      console.error('The test run could not start', error);
      deps.flow.send({ type: 'runEnd' });
      endForCare();
      return;
    }
    run = { kind: button.run, handle };
    if (button.run === 'wash') {
      handle.onJet?.((what) => (what === 'start' ? deps.care.waterOn() : deps.care.waterOff()));
    }
    handle.done.then(({ cancelled }) => finishRun(button.run, Boolean(cancelled)));
  }

  function onTap(button) {
    if (button.disabled) return;
    if (button.item) deps.flow.send({ type: 'pick', item: button.item });
    else if (button.run) startRun(button);
    else if (button.content) {
      deps.care.content(box(), { done: () => (log.contentDone += 1) });
    } else if (button.action || button.answer) {
      deps.care.run(button.action ?? {}, box(), null, { outcome: button.answer });
    }
  }

  const gestureHandler = (type) => (event) => {
    const target = event?.target ?? null;
    log.gestures.push({ type, kind: target?.kind ?? null, spot: target?.spot ?? null });
    if (!target?.point) return;
    const held = deps.flow.state().held;
    const button = buttons.find((b) => b.item === held);
    if (!button || !(button.action || button.answer)) return;
    if (type === 'tap') {
      deps.ghost.stroke(() => deps.scene.project(target.point), { strokes: button.strokes ?? 1 });
    }
    deps.care.run(button.action ?? {}, box(), target.point, { outcome: button.answer });
  };

  return {
    available: true,
    open(slot) {
      log.open += 1;
      for (const button of buttons) {
        const entry = slot.add({
          id: button.id,
          icon: button.item ?? button.run ?? button.icon ?? 'hand',
          labelKey: labelKeyOf(button.labelKey),
          disabled: Boolean(button.disabled),
          onTap: () => onTap(button),
        });
        if (button.item && deps.pointer) {
          offs.push(deps.pointer.registerDragStart(entry.el, button.item));
        }
      }
      for (const type of GESTURES) offs.push(deps.gesture.on(type, gestureHandler(type)));
    },
    close() {
      for (const off of offs) off?.();
      offs = [];
    },
    notify(msg) {
      log.messages.push(msg.type);
      if (msg.type === 'lost') {
        lost = true;
        if (endRunOnLost && deps.flow.state().run !== null) deps.flow.send({ type: 'back' });
      } else if (msg.type === 'restored') {
        lost = false;
        if (endedWhileLost) {
          endedWhileLost = false;
          deps.care.runEnded();
        }
      } else if (msg.type === 'cancelRun') {
        run?.handle.cancel();
      }
    },
    dispose() {
      this.close();
      run?.handle.cancel();
    },
    /** What the test content recorded (copies). */
    log: () => ({
      ...log,
      messages: [...log.messages],
      gestures: log.gestures.map((g) => ({ ...g })),
      runs: log.runs.map((r) => ({ ...r })),
    }),
  };
}
