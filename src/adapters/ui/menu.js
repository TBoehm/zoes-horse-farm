// Main menu with an extensible entry list (rules 53, 54).
// Feature areas register entries with registerMenuEntry; the order follows `order`.
import { h } from './dom.js';

const entries = [];

/**
 * @param {{
 *   id: string,
 *   order: number,
 *   labelKey: string,
 *   onSelect: (ctx) => void,
 *   visible?: (ctx) => boolean,
 *   mark?: (ctx) => ({ id: string, textKey: string, icon: (make: Function) => Node } | null),
 * }} entry
 * `mark` puts a small mark (symbol and text) on the entry while it returns a description.
 */
export function registerMenuEntry(entry) {
  const i = entries.findIndex((e) => e.id === entry.id);
  if (i >= 0) entries.splice(i, 1);
  entries.push(entry);
  entries.sort((a, b) => a.order - b.order);
}

function getMenuEntries() {
  return [...entries];
}

/** Extra content above the entries (e.g. horse name, SRT-005). */
const headerParts = [];
export function registerMenuHeader(render) {
  headerParts.push(render);
}

export function createMainMenuScreen(ctx) {
  const { t } = ctx;
  const list = h(
    'nav',
    { class: 'menu-list', 'aria-label': t('app.title') },
    getMenuEntries()
      .filter((e) => !e.visible || e.visible(ctx))
      .map((e) => {
        // an entry may carry a small mark, e.g. "a horse waits to move in" (rule 53, STA-022b)
        const mark = e.mark?.(ctx) ?? null;
        const marked = mark !== null;
        return h(
          'button',
          {
            class: marked ? 'btn btn-menu has-mark' : 'btn btn-menu',
            type: 'button',
            dataset: { entry: e.id },
            onclick: () => e.onSelect(ctx),
          },
          t(e.labelKey),
          marked
            ? h(
                'span',
                { class: 'menu-mark', dataset: { mark: mark.id } },
                mark.icon(h),
                h('span', { class: 'menu-mark-text' }, t(mark.textKey)),
              )
            : null,
        );
      }),
  );
  const el = h(
    'section',
    { class: 'panel panel-menu' },
    h(
      'header',
      { class: 'menu-header' },
      h('h1', { class: 'game-title' }, t('app.title')),
      h('p', { class: 'game-subtitle' }, t('app.subtitle')),
      headerParts.map((render) => render(ctx)),
    ),
    list,
  );
  return { el, music: true };
}
