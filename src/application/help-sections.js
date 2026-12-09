// Which sections of the controls help are shown, whether a switch between them is offered, and
// where "Got it" leads, per origin of the help (rule 56, stable rule 37). Pure: the screens only
// render what this says.

export const HELP_SECTIONS = Object.freeze(['ride', 'stable']);
export const HELP_ORIGINS = Object.freeze(['firstStart', 'menu', 'pause', 'stable']);

/** The settings flag that "Got it" sets for each section. */
export const HELP_SEEN_FIELD = Object.freeze({
  ride: 'controlsHelpSeen',
  stable: 'stableHelpSeen',
});

const freeze = (entry) => Object.freeze({ ...entry, sections: Object.freeze(entry.sections) });

const BY_ORIGIN = Object.freeze({
  firstStart: freeze({
    sections: ['ride'],
    initial: 'ride',
    toggle: false,
    done: 'startSequence',
  }),
  menu: freeze({ sections: ['ride', 'stable'], initial: 'ride', toggle: true, done: 'menu' }),
  pause: freeze({ sections: ['ride'], initial: 'ride', toggle: false, done: 'pause' }),
  stable: freeze({
    sections: ['stable'],
    initial: 'stable',
    toggle: false,
    done: 'stableFlow',
  }),
});

/**
 * @param {string} origin one of HELP_ORIGINS; anything else behaves like the first start
 * @returns {{ sections: readonly string[], initial: string, toggle: boolean,
 *   done: 'startSequence'|'menu'|'pause'|'stableFlow' }}
 */
export function helpSectionsFor(origin) {
  return Object.hasOwn(BY_ORIGIN, origin) ? BY_ORIGIN[origin] : BY_ORIGIN.firstStart;
}
