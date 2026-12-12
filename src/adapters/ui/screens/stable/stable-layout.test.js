import { describe, expect, it } from 'vitest';
import { BOX_COUNT } from '../../../../domain/stable/boxes.js';
import { closePoints, closeShot, projectToView } from '../../../view3d/stable/stable-camera.js';
import {
  ACTION_IDS,
  BUTTON,
  BUTTON_LARGE,
  cellSize,
  distance,
  GAP,
  overlaps,
  SELECTION_CELLS,
  SMALL,
  stableLayout,
} from './stable-layout.js';

const SIZES = [
  [568, 320],
  [667, 375],
  [1024, 768],
  [1024, 670],
  [900, 650],
  [650, 900],
  [768, 1024],
  [1280, 800],
  [1920, 1080],
];
const VIEWS = ['aisle', 'close', 'selection', 'editor', 'rideChoice', 'moveIn', 'help'];
const area = (r) => r.width * r.height;
const inside = (r, w, h) => r.x >= 0 && r.y >= 0 && r.x + r.width <= w && r.y + r.height <= h;
const make = (width, height, view) => stableLayout({ width, height, view });

describe('stableLayout: the close view', () => {
  it('the cells are 64 px, and 80 px from a window of 650 x 900 (tablet, either orientation)', () => {
    expect(cellSize({ width: 568, height: 320 })).toBe(BUTTON);
    expect(cellSize({ width: 1280, height: 600 })).toBe(BUTTON);
    expect(cellSize({ width: 1024, height: 768 })).toBe(BUTTON_LARGE);
    // a landscape tablet in a browser with its bars (an iPad shows about 670 to 700 px of height)
    expect(cellSize({ width: 1024, height: 670 })).toBe(BUTTON_LARGE);
    expect(cellSize({ width: 900, height: 650 })).toBe(BUTTON_LARGE);
    expect(cellSize({ width: 670, height: 1024 })).toBe(BUTTON_LARGE);
    // a phone, or a window that is short or narrow on both sides, keeps the small cells
    expect(cellSize({ width: 1024, height: 649 })).toBe(BUTTON);
    expect(cellSize({ width: 899, height: 650 })).toBe(BUTTON);
    expect(cellSize({ width: 800, height: 700 })).toBe(BUTTON);
    expect(make(1024, 768, 'close').actions.feed.width).toBe(BUTTON_LARGE);
    expect(make(1024, 768, 'selection').cells[0].height).toBe(BUTTON_LARGE);
    expect(make(568, 320, 'close').actions.feed.width).toBe(BUTTON);
  });

  it('the row of need symbols is 28 px high from 800 px width and stays above the free area', () => {
    expect(make(667, 375, 'close').needs.height).toBe(22);
    for (const [w, h] of [
      [1024, 768],
      [1280, 800],
      [1920, 1080],
    ]) {
      const layout = make(w, h, 'close');
      expect(layout.needs.height).toBe(28);
      expect(layout.needs.y + layout.needs.height).toBeLessThanOrEqual(layout.free.y);
    }
  });

  it.each(SIZES)(
    '%i x %i: eight buttons and Ride of at least 64 x 64 with a gap of at least 8',
    (w, h) => {
      const layout = make(w, h, 'close');
      expect(Object.keys(layout.actions)).toEqual(ACTION_IDS);
      for (const id of ACTION_IDS) {
        expect(layout.actions[id].width, id).toBeGreaterThanOrEqual(BUTTON);
        expect(layout.actions[id].height, id).toBeGreaterThanOrEqual(BUTTON);
      }
      for (let i = 0; i < ACTION_IDS.length; i += 1) {
        for (let j = i + 1; j < ACTION_IDS.length; j += 1) {
          const gap = distance(layout.actions[ACTION_IDS[i]], layout.actions[ACTION_IDS[j]]);
          expect(gap, `${ACTION_IDS[i]} ${ACTION_IDS[j]}`).toBeGreaterThanOrEqual(GAP);
        }
      }
    },
  );

  it.each(SIZES)('%i x %i: "Ride" is the biggest button', (w, h) => {
    const { actions } = make(w, h, 'close');
    for (const id of ACTION_IDS.filter((x) => x !== 'ride')) {
      expect(area(actions.ride), id).toBeGreaterThan(area(actions[id]));
    }
  });

  it.each(SIZES)('%i x %i: back and arrows are at least 44 x 44, the place of "?" too', (w, h) => {
    const layout = make(w, h, 'close');
    for (const r of [layout.back, layout.prev, layout.next, layout.help]) {
      expect(r.width).toBeGreaterThanOrEqual(SMALL);
      expect(r.height).toBeGreaterThanOrEqual(SMALL);
    }
  });

  it('568 x 320: three columns of three cells at the right (the eighth button of STA-033b)', () => {
    const layout = make(568, 320, 'close');
    expect(layout.orientation).toBe('columns');
    expect(layout.strip.width).toBe(3 * BUTTON + 2 * GAP);
    expect(layout.strip.height).toBe(3 * BUTTON + 2 * GAP);
    expect(layout.strip.x + layout.strip.width).toBeLessThan(568);
  });

  it('the buttons stand in one strip where it fits, in two rows or columns where it does not', () => {
    const thickness = (layout) => Math.min(layout.strip.width, layout.strip.height);
    expect(thickness(make(568, 320, 'close'))).toBe(3 * BUTTON + 2 * GAP);
    expect(thickness(make(667, 375, 'close'))).toBe(2 * BUTTON + GAP);
    expect(thickness(make(1280, 800, 'close'))).toBe(BUTTON_LARGE);
    // nine cells no longer fit one column of 64 px in 600 px of height (STA-033b): two columns
    expect(thickness(make(1280, 600, 'close'))).toBe(2 * BUTTON + GAP);
  });

  it.each(SIZES)('%i x %i: nothing overlaps, everything lies in the window', (w, h) => {
    const layout = make(w, h, 'close');
    const parts = [...layout.buttons.map((b) => b.rect), layout.help];
    for (const r of [...parts, layout.name, layout.needs, layout.bar])
      expect(inside(r, w, h)).toBe(true);
    for (let i = 0; i < parts.length; i += 1) {
      for (let j = i + 1; j < parts.length; j += 1) {
        expect(overlaps(parts[i], parts[j]), `${i} ${j}`).toBe(false);
      }
    }
    // name and needs do not touch the buttons of the bar
    for (const b of [layout.back, layout.prev, layout.next, layout.help]) {
      expect(overlaps(layout.name, b)).toBe(false);
      expect(overlaps(layout.needs, b)).toBe(false);
    }
  });

  it.each(SIZES)('%i x %i: the free area lies below the bar and next to the strip', (w, h) => {
    const layout = make(w, h, 'close');
    expect(layout.free.y).toBeGreaterThanOrEqual(layout.bar.y + layout.bar.height);
    expect(overlaps(layout.free, layout.strip)).toBe(false);
    expect(overlaps(layout.free, layout.bar)).toBe(false);
    expect(inside(layout.free, w, h)).toBe(true);
    expect(layout.free.viewWidth).toBe(w);
    expect(layout.free.viewHeight).toBe(h);
  });

  it.each(SIZES)(
    '%i x %i: the place of the "?" button is free (44 x 44, no other button)',
    (w, h) => {
      const layout = make(w, h, 'close');
      expect(layout.help.width).toBeGreaterThanOrEqual(44);
      for (const b of layout.buttons) expect(overlaps(layout.help, b.rect), b.id).toBe(false);
    },
  );

  it('the frame-rate display lies in the free area and touches no button, in every view', () => {
    for (const [w, h] of SIZES) {
      for (const view of VIEWS) {
        const layout = make(w, h, view);
        expect(inside(layout.fps, w, h)).toBe(true);
        expect(overlaps(layout.fps, layout.free)).toBe(true);
        for (const b of layout.buttons) expect(overlaps(layout.fps, b.rect), b.id).toBe(false);
      }
    }
  });
});

describe('stableLayout: the aisle', () => {
  it.each(SIZES)('%i x %i: back, name, arrows and the place of "?" in one bar', (w, h) => {
    const layout = make(w, h, 'aisle');
    expect(layout.actions).toBeNull();
    expect(layout.strip).toBeNull();
    expect(layout.buttons.map((b) => b.id)).toEqual(['back', 'pastureOpen', 'prev', 'next']);
    for (const b of layout.buttons) expect(b.rect.width).toBeGreaterThanOrEqual(SMALL);
    expect(layout.help.x + layout.help.width).toBeLessThanOrEqual(w);
    expect(layout.name.width).toBeGreaterThan(100);
  });
});

describe('stableLayout: an open selection (computed only)', () => {
  it.each(SIZES)('%i x %i: six cells of at least 64 x 64 and back; no arrows, no "?"', (w, h) => {
    const layout = make(w, h, 'selection');
    expect(layout.cells).toHaveLength(SELECTION_CELLS);
    expect(layout.prev).toBeNull();
    expect(layout.next).toBeNull();
    expect(layout.help).toBeNull();
    expect(layout.back.width).toBeGreaterThanOrEqual(SMALL);
    for (const c of layout.cells) {
      expect(c.width).toBeGreaterThanOrEqual(BUTTON);
      expect(c.height).toBeGreaterThanOrEqual(BUTTON);
      expect(inside(c, w, h)).toBe(true);
      expect(overlaps(c, layout.free)).toBe(false);
      expect(overlaps(c, layout.back)).toBe(false);
    }
    for (let i = 0; i < layout.cells.length; i += 1) {
      for (let j = i + 1; j < layout.cells.length; j += 1) {
        expect(distance(layout.cells[i], layout.cells[j])).toBeGreaterThanOrEqual(GAP);
      }
    }
  });

  it('568 x 320: the six cells and back fit without touching the free area', () => {
    const layout = make(568, 320, 'selection');
    expect(layout.orientation).toBe('columns');
    // the selection keeps two columns although the close view needs three (STA-033b)
    expect(layout.free.width).toBe(416);
    expect(layout.free.height).toBe(260);
  });
});

describe('stableLayout: an open groom selection with the walk round the horse (STA-031)', () => {
  const orbit = (w, h) => stableLayout({ width: w, height: h, view: 'selection', orbit: true });

  it.each(SIZES)('%i x %i: two orbit buttons of at least 44 x 44 at the arrow places', (w, h) => {
    const layout = orbit(w, h);
    const close = make(w, h, 'close');
    expect(layout.prev).toBeNull();
    expect(layout.next).toBeNull();
    expect(layout.orbitLeft.width).toBeGreaterThanOrEqual(44);
    expect(layout.orbitLeft.height).toBeGreaterThanOrEqual(44);
    expect(layout.orbitRight.width).toBeGreaterThanOrEqual(44);
    expect(layout.orbitRight.height).toBeGreaterThanOrEqual(44);
    expect(layout.orbitLeft.y).toBe(close.prev.y);
    expect(layout.orbitRight.y).toBe(close.next.y);
    expect(inside(layout.orbitLeft, w, h)).toBe(true);
    expect(inside(layout.orbitRight, w, h)).toBe(true);
    expect(overlaps(layout.orbitLeft, layout.orbitRight)).toBe(false);
    expect(overlaps(layout.orbitLeft, layout.back)).toBe(false);
    expect(overlaps(layout.orbitLeft, layout.free)).toBe(false);
    expect(overlaps(layout.orbitRight, layout.free)).toBe(false);
    expect(layout.name.width).toBeGreaterThan(60);
    expect(layout.buttons.map((b) => b.id)).toEqual(['back', 'orbitLeft', 'orbitRight']);
  });

  it.each(SIZES)(
    '%i x %i: the free area is the one of the selection, 44 px wide at least',
    (w, h) => {
      const plain = make(w, h, 'selection');
      const layout = orbit(w, h);
      expect(layout.free).toEqual(plain.free);
      expect(layout.free.width).toBeGreaterThanOrEqual(44);
      expect(layout.cells).toEqual(plain.cells);
    },
  );

  it('without the option there are no orbit buttons in any view', () => {
    for (const view of VIEWS) {
      const layout = make(1024, 768, view);
      expect(layout.orbitLeft, view).toBeNull();
      expect(layout.orbitRight, view).toBeNull();
    }
  });
});

describe('stableLayout: the other views', () => {
  it('rideChoice: only back in the bar, the strip is the place of the file', () => {
    const layout = make(568, 320, 'rideChoice');
    expect(layout.buttons.map((b) => b.id)).toEqual(['back']);
    expect(layout.prev).toBeNull();
    expect(layout.help).toBeNull();
    expect(layout.name.width).toBeGreaterThan(0);
    expect(layout.slot).toEqual(layout.strip);
  });

  // STA-030 rule 36: the pieces and "Next" are at least 64 px, down to 568x320
  it.each([...SIZES, [568, 320], [1280, 600]])(
    '%i x %i: tackUp and leadOut keep a 64 px strip',
    (w, h) => {
      for (const view of ['tackUp', 'leadOut']) {
        const layout = make(w, h, view);
        expect(layout.buttons.map((b) => b.id)).toEqual(['back']);
        expect(layout.strip.width).toBeGreaterThanOrEqual(64);
        expect(layout.strip.height).toBeGreaterThanOrEqual(64);
        expect(inside(layout.strip, w, h)).toBe(true);
        expect(layout.free.width).toBeGreaterThan(100);
      }
    },
  );

  // STA-021#2: the two choice buttons never lie on the spot of the "Ride" button of the close view,
  // so that a second tap on the same place cannot start a mode by mistake.
  it.each([...SIZES, [1280, 600], [800, 1280]])(
    '%i x %i: the place of the ride choice keeps away from the old "Ride" button',
    (w, h) => {
      const close = make(w, h, 'close');
      const choice = make(w, h, 'rideChoice');
      expect(overlaps(choice.slot, close.actions.ride)).toBe(false);
      expect(distance(choice.slot, close.actions.ride)).toBeGreaterThanOrEqual(GAP);
      expect(choice.slot.width).toBeGreaterThanOrEqual(cellSize({ width: w, height: h }));
      expect(choice.slot.height).toBeGreaterThanOrEqual(cellSize({ width: w, height: h }));
      expect(inside(choice.slot, w, h)).toBe(true);
    },
  );

  it('editor: the panel at the left is 40 % wide (240 to 420), the free area at the right', () => {
    expect(make(568, 320, 'editor').slot.width).toBe(240);
    expect(make(1000, 600, 'editor').slot.width).toBe(400);
    expect(make(1920, 1080, 'editor').slot.width).toBe(420);
    for (const [w, h] of SIZES) {
      const layout = make(w, h, 'editor');
      expect(layout.buttons).toEqual([]);
      expect(overlaps(layout.slot, layout.free)).toBe(false);
      expect(layout.free.width).toBeGreaterThan(100);
      expect(inside(layout.slot, w, h)).toBe(true);
      expect(inside(layout.free, w, h)).toBe(true);
    }
  });

  it('moveIn: no buttons, the text place sits at the bottom in the middle', () => {
    const layout = make(568, 320, 'moveIn');
    expect(layout.buttons).toEqual([]);
    expect(layout.slot.x + layout.slot.width / 2).toBeCloseTo(284, 0);
    expect(layout.slot.y + layout.slot.height).toBeLessThanOrEqual(320);
  });

  it('help: no buttons, the place covers the whole window', () => {
    const layout = make(800, 600, 'help');
    expect(layout.buttons).toEqual([]);
    expect(layout.slot).toEqual({ x: 0, y: 0, width: 800, height: 600 });
  });

  it('throws for an unknown view', () => {
    expect(() => make(568, 320, 'nope')).toThrow(/nope/);
  });

  it.each(VIEWS)('%s: every size gives rects inside the window', (view) => {
    for (const [w, h] of SIZES) {
      const layout = make(w, h, view);
      for (const b of layout.buttons) expect(inside(b.rect, w, h), `${w}x${h} ${b.id}`).toBe(true);
      if (layout.slot) expect(inside(layout.slot, w, h)).toBe(true);
    }
  });
});

// STA-016a task 6: the real close shot of the camera (STA-013a) with the free area of this layout
// puts horse, mouth region, manger, trough and floor into the free area, so that no button, no bar,
// no name and no need symbol covers them.
describe('stableLayout + closeShot: nothing covers the horse, manger, trough or floor', () => {
  const projectAll = (layout, box, size) => {
    const pose = closeShot(null, box, size, layout.free);
    const view = { viewWidth: layout.width, viewHeight: layout.height };
    return closePoints(box, size).map((p) => projectToView(pose, p, view));
  };
  const covered = (layout) =>
    [
      ...layout.buttons.map((b) => b.rect),
      layout.bar,
      layout.name,
      layout.needs,
      layout.help,
      ...layout.cells,
      layout.strip,
    ].filter(Boolean);

  const CASES = [
    [568, 320, 'close'],
    [568, 320, 'selection'],
    [568, 320, 'rideChoice'],
    [568, 320, 'tackUp'],
    [568, 320, 'leadOut'],
    [568, 320, 'editor'],
    [667, 375, 'close'],
    [1024, 768, 'close'],
    [1024, 768, 'selection'],
    [1280, 800, 'close'],
    [1280, 800, 'selection'],
    [1280, 800, 'editor'],
  ];

  it.each(CASES)(
    '%i x %i %s: all points lie in the free area and outside every button',
    (w, h, view) => {
      const layout = make(w, h, view);
      for (let box = 1; box <= BOX_COUNT; box += 1) {
        for (const size of ['horse', 'pony']) {
          for (const p of projectAll(layout, box, size)) {
            const tag = `box ${box} ${size}`;
            expect(p, tag).not.toBeNull();
            expect(p.x, tag).toBeGreaterThanOrEqual(layout.free.x);
            expect(p.x, tag).toBeLessThanOrEqual(layout.free.x + layout.free.width);
            expect(p.y, tag).toBeGreaterThanOrEqual(layout.free.y);
            expect(p.y, tag).toBeLessThanOrEqual(layout.free.y + layout.free.height);
            for (const r of covered(layout)) {
              const hit = p.x >= r.x && p.x <= r.x + r.width && p.y >= r.y && p.y <= r.y + r.height;
              expect(hit, `${tag} at ${Math.round(p.x)},${Math.round(p.y)}`).toBe(false);
            }
          }
        }
      }
    },
  );

  it('568 x 320: the margin to the edge of the free area is at least 10 px', () => {
    const layout = make(568, 320, 'close');
    let worst = Infinity;
    for (let box = 1; box <= BOX_COUNT; box += 1) {
      for (const size of ['horse', 'pony']) {
        for (const p of projectAll(layout, box, size)) {
          worst = Math.min(
            worst,
            p.x - layout.free.x,
            layout.free.x + layout.free.width - p.x,
            p.y - layout.free.y,
            layout.free.y + layout.free.height - p.y,
          );
        }
      }
    }
    expect(worst).toBeGreaterThanOrEqual(10);
  });
});

describe('stableLayout: the aisle with the pasture (STA-033b)', () => {
  const aisle = (w, h, outside = false) =>
    stableLayout({ width: w, height: h, view: 'aisle', outside });

  it.each(SIZES)(
    '%i x %i: "Pasture" is at least 44 x 44, left of the arrows, clear of back and name',
    (w, h) => {
      const layout = aisle(w, h);
      const { pastureOpen: p } = layout;
      expect(p.width).toBeGreaterThanOrEqual(SMALL);
      expect(p.height).toBeGreaterThanOrEqual(SMALL);
      expect(p.x + p.width + GAP).toBeLessThanOrEqual(layout.prev.x);
      expect(p.x).toBeGreaterThanOrEqual(layout.back.x + layout.back.width + GAP);
      expect(inside(p, w, h)).toBe(true);
      expect(layout.bringIn).toBeNull();
    },
  );

  it.each(SIZES)(
    '%i x %i: "Bring in" stands at the bottom, at least a cell, only for a horse outside',
    (w, h) => {
      const layout = aisle(w, h, true);
      const r = layout.bringIn;
      expect(r.width).toBeGreaterThanOrEqual(cellSize({ width: w, height: h }));
      expect(r.height).toBe(cellSize({ width: w, height: h }));
      expect(inside(r, w, h)).toBe(true);
      expect(overlaps(r, layout.pastureOpen)).toBe(false);
      expect(layout.buttons.map((b) => b.id)).toContain('bringIn');
      expect(aisle(w, h).buttons.map((b) => b.id)).not.toContain('bringIn');
    },
  );
});

describe('stableLayout: the view of the pasture (STA-033b)', () => {
  it.each(SIZES)(
    '%i x %i: eight name buttons of at least a cell in at most two rows, in the lower third',
    (w, h) => {
      const layout = make(w, h, 'pasture');
      const cell = cellSize({ width: w, height: h });
      expect(layout.cells).toHaveLength(8);
      for (const c of layout.cells) {
        expect(c.width).toBeGreaterThanOrEqual(cell);
        expect(c.height).toBeGreaterThanOrEqual(cell);
        expect(inside(c, w, h)).toBe(true);
        expect(overlaps(c, layout.free)).toBe(false);
        expect(c.y + c.height).toBeGreaterThan((h * 2) / 3);
      }
      expect(new Set(layout.cells.map((c) => c.y)).size).toBeLessThanOrEqual(2);
      for (let i = 0; i < layout.cells.length; i += 1) {
        for (let j = i + 1; j < layout.cells.length; j += 1) {
          expect(overlaps(layout.cells[i], layout.cells[j])).toBe(false);
          expect(distance(layout.cells[i], layout.cells[j])).toBeGreaterThanOrEqual(4);
        }
      }
    },
  );

  it.each(SIZES)(
    '%i x %i: back and the "?" button are in the bar, the whole window above the strip is free',
    (w, h) => {
      const layout = make(w, h, 'pasture');
      expect(layout.buttons.map((b) => b.id)).toEqual(['back']);
      expect(layout.help.width).toBeGreaterThanOrEqual(SMALL);
      expect(layout.help.height).toBeGreaterThanOrEqual(SMALL);
      expect(inside(layout.help, w, h)).toBe(true);
      expect(overlaps(layout.help, layout.back)).toBe(false);
      expect(layout.free.x).toBe(0);
      expect(layout.free.width).toBe(w);
      expect(layout.free.y + layout.free.height).toBeLessThan(layout.strip.y);
      expect(layout.free.height).toBeGreaterThan(h / 2 - 40);
      expect(overlaps(layout.back, layout.free)).toBe(false);
      expect(overlaps(layout.help, layout.free)).toBe(false);
    },
  );

  it('568 x 320: one row of eight with a gap of 4 px, tablets: one row with the large cells', () => {
    const phone = make(568, 320, 'pasture');
    expect(new Set(phone.cells.map((c) => c.y)).size).toBe(1);
    expect(phone.cells[1].x - (phone.cells[0].x + phone.cells[0].width)).toBe(4);
    const tablet = make(1024, 768, 'pasture');
    expect(tablet.cells[0].width).toBe(BUTTON_LARGE);
    expect(new Set(tablet.cells.map((c) => c.y)).size).toBe(1);
  });

  it('a narrow window uses two rows of four', () => {
    const layout = make(360, 640, 'pasture');
    expect(new Set(layout.cells.map((c) => c.y)).size).toBe(2);
    expect(layout.cells.filter((c) => c.y === layout.cells[0].y)).toHaveLength(4);
  });
});
