// Selection "after the ride (walking dry, washing, blanket)" of the close view (STA-020;
// docs/specs/pferdestall/STA-020-box-nach-dem-ritt.md). Three buttons: a tap on the dry walk or the
// wash starts the run of the scene (care → flow `runStart` → `scene.play`); the wash connects the
// jet of the scene with the water sound of the care runner. A tap on the blanket switches it on or
// off; its symbol and text show what the next tap does. During a run the three buttons are greyed
// out and the HUD shows "back": it ends the run (effect `cancelRun` → `cancel()` of the run).
// A finished run tells the flow (`runEnd`) and the care runner (`runEnded`, so that the satisfied
// reaction may start); after a loss of the picture only once it is restored. `close()` leaves a
// run going. The interface is fixed: `createSelection(deps)` → { available, open(slot), close(),
// notify(msg), dispose() }; `notify(msg)` gets { type: 'lost' | 'restored' | 'reconciled' |
// 'cancelRun' }.
import { fitLabels } from '../../../fit-text.js';
import { createIcon } from '../stable-icons.js';

/**
 * The buttons for the read model of the horse; `run` is the running kind or null.
 * @returns {{ id: string, icon: string, labelKey: string, disabled: boolean }[]}
 */
export function afterRideButtons(horse, run) {
  const disabled = run !== null && run !== undefined;
  const blanket = horse?.blanket === true ? 'blanketOff' : 'blanketOn';
  return [
    { id: 'dryWalk', icon: 'dryWalk', labelKey: 'stable.item.dryWalk', disabled },
    { id: 'wash', icon: 'wash', labelKey: 'stable.item.wash', disabled },
    { id: 'blanket', icon: blanket, labelKey: `stable.item.${blanket}`, disabled },
  ];
}

/** @param {object} deps see the header */
export function createSelection(deps) {
  let slot = null;
  let entries = new Map(); // id → { entry, icon }
  let lost = false;
  let disposed = false;
  let run = null; // { handle } of the run this file started
  let endedWhileLost = false;

  const runKind = () => deps.flow.state().run ?? null;

  /** Brings the buttons up to date without removing any (state, blanket symbol and text). */
  function sync() {
    if (entries.size === 0) return;
    for (const def of afterRideButtons(deps.horse(), runKind())) {
      const item = entries.get(def.id);
      if (!item) continue;
      item.entry.setDisabled(def.disabled);
      if (item.icon !== def.icon) {
        item.entry.el.querySelector('.stable-icon')?.replaceWith(createIcon(def.icon));
        item.entry.setLabelKey(def.labelKey);
        item.icon = def.icon;
        fitLabels(slot.el, '.stable-btn-label', { container: '.stable-btn' });
      }
    }
  }

  function endForCare() {
    if (lost) endedWhileLost = true;
    else deps.care.runEnded();
  }

  function finishRun() {
    if (disposed) return;
    run = null;
    deps.care.waterOff();
    if (runKind() !== null) deps.flow.send({ type: 'runEnd' });
    sync();
    endForCare();
  }

  function startRun(kind) {
    if (lost || run || runKind() !== null) return;
    deps.care.run({ type: kind }, deps.box(), null);
    deps.flow.send({ type: 'runStart', kind });
    let handle;
    try {
      handle = deps.scene.play(kind, deps.box());
    } catch (error) {
      console.error('The run could not start', error);
      deps.flow.send({ type: 'runEnd' });
      sync();
      endForCare();
      return;
    }
    run = { handle };
    if (kind === 'wash') {
      handle.onJet?.((what) => (what === 'start' ? deps.care.waterOn() : deps.care.waterOff()));
    }
    handle.done.then(finishRun);
    sync();
  }

  function toggleBlanket() {
    if (lost || runKind() !== null) return;
    deps.care.run({ type: 'blanket', on: deps.horse()?.blanket !== true }, deps.box(), null);
    sync();
  }

  return {
    available: true,
    open(place) {
      slot = place;
      entries = new Map();
      const taps = {
        dryWalk: () => startRun('dryWalk'),
        wash: () => startRun('wash'),
        blanket: toggleBlanket,
      };
      for (const def of afterRideButtons(deps.horse(), runKind())) {
        const entry = place.add({ ...def, onTap: taps[def.id] });
        entries.set(def.id, { entry, icon: def.icon });
      }
    },
    close() {
      entries = new Map();
    },
    notify(msg) {
      if (msg.type === 'lost') {
        lost = true;
        if (run && runKind() !== null) deps.flow.send({ type: 'back' });
      } else if (msg.type === 'restored') {
        lost = false;
        if (endedWhileLost) {
          endedWhileLost = false;
          deps.care.runEnded();
        }
        sync();
      } else if (msg.type === 'reconciled') {
        sync();
      } else if (msg.type === 'cancelRun') {
        run?.handle.cancel();
      }
    },
    dispose() {
      disposed = true;
      this.close();
      run?.handle.cancel();
      deps.care.waterOff();
    },
  };
}
