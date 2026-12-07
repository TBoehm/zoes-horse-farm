// "Look/Name" of the stable screen (STA-016a: one version; STA-017: size choice, version
// `afterMoveIn`, head target): name, size, coat and head marking of the horse of the box, saved at
// once through the stable service and shown at once on the horse in the box. The name field, the
// title and the button stay in view; only the list of choice buttons scrolls (rule 36). The choice
// buttons are listed in the test hook as `size-<value>`, `coat-<value>` and `marking-<value>`. The
// panel is the place `slot` of the screen. Two versions, read from `flow.state().editorMode` when
// the view opens: `edit` (from the close view) creates "Back" (id `editorBack`, sends `back`);
// `afterMoveIn` (rule 26) creates only "Next" (id `editorContinue`, sends `editorDone`; Esc acts as
// `back` = "Next" in the flow). While the view is open the horse is asked to look at the child
// (head target `camera`), so that the markings on its forehead can be seen; on close the head
// target of the stock is set again.
//
// deps: { box(), horse(), service: { renameHorse, setAppearance, horseView }, scene: { horse },
//   flow: { state, send }, reconcile(), t, h }. The size, coat and marking lists come from the
//   horse service; no rule lives here.
import {
  appearanceOptions,
  displayName,
  isValidName,
  NAME_MAX_LENGTH,
} from '../../../../application/horse-service.js';
import { rosterTargets } from '../../../view3d/stable/stable-horses.js';
import { choiceGroup } from '../../settings-screen.js';

export function createAppearanceEditor(deps) {
  const { service, flow, reconcile, t, h } = deps;
  let slot = null;
  let input = null;
  let openBox = null;

  // The horse of the opened box looks at the child (`head`: 'camera') or goes back to the target
  // of the stock. The target is set again after each reconcile as a safeguard; the reconcile keeps
  // the head target of the horse itself, so this is not required today.
  const setHead = (head) => deps.scene?.horse(openBox)?.setCare({ head });
  const stockHead = () => {
    const horse = service.horseView(openBox);
    return rosterTargets([{ box: openBox, horse }])[openBox - 1].horse?.care.head ?? null;
  };

  const defaultName = () => t(deps.horse().nameKey);

  function build() {
    const horse = deps.horse();
    const hint = h(
      'p',
      { class: 'field-hint is-invalid', role: 'alert', hidden: true },
      t('namePrompt.hint'),
    );
    input = h('input', {
      class: 'text-input editor-name',
      type: 'text',
      // maxlength counts UTF-16 units, the name limit counts characters: headroom for surrogate
      // pairs (emoji); the name rules cut at the real limit
      maxlength: String(NAME_MAX_LENGTH * 2),
      value: displayName(horse, defaultName()),
      autocomplete: 'off',
      spellcheck: 'false',
      'aria-label': t('stable.editor.name'),
      dataset: { field: 'horseName' },
    });
    const showValidity = (valid) => {
      input.classList.toggle('is-invalid', !valid);
      input.setAttribute('aria-invalid', String(!valid));
      hint.hidden = valid;
    };
    // An invalid input is not saved; the last valid name stays (rule 43)
    input.addEventListener('input', () => {
      if (service.renameHorse(deps.box(), input.value, { defaultName: defaultName() })) reconcile();
      showValidity(isValidName(input.value));
    });
    input.addEventListener('blur', () => {
      input.value = displayName(deps.horse(), defaultName());
      showValidity(true);
    });

    const choose = (key) => (value) => {
      service.setAppearance(deps.box(), { [key]: value });
      reconcile();
      setHead('camera');
    };
    const { sizes, coats, markings } = appearanceOptions();
    const list = h(
      'div',
      { class: 'editor-list' },
      choiceGroup({
        name: 'size',
        label: t('stable.editor.size'),
        value: horse.size,
        options: sizes.map((s) => ({ value: s, label: t(`size.${s}`) })),
        onChange: choose('size'),
      }),
      choiceGroup({
        name: 'coat',
        label: t('stable.editor.coat'),
        value: horse.coat,
        options: coats.map((c) => ({ value: c, label: t(`coat.${c}`) })),
        onChange: choose('coat'),
      }),
      choiceGroup({
        name: 'marking',
        label: t('stable.editor.marking'),
        value: horse.marking,
        options: markings.map((m) => ({ value: m, label: t(`marking.${m}`) })),
        onChange: choose('marking'),
      }),
    );
    return [
      h('h2', { class: 'editor-title' }, t('stable.editor.title')),
      h('div', { class: 'editor-name-row' }, input, hint),
      list,
    ];
  }

  return {
    open(next) {
      this.close();
      slot = next;
      openBox = deps.box();
      slot.el.classList.add('stable-editor');
      slot.el.prepend(...build());
      // the choice buttons are listed with stable ids (`size-<value>`, `coat-<value>`, ...)
      for (const btn of slot.el.querySelectorAll('.btn-choice')) {
        slot.register(`${btn.dataset.name}-${btn.dataset.value}`, btn);
      }
      if (flow.state().editorMode === 'afterMoveIn') {
        slot.add({
          id: 'editorContinue',
          icon: 'next',
          labelKey: 'stable.editor.continue',
          variant: 'continue',
          onTap: () => flow.send({ type: 'editorDone' }),
        });
      } else {
        slot.add({
          id: 'editorBack',
          icon: 'back',
          labelKey: 'common.back',
          variant: 'back',
          onTap: () => flow.send({ type: 'back' }),
        });
      }
      setHead('camera');
    },
    close() {
      if (!slot) return;
      setHead(stockHead());
      openBox = null;
      slot.clear();
      slot.el.replaceChildren();
      slot.el.classList.remove('stable-editor');
      slot = null;
      input = null;
    },
    dispose() {
      this.close();
    },
  };
}
