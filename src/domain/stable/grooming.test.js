import { describe, expect, it } from 'vitest';
import { TUNING } from '../sim/tuning.js';
import { BODY_TOOLS, SPOTS, TOOL_SPOTS, TOOLS } from './grooming.js';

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
