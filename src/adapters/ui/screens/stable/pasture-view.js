// The name buttons of the pasture view (STA-033b, rules 43 and 44): one button per horse that is on the
// pasture, in the cells of the layout (`layout.cells`, in box order); a tap sends `bringIn` to the flow, which
// keeps the queue (the buttons only show it). A horse that waits for its turn shows the symbol "waiting" and
// says so in its name for assistive technology, the horse that is walking in says "coming in". Without a
// horse outside the strip holds the friendly note that all horses are in their boxes. No rule here: which
// horses are outside and the state of the queue come from the screen.
//
//   createPastureView(deps)  deps: { flow: { send }, t, h }
//   .open(slot)              the strip (a button slot of the HUD) is the view's
//   .sync({ horses, bring, layout })   horses: [{ box, name }]; bring: { current, queue } of the flow
//   .close() / .notify(msg)  messages 'lost' and 'restored' stop the taps while the picture is lost
import { createIcon } from './stable-icons.js';

const px = (n) => `${Math.round(n)}px`;

/** The status of the horse of `box` in the queue of the flow: 'coming', 'waiting' or 'idle'. */
export function bringStatus(bring, box) {
  if (!bring) return 'idle';
  if (bring.current === box) return 'coming';
  return bring.queue.includes(box) ? 'waiting' : 'idle';
}

export function createPastureView(deps) {
  const { t, h } = deps;
  let slot = null;
  let lost = false;
  let last = null;
  let buttons = []; // [{ box, el, label, status }]
  let note = null;

  function clear() {
    // the slot only forgets the registered buttons, their elements go with us
    slot?.clear();
    for (const { el } of buttons) el.remove();
    buttons = [];
    note?.remove();
    note = null;
  }

  function place(el, cell, strip) {
    el.style.left = px(cell.x - strip.x);
    el.style.top = px(cell.y - strip.y);
    el.style.width = px(cell.width);
    el.style.height = px(cell.height);
  }

  function label(entry, status) {
    const key = status === 'coming' ? 'stable.pasture.coming' : 'stable.pasture.waiting';
    return status === 'idle' ? entry.name : `${entry.name}, ${t(key)}`;
  }

  function build(entry, status) {
    const symbol = status === 'waiting' ? createIcon('waiting') : null;
    const el = h(
      'button',
      {
        class: 'stable-btn stable-btn-plain pasture-horse',
        type: 'button',
        dataset: { stableButton: `pastureHorse${entry.box}`, status },
        'aria-label': label(entry, status),
      },
      symbol,
      h('span', { class: 'stable-btn-label' }, entry.name),
    );
    el.addEventListener('click', (event) => {
      // a pointer activation (detail > 0) does not keep the focus: the keys of the screen go on working
      if (event.detail > 0) el.blur();
      if (!lost) deps.flow.send({ type: 'bringIn', box: entry.box });
    });
    return el;
  }

  const api = {
    open(place_) {
      slot = place_;
      slot.el.dataset.selection = 'pasture';
      slot.el.setAttribute('role', 'group');
      slot.el.setAttribute('aria-label', t('stable.pasture.group'));
      last = null;
    },
    close() {
      if (slot === null) return;
      clear();
      delete slot.el.dataset.selection;
      slot.el.removeAttribute('role');
      slot.el.removeAttribute('aria-label');
      slot = null;
      last = null;
    },
    /** Shows the horses outside in the cells; rebuilds only what changed. */
    sync({ horses, bring, layout }) {
      if (slot === null || !layout?.strip) return;
      const wanted = horses.map((e) => ({ ...e, status: bringStatus(bring, e.box) }));
      const key = JSON.stringify([wanted, layout.strip, layout.cells]);
      if (key === last) return;
      last = key;
      clear();
      const { strip, cells } = layout;
      wanted.slice(0, cells.length).forEach((entry, i) => {
        const el = build(entry, entry.status);
        slot.register(`pastureHorse${entry.box}`, el);
        slot.el.append(el);
        place(el, cells[i], strip);
        buttons.push({ box: entry.box, el, status: entry.status });
      });
      if (wanted.length === 0) {
        note = h('p', { class: 'pasture-note' }, t('stable.pasture.empty'));
        slot.el.append(note);
      }
    },
    /** The buttons for the test hook and the tests: [{ box, status }]. */
    buttons: () => buttons.map(({ box, status }) => ({ box, status })),
    relabel() {
      last = null;
    },
    notify(msg) {
      if (msg.type === 'lost') lost = true;
      else if (msg.type === 'restored') lost = false;
    },
    dispose() {
      api.close();
    },
  };
  return api;
}
