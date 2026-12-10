import { describe, expect, it } from 'vitest';
import { TUNING } from '../sim/tuning.js';
import {
  BODY_TOOLS,
  openSpots,
  SPOTS,
  spotDirt,
  spotDone,
  suggestedTool,
  TOOL_SPOTS,
  toolDone,
  TOOLS,
} from './grooming.js';

describe('grooming data', () => {
  it('has the six tools in the suggested order', () => {
    expect(TOOLS).toEqual(['curry', 'dandy', 'body', 'sponge', 'comb', 'hoofPick']);
  });

  it('has the 14 body spots, unique', () => {
    expect(SPOTS).toEqual([
      'neckShoulder',
      'backBelly',
      'croup',
      'legFL',
      'legFR',
      'legHL',
      'legHR',
      'head',
      'mane',
      'tail',
      'hoofFL',
      'hoofFR',
      'hoofHL',
      'hoofHR',
    ]);
    expect(new Set(SPOTS).size).toBe(14);
  });

  it('assigns spots to tools (17 pairs), keys equal TOOLS', () => {
    expect(TOOL_SPOTS).toEqual({
      curry: ['neckShoulder', 'backBelly', 'croup'],
      dandy: ['legFL', 'legFR', 'legHL', 'legHR'],
      body: ['neckShoulder', 'backBelly', 'croup'],
      sponge: ['head'],
      comb: ['mane', 'tail'],
      hoofPick: ['hoofFL', 'hoofFR', 'hoofHL', 'hoofHR'],
    });
    expect(Object.keys(TOOL_SPOTS)).toEqual(TOOLS);
    const pairs = Object.values(TOOL_SPOTS).reduce((sum, spots) => sum + spots.length, 0);
    expect(pairs).toBe(17);
  });

  it('every spot belongs to at least one tool and only known spots are used', () => {
    const used = new Set(Object.values(TOOL_SPOTS).flat());
    for (const spot of SPOTS) expect(used.has(spot), spot).toBe(true);
    for (const spot of used) expect(SPOTS).toContain(spot);
  });

  it('the blanket comes off with curry comb and body brush, the tools of the body spots', () => {
    expect(BODY_TOOLS).toEqual(['curry', 'body']);
    const bodySpots = ['neckShoulder', 'backBelly', 'croup'];
    const toolsOfBody = TOOLS.filter((tool) =>
      TOOL_SPOTS[tool].some((spot) => bodySpots.includes(spot)),
    );
    expect(BODY_TOOLS).toEqual(toolsOfBody);
  });

  it('is frozen, also nested', () => {
    for (const list of [TOOLS, SPOTS, BODY_TOOLS]) expect(Object.isFrozen(list)).toBe(true);
    expect(Object.isFrozen(TOOL_SPOTS)).toBe(true);
    for (const spots of Object.values(TOOL_SPOTS)) expect(Object.isFrozen(spots)).toBe(true);
  });

  it('grooming by tapping takes less than a minute (rule 19: 17 pairs x strokes x stroke time)', () => {
    const pairs = Object.values(TOOL_SPOTS).reduce((sum, spots) => sum + spots.length, 0);
    const seconds = pairs * TUNING.stable.strokesPerSpot * TUNING.stable.autoStrokeS;
    expect(seconds).toBeLessThan(60);
  });
});

// Progress helpers: strokes per tool and spot, a full-form state starts with all zeros.
const progress = (fill = () => 0) =>
  Object.fromEntries(
    TOOLS.map((tool) => [
      tool,
      Object.fromEntries(TOOL_SPOTS[tool].map((s) => [s, fill(tool, s)])),
    ]),
  );
const doneTools = (...tools) => progress((tool) => (tools.includes(tool) ? 3 : 0));

describe('spotDone', () => {
  it('is true only after the third stroke', () => {
    const g = progress();
    expect(spotDone(g, 'curry', 'neckShoulder')).toBe(false);
    g.curry.neckShoulder = 2;
    expect(spotDone(g, 'curry', 'neckShoulder')).toBe(false);
    g.curry.neckShoulder = 3;
    expect(spotDone(g, 'curry', 'neckShoulder')).toBe(true);
  });

  it('is true for every pair when the grooming is clean (null)', () => {
    for (const tool of TOOLS) {
      for (const spot of TOOL_SPOTS[tool]) expect(spotDone(null, tool, spot)).toBe(true);
    }
  });

  it('reads missing entries as 0 strokes and values above the limit as done', () => {
    expect(spotDone({}, 'curry', 'croup')).toBe(false);
    expect(spotDone({ curry: {} }, 'curry', 'croup')).toBe(false);
    expect(spotDone({ curry: { croup: 'x' } }, 'curry', 'croup')).toBe(false);
    expect(spotDone({ curry: { croup: 99 } }, 'curry', 'croup')).toBe(true);
  });

  it('is false for an unknown tool and for a pair outside TOOL_SPOTS, even when clean', () => {
    expect(spotDone(null, 'brush', 'head')).toBe(false);
    expect(spotDone(null, 'curry', 'head')).toBe(false);
    expect(
      spotDone(
        progress(() => 3),
        'curry',
        'head',
      ),
    ).toBe(false);
  });

  it('honours strokesPerSpot 1 and 2', () => {
    const g = { curry: { croup: 1 } };
    expect(spotDone(g, 'curry', 'croup', 1)).toBe(true);
    expect(spotDone(g, 'curry', 'croup', 2)).toBe(false);
  });
});

describe('toolDone', () => {
  it('is true exactly when all spots of the tool are done', () => {
    expect(toolDone(progress(), 'sponge')).toBe(false);
    const g = progress();
    g.sponge.head = 3;
    expect(toolDone(g, 'sponge')).toBe(true);
    expect(toolDone(g, 'comb')).toBe(false);
    g.comb.mane = 3;
    expect(toolDone(g, 'comb')).toBe(false);
    g.comb.tail = 3;
    expect(toolDone(g, 'comb')).toBe(true);
  });

  it('is true for every tool when the grooming is clean (null)', () => {
    for (const tool of TOOLS) expect(toolDone(null, tool)).toBe(true);
  });

  it('is false for an unknown tool and respects strokesPerSpot', () => {
    expect(toolDone(null, 'brush')).toBe(false);
    expect(toolDone(doneTools('sponge'), 'sponge', 3)).toBe(true);
    expect(toolDone({ sponge: { head: 2 } }, 'sponge', 2)).toBe(true);
    expect(toolDone({ sponge: { head: 2 } }, 'sponge', 3)).toBe(false);
  });
});

describe('suggestedTool', () => {
  it('starts with curry on a fresh state', () => {
    expect(suggestedTool(progress())).toBe('curry');
  });

  it('follows the tool order as tools get done', () => {
    const order = [];
    const done = [];
    for (let i = 0; i < TOOLS.length; i++) {
      order.push(suggestedTool(doneTools(...done)));
      done.push(TOOLS[i]);
    }
    expect(order).toEqual(TOOLS);
  });

  it('skips done tools but returns to earlier open ones', () => {
    expect(suggestedTool(doneTools('dandy', 'hoofPick'))).toBe('curry');
    expect(suggestedTool(doneTools('curry', 'dandy', 'hoofPick'))).toBe('body');
  });

  it('is null for clean (null) and for complete progress', () => {
    expect(suggestedTool(null)).toBeNull();
    expect(suggestedTool(progress(() => 3))).toBeNull();
    expect(
      suggestedTool(
        progress(() => 1),
        1,
      ),
    ).toBeNull();
  });
});

describe('spotDirt', () => {
  it('is 1 for every spot on a fresh state and 0 for null', () => {
    for (const spot of SPOTS) {
      expect(spotDirt(progress(), spot)).toBe(1);
      expect(spotDirt(null, spot)).toBe(0);
    }
  });

  it('falls in thirds for a spot with one tool', () => {
    const g = progress();
    const values = [];
    for (let strokes = 1; strokes <= 3; strokes++) {
      g.sponge.head = strokes;
      values.push(spotDirt(g, 'head'));
    }
    expect(values[0]).toBeCloseTo(2 / 3);
    expect(values[1]).toBeCloseTo(1 / 3);
    expect(values[2]).toBe(0);
  });

  it('falls in sixths for a body spot and reaches 0 only when both tools are done', () => {
    const g = progress();
    g.curry.neckShoulder = 3;
    expect(spotDirt(g, 'neckShoulder')).toBeCloseTo(0.5);
    g.body.neckShoulder = 2;
    expect(spotDirt(g, 'neckShoulder')).toBeCloseTo(1 / 6);
    g.body.neckShoulder = 3;
    expect(spotDirt(g, 'neckShoulder')).toBe(0);
  });

  it('caps strokes above the limit and is 0 for an unknown spot', () => {
    expect(spotDirt({ sponge: { head: 99 } }, 'head')).toBe(0);
    expect(spotDirt(progress(), 'wing')).toBe(0);
  });

  it('honours strokesPerSpot 1 and 2', () => {
    expect(spotDirt({ sponge: { head: 1 } }, 'head', 2)).toBeCloseTo(0.5);
    expect(spotDirt({ sponge: { head: 1 } }, 'head', 1)).toBe(0);
  });
});

describe('openSpots', () => {
  it('lists the spots of the tool that are not done yet, in the order of TOOL_SPOTS', () => {
    const g = progress();
    expect(openSpots(g, 'dandy')).toEqual(['legFL', 'legFR', 'legHL', 'legHR']);
    g.dandy.legFL = 3;
    g.dandy.legHL = 3;
    g.dandy.legHR = 2;
    expect(openSpots(g, 'dandy')).toEqual(['legFR', 'legHR']);
  });

  it('is empty when the tool is done, when clean (null) and for an unknown tool', () => {
    const g = progress();
    for (const spot of TOOL_SPOTS.dandy) g.dandy[spot] = 3;
    expect(openSpots(g, 'dandy')).toEqual([]);
    expect(openSpots(null, 'dandy')).toEqual([]);
    expect(openSpots(progress(), 'whip')).toEqual([]);
  });

  it('agrees with toolDone and honours strokesPerSpot', () => {
    expect(openSpots({ dandy: { legFL: 1, legFR: 1, legHL: 1, legHR: 1 } }, 'dandy', 1)).toEqual(
      [],
    );
    const g = { dandy: { legFL: 1, legFR: 0, legHL: 1, legHR: 1 } };
    expect(openSpots(g, 'dandy', 1)).toEqual(['legFR']);
    expect(toolDone(g, 'dandy', 1)).toBe(false);
  });
});
