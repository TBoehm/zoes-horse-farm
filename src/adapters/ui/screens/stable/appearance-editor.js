// "Look/Name" of the close view (STA-016a, one version; STA-017 changes only this file afterwards):
// name, coat and head marking of the horse of the box, saved at once through the stable service.
// The name field, the title and the "Back" button stay in view; only the list of choice buttons
// scrolls (rule 36). The choice buttons are listed in the test hook as `coat-<value>` and
// `marking-<value>`. The panel is the place `slot` of the screen; "Back" is created here (id
// `editorBack`) and sends the flow event `back`.
//
// deps: { box(), horse(), service: { renameHorse, setAppearance }, flow: { send }, reconcile(),
//   t, h }. The coat and marking lists come from the horse service.
import {
  appearanceOptions,
  displayName,
  isValidName,
  NAME_MAX_LENGTH,
} from '../../../../application/horse-service.js';
import { choiceGroup } from '../../settings-screen.js';

export function createAppearanceEditor(deps) {
  const { service, flow, reconcile, t, h } = deps;
  let slot = null;
  let input = null;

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
    };
    const { coats, markings } = appearanceOptions();
    const list = h(
      'div',
      { class: 'editor-list' },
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
      slot.el.classList.add('stable-editor');
      slot.el.prepend(...build());
      // the choice buttons are listed with stable ids (`coat-<value>`, `marking-<value>`)
      for (const btn of slot.el.querySelectorAll('.btn-choice')) {
        slot.register(`${btn.dataset.name}-${btn.dataset.value}`, btn);
      }
      slot.add({
        id: 'editorBack',
        icon: 'back',
        labelKey: 'common.back',
        variant: 'back',
        onTap: () => flow.send({ type: 'back' }),
      });
    },
    close() {
      if (!slot) return;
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
