// Main menu with an extensible entry list (rules 53, 54).
// Feature areas register entries with registerMenuEntry; the order follows `order`.
import { pendingMoveIns } from '../../application/stable-service.js';
import { newHorseIcon } from './announce-toast.js';
import { h } from './dom.js';

const entries = [];

/**
 * @param {{
 *   id: string,
 *   order: number,
 *   labelKey: string,
 *   onSelect: (ctx) => void,
 *   visible?: (ctx) => boolean,
 * }} entry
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
        // a horse waits to move in: a small mark at the entry "stable" (rule 53, STA-022b)
        const marked = e.id === 'stable' && pendingMoveIns(ctx.store).length > 0;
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
                { class: 'menu-mark', dataset: { mark: 'newHorse' } },
                newHorseIcon(h),
                h('span', { class: 'menu-mark-text' }, t('menu.stableNew')),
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
