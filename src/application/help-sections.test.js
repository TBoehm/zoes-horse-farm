import { describe, expect, it } from 'vitest';
import { HELP_ORIGINS, HELP_SEEN_FIELD, HELP_SECTIONS, helpSectionsFor } from './help-sections.js';

describe('help sections', () => {
  it('names the sections and origins', () => {
    expect(HELP_SECTIONS).toEqual(['ride', 'stable']);
    expect(HELP_ORIGINS).toEqual(['firstStart', 'menu', 'pause', 'stable']);
  });

  it('first start: only riding, no switch, continues with the start sequence', () => {
    expect(helpSectionsFor('firstStart')).toEqual({
      sections: ['ride'],
      initial: 'ride',
      toggle: false,
      done: 'startSequence',
    });
  });

  it('main menu: both sections, riding first, a switch, back to the menu', () => {
    expect(helpSectionsFor('menu')).toEqual({
      sections: ['ride', 'stable'],
      initial: 'ride',
      toggle: true,
      done: 'menu',
    });
  });

  it('pause menu: only riding, no switch, back to the pause', () => {
    expect(helpSectionsFor('pause')).toEqual({
      sections: ['ride'],
      initial: 'ride',
      toggle: false,
      done: 'pause',
    });
  });

  it('stable: only the stable section, no switch, back into the stable flow', () => {
    expect(helpSectionsFor('stable')).toEqual({
      sections: ['stable'],
      initial: 'stable',
      toggle: false,
      done: 'stableFlow',
    });
  });

  it('an unknown origin behaves like the first start', () => {
    expect(helpSectionsFor('nowhere')).toEqual(helpSectionsFor('firstStart'));
    expect(helpSectionsFor(undefined)).toEqual(helpSectionsFor('firstStart'));
  });

  it('results are frozen', () => {
    for (const origin of [...HELP_ORIGINS, 'unknown']) {
      const result = helpSectionsFor(origin);
      expect(Object.isFrozen(result)).toBe(true);
      expect(Object.isFrozen(result.sections)).toBe(true);
    }
  });

  it('each section has its own seen flag', () => {
    expect(HELP_SEEN_FIELD).toEqual({ ride: 'controlsHelpSeen', stable: 'stableHelpSeen' });
    expect(Object.isFrozen(HELP_SEEN_FIELD)).toBe(true);
  });
});
