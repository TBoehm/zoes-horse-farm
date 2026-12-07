// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { h } from '../../dom.js';
import { createAppearanceEditor } from './appearance-editor.js';

const HORSE = {
  box: 2,
  nameKey: 'horse.default.box2',
  name: null,
  size: 'pony',
  coat: 'palomino',
  marking: 'blaze',
  open: [],
};

function setup({ horse = HORSE, mode = 'edit', views = {} } = {}) {
  const added = [];
  const registered = [];
  const slot = {
    el: document.createElement('div'),
    add: vi.fn((spec) => added.push(spec)),
    register: vi.fn((id, el) => registered.push([id, el])),
    clear: vi.fn(),
  };
  const state = { box: 2, editorMode: mode };
  const send = vi.fn();
  const setCare = vi.fn();
  const careByBox = {};
  const horseViews = { [horse.box]: horse, ...views };
  const deps = {
    box: vi.fn(() => state.box),
    horse: vi.fn(() => horseViews[state.box] ?? null),
    service: {
      renameHorse: vi.fn(() => true),
      setAppearance: vi.fn(),
      horseView: vi.fn((box) => horseViews[box] ?? null),
    },
    scene: {
      horse: vi.fn((box) => {
        if (!horseViews[box]) return null;
        careByBox[box] ??= box === horse.box ? setCare : vi.fn();
        return { setCare: careByBox[box] };
      }),
    },
    flow: { state: () => state, send },
    reconcile: vi.fn(),
    t: (key) => key,
    h,
  };
  const editor = createAppearanceEditor(deps);
  return { editor, slot, deps, added, registered, send, setCare, careByBox, state };
}

const btn = (slot, name, value) =>
  slot.el.querySelector(`.btn-choice[data-name="${name}"][data-value="${value}"]`);

describe('appearance editor (version "edit")', () => {
  it('lists the groups size, coat and marking in this order', () => {
    const { editor, slot } = setup();
    editor.open(slot);
    const names = [...slot.el.querySelectorAll('.choice-group')].map(
      (g) => g.querySelector('.btn-choice').dataset.name,
    );
    expect(names).toEqual(['size', 'coat', 'marking']);
  });

  it('offers horse and pony, seven coats and four markings with stable ids', () => {
    const { editor, slot, registered } = setup();
    editor.open(slot);
    const ids = registered.map(([id]) => id);
    expect(ids.filter((id) => id.startsWith('size-'))).toEqual(['size-horse', 'size-pony']);
    expect(ids.filter((id) => id.startsWith('coat-'))).toHaveLength(7);
    expect(ids.filter((id) => id.startsWith('marking-'))).toHaveLength(4);
  });

  it('preselects the current size, coat and marking and shows the name', () => {
    const { editor, slot } = setup();
    editor.open(slot);
    expect(btn(slot, 'size', 'pony').getAttribute('aria-checked')).toBe('true');
    expect(btn(slot, 'size', 'horse').getAttribute('aria-checked')).toBe('false');
    expect(btn(slot, 'coat', 'palomino').getAttribute('aria-checked')).toBe('true');
    expect(btn(slot, 'marking', 'blaze').getAttribute('aria-checked')).toBe('true');
    expect(slot.el.querySelector('[data-field="horseName"]').value).toBe('horse.default.box2');
  });

  it('creates only "Back", which sends the flow event back', () => {
    const { editor, slot, added, send } = setup();
    editor.open(slot);
    expect(added.map((b) => b.id)).toEqual(['editorBack']);
    expect(added[0].variant).toBe('back');
    added[0].onTap();
    expect(send).toHaveBeenCalledWith({ type: 'back' });
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('saves a size choice at once and reconciles exactly once, nothing else changes', () => {
    const { editor, slot, deps } = setup();
    editor.open(slot);
    btn(slot, 'size', 'horse').click();
    expect(deps.service.setAppearance).toHaveBeenCalledExactlyOnceWith(2, { size: 'horse' });
    expect(deps.reconcile).toHaveBeenCalledTimes(1);
    expect(deps.service.renameHorse).not.toHaveBeenCalled();
  });

  it('saves coat and marking choices on their own', () => {
    const { editor, slot, deps } = setup();
    editor.open(slot);
    btn(slot, 'coat', 'black').click();
    btn(slot, 'marking', 'snip').click();
    expect(deps.service.setAppearance).toHaveBeenNthCalledWith(1, 2, { coat: 'black' });
    expect(deps.service.setAppearance).toHaveBeenNthCalledWith(2, 2, { marking: 'snip' });
  });
});

describe('appearance editor (version "afterMoveIn")', () => {
  it('creates only the green "Next" button, which sends editorDone', () => {
    const { editor, slot, added, send } = setup({ mode: 'afterMoveIn' });
    editor.open(slot);
    expect(added.map((b) => b.id)).toEqual(['editorContinue']);
    expect(added[0].variant).toBe('continue');
    expect(added[0].labelKey).toBe('stable.editor.continue');
    added[0].onTap();
    expect(send).toHaveBeenCalledExactlyOnceWith({ type: 'editorDone' });
  });

  it('still offers all four entries', () => {
    const { editor, slot } = setup({ mode: 'afterMoveIn' });
    editor.open(slot);
    expect(slot.el.querySelector('[data-field="horseName"]')).not.toBeNull();
    expect(slot.el.querySelectorAll('.btn-choice')).toHaveLength(2 + 7 + 4);
  });
});

describe('appearance editor (head target)', () => {
  it('asks the horse to look at the child while open', () => {
    const { editor, slot, setCare } = setup();
    editor.open(slot);
    expect(setCare).toHaveBeenLastCalledWith({ head: 'camera' });
  });

  it('does not touch the head target on a choice: the reconcile keeps it', () => {
    const { editor, slot, setCare } = setup();
    editor.open(slot);
    setCare.mockClear();
    btn(slot, 'size', 'horse').click();
    expect(setCare).not.toHaveBeenCalled();
  });

  it.each([
    ['hungry', ['hunger', 'thirst'], 'manger'],
    ['only thirsty', ['thirst'], 'trough'],
    ['without needs', [], null],
  ])('restores the head target of a %s horse on close', (_name, open, head) => {
    const { editor, slot, setCare } = setup({ horse: { ...HORSE, open } });
    editor.open(slot);
    setCare.mockClear();
    editor.close();
    expect(setCare).toHaveBeenCalledExactlyOnceWith({ head });
  });

  it('restores the target of the opened box even when the screen names another box', () => {
    const other = { ...HORSE, box: 3, open: ['hunger'] };
    const { editor, slot, setCare, careByBox, state } = setup({ views: { 3: other } });
    editor.open(slot);
    state.box = 3;
    careByBox[3] = vi.fn();
    setCare.mockClear();
    editor.close();
    expect(setCare).toHaveBeenCalledExactlyOnceWith({ head: null });
    expect(careByBox[3]).not.toHaveBeenCalled();
  });

  it('does nothing for a box without a horse', () => {
    const { editor, slot, deps, setCare } = setup();
    deps.scene.horse.mockReturnValue(null);
    expect(() => {
      editor.open(slot);
      editor.close();
    }).not.toThrow();
    expect(setCare).not.toHaveBeenCalled();
  });
});

describe('appearance editor (front view of the head)', () => {
  const preview = (slot) => slot.el.querySelector('.head-preview svg');

  it('shows the current coat, marking and size as a head picture', () => {
    const { editor, slot } = setup();
    editor.open(slot);
    expect(preview(slot).dataset).toMatchObject({
      coat: 'palomino',
      marking: 'blaze',
      size: 'pony',
    });
    expect(preview(slot).querySelector('[data-marking-shape="blaze"]')).not.toBeNull();
  });

  it.each(['none', 'star', 'blaze', 'snip'])(
    'shows the marking %s at once after the choice',
    (m) => {
      const { editor, slot } = setup();
      editor.open(slot);
      btn(slot, 'marking', m).click();
      expect(preview(slot).dataset.marking).toBe(m);
      expect(preview(slot).querySelectorAll('[data-marking-shape]')).toHaveLength(
        m === 'none' ? 0 : 1,
      );
    },
  );

  it('follows coat and size choices and keeps the marking', () => {
    const { editor, slot } = setup();
    editor.open(slot);
    btn(slot, 'coat', 'black').click();
    btn(slot, 'size', 'horse').click();
    expect(preview(slot).dataset).toMatchObject({ coat: 'black', size: 'horse', marking: 'blaze' });
  });

  it('is removed with the panel', () => {
    const { editor, slot } = setup();
    editor.open(slot);
    editor.close();
    expect(slot.el.querySelector('.head-preview')).toBeNull();
  });
});

describe('appearance editor (name)', () => {
  const type = (slot, value) => {
    const input = slot.el.querySelector('[data-field="horseName"]');
    input.value = value;
    input.dispatchEvent(new Event('input'));
    return input;
  };

  it('saves a valid name with the default name of the language', () => {
    const { editor, slot, deps } = setup();
    editor.open(slot);
    type(slot, 'Wolke');
    expect(deps.service.renameHorse).toHaveBeenCalledWith(2, 'Wolke', {
      defaultName: 'horse.default.box2',
    });
    expect(deps.reconcile).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['empty', '   '],
    ['too long', 'x'.repeat(17)],
  ])('shows the hint and saves nothing for an %s name', (_name, value) => {
    const { editor, slot, deps } = setup();
    deps.service.renameHorse.mockReturnValue(false);
    editor.open(slot);
    const input = type(slot, value);
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(slot.el.querySelector('.field-hint').hidden).toBe(false);
    expect(deps.reconcile).not.toHaveBeenCalled();
  });
});
