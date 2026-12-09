// What a button means and which role it is drawn as (rule 57). Shared by the screen unit tests
// (classes) and tests/smoke/colors.spec.js (computed colors).

// What a button means, by its `data-action` (menu entries are always "go on"): the role it must
// have no matter which class it carries
export const MEANING = {
  go: 'positive',
  next: 'positive',
  again: 'positive',
  ok: 'positive',
  resume: 'positive',
  'help-done': 'positive',
  back: 'neutral',
  skip: 'neutral',
  restart: 'neutral',
  quit: 'neutral',
  toStable: 'neutral',
  settings: 'neutral',
  help: 'neutral',
  toSelect: 'neutral',
  'reset-cancel': 'neutral',
  reset: 'danger',
  'reset-confirm': 'danger',
};

/** The role a button is drawn as, from its classes: { classes: string[], checked: string|null }. */
export function drawnRole(button) {
  const has = (name) => button.classes.includes(name);
  if (has('btn-danger')) return 'danger';
  if (has('btn-secondary')) return 'neutral';
  if (has('btn-choice')) return button.checked === 'true' ? 'choiceOn' : 'choice';
  if (has('btn-toggle')) return button.checked === 'true' ? 'positive' : 'toggleOff';
  return 'positive';
}

/** Describes a DOM button for `drawnRole`. */
export const describeButton = (el) => ({
  classes: [...el.classList],
  checked: el.getAttribute('aria-checked'),
});

/** The role of the button `[data-action=action]` (or `[data-entry=...]`) inside `root`. */
export function roleOf(root, selector) {
  const el = root.querySelector(selector);
  if (!el) throw new Error(`no button for ${selector}`);
  return drawnRole(describeButton(el));
}
