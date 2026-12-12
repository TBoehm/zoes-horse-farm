import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { COATS, MARKINGS, SIZES } from '../../../domain/horse/appearance.js';
import { BOXES } from '../../../domain/stable/boxes.js';
import { cleanName } from '../../../domain/horse/horse-name.js';
import { STRING_AREAS } from './index.js';
import strings from './stable.js';

const all = (lang) => Object.assign({}, ...STRING_AREAS.map((a) => a[lang]));

describe('stable texts (STA-001)', () => {
  it('de and en have the same keys', () => {
    expect(Object.keys(strings.en).sort()).toEqual(Object.keys(strings.de).sort());
  });

  it('has the 11 texts of this step', () => {
    expect(Object.keys(strings.de)).toEqual(
      expect.arrayContaining([
        'coat.dun',
        'coat.palomino',
        'size.horse',
        'size.pony',
        'horse.default.box2',
        'horse.default.box3',
        'horse.default.box4',
        'horse.default.box5',
        'horse.default.box6',
        'horse.default.box7',
        'horse.default.box8',
      ]),
    );
  });

  it('coat and size names', () => {
    expect([strings.de['coat.dun'], strings.de['coat.palomino']]).toEqual(['Falbe', 'Palomino']);
    expect([strings.en['coat.dun'], strings.en['coat.palomino']]).toEqual(['Dun', 'Palomino']);
    expect([strings.de['size.horse'], strings.de['size.pony']]).toEqual(['Pferd', 'Pony']);
    expect([strings.en['size.horse'], strings.en['size.pony']]).toEqual(['Horse', 'Pony']);
  });

  it('default names of boxes 2 to 8', () => {
    const keys = [2, 3, 4, 5, 6, 7, 8].map((n) => `horse.default.box${n}`);
    expect(keys.map((k) => strings.de[k])).toEqual([
      'Sonne',
      'Komet',
      'Wolke',
      'Keks',
      'Flamme',
      'Karamell',
      'Luna',
    ]);
    expect(keys.map((k) => strings.en[k])).toEqual([
      'Sunny',
      'Comet',
      'Cloud',
      'Cookie',
      'Flame',
      'Caramel',
      'Luna',
    ]);
  });

  it('every coat, marking and size has a text in both languages', () => {
    for (const lang of ['de', 'en']) {
      const texts = all(lang);
      for (const coat of COATS) expect(texts[`coat.${coat}`], `${lang} coat.${coat}`).toBeTruthy();
      for (const m of MARKINGS) expect(texts[`marking.${m}`], `${lang} marking.${m}`).toBeTruthy();
      for (const s of SIZES) expect(texts[`size.${s}`], `${lang} size.${s}`).toBeTruthy();
    }
  });

  it('every default name is a valid horse name', () => {
    for (const lang of ['de', 'en']) {
      for (const [key, text] of Object.entries(strings[lang])) {
        if (key.startsWith('horse.default.')) expect(cleanName(text), `${lang} ${key}`).toBe(text);
      }
    }
  });

  it('every box has a default name text in both languages', () => {
    for (const lang of ['de', 'en']) {
      const texts = all(lang);
      for (const { box, defaults } of BOXES) {
        expect(texts[defaults.nameKey], `${lang} box ${box}`).toBeTruthy();
      }
    }
  });

  it('the default names of the eight boxes (rule 27)', () => {
    const names = (lang) => BOXES.map((b) => all(lang)[b.defaults.nameKey]);
    expect(names('de')).toEqual([
      'Blitz',
      'Sonne',
      'Komet',
      'Wolke',
      'Keks',
      'Flamme',
      'Karamell',
      'Luna',
    ]);
    expect(names('en')).toEqual([
      'Flash',
      'Sunny',
      'Comet',
      'Cloud',
      'Cookie',
      'Flame',
      'Caramel',
      'Luna',
    ]);
  });
});

describe('stable screen texts (STA-016a)', () => {
  const keys = (lang) => Object.keys(strings[lang]);
  const ACTIONS = ['feed', 'groom', 'pet', 'box', 'afterRide', 'looks', 'ride'];
  const NEEDS = ['hunger', 'thirst', 'grooming', 'sweaty'];
  // the friendly texts that may end in "!" (the bubble, STA-022b: the announcement)
  const FRIENDLY = ['stable.bubble.enjoysPet', 'stable.announce'];

  it('has the menu entry, the loading text and the arrow labels', () => {
    for (const key of [
      'menu.stable',
      'stable.loading',
      'stable.prevBox',
      'stable.nextBox',
      'stable.prevHorse',
      'stable.nextHorse',
    ]) {
      expect(strings.de[key], key).toBeTruthy();
      expect(strings.en[key], key).toBeTruthy();
    }
    expect([strings.de['menu.stable'], strings.en['menu.stable']]).toEqual(['Stall', 'Stable']);
  });

  it('the buttons and the editor title read as the child sees them in each language', () => {
    expect([
      strings.de['stable.action.ride'],
      strings.de['stable.action.pet'],
      strings.de['stable.editor.title'],
    ]).toEqual(['Reiten', 'Streicheln', 'Aussehen/Name']);
    expect([
      strings.en['stable.action.ride'],
      strings.en['stable.action.pet'],
      strings.en['stable.editor.title'],
    ]).toEqual(['Ride', 'Pet', 'Look/Name']);
    // the label of the back button comes from the shared texts
    expect([all('de')['common.back'], all('en')['common.back']]).toEqual(['Zurück', 'Back']);
  });

  it('has a text for each of the seven actions, four needs and three conditions', () => {
    for (const lang of ['de', 'en']) {
      for (const a of ACTIONS) expect(strings[lang][`stable.action.${a}`], a).toBeTruthy();
      for (const n of NEEDS) expect(strings[lang][`stable.need.${n}`], n).toBeTruthy();
      for (const c of ['course', 'badges', 'cared']) {
        expect(strings[lang][`stable.free.${c}`], c).toContain('{n}');
      }
    }
  });

  it('no stable text is urgent, sad or reproachful (rule 15): no "!" except the friendly bubble', () => {
    for (const lang of ['de', 'en']) {
      for (const key of keys(lang)) {
        if (!key.startsWith('stable.') || FRIENDLY.includes(key)) continue;
        expect(strings[lang][key], `${lang} ${key}`).not.toContain('!');
      }
    }
  });

  it('the editor texts replace the ones of "My horse"', () => {
    expect(strings.de['stable.editor.marking']).toBe('Kopfabzeichen');
    expect(strings.en['stable.editor.coat']).toBe('Coat');
  });
});

describe('new horses texts (STA-022b)', () => {
  const KEYS = ['stable.announce', 'results.newHorse', 'stable.moveIn', 'menu.stableNew'];

  it('has the four texts in German and English', () => {
    for (const lang of ['de', 'en']) {
      for (const key of KEYS) expect(strings[lang][key], `${lang} ${key}`).toBeTruthy();
    }
  });

  it('the German texts are exact', () => {
    expect(strings.de['stable.announce']).toBe('Ein neues Pferd zieht in deinen Stall ein!');
    expect(strings.de['stable.moveIn']).toBe('Willkommen, dein neues Pferd zieht ein.');
    expect(strings.de['menu.stableNew']).toBe('Ein neues Pferd kommt');
  });

  it('the English texts are exact', () => {
    expect(strings.en['stable.announce']).toBe('A new horse is moving into your stable!');
    expect(strings.en['stable.moveIn']).toBe('Welcome, your new horse is moving in.');
    expect(strings.en['menu.stableNew']).toBe('A new horse is coming');
  });

  it('the line of the result screen is the announcement', () => {
    for (const lang of ['de', 'en']) {
      expect(strings[lang]['results.newHorse']).toBe(strings[lang]['stable.announce']);
    }
  });

  it('no text has a placeholder or a digit (no name, no box number)', () => {
    for (const lang of ['de', 'en']) {
      for (const key of KEYS) expect(strings[lang][key], `${lang} ${key}`).not.toMatch(/\{|\d/);
    }
  });
});

describe('stable tips texts (STA-023)', () => {
  const SECTION = ['help.section.ride', 'help.section.stable'];
  const FRAME = [
    'help.stable.switch',
    'help.stable.title',
    'help.stable.button',
    'help.stable.open',
  ];
  const ROWS = ['boxes', 'open', 'items', 'pet'].flatMap((id) => [
    `help.stable.kb.${id}`,
    `help.stable.touch.${id}`,
  ]);
  const KEYS = [...SECTION, ...FRAME, ...ROWS, 'help.stable.ride'];
  const stableKeys = (lang) => Object.keys(strings[lang]).filter((k) => /^help\./.test(k));

  it('has every text in German and English, and the same keys in both', () => {
    for (const lang of ['de', 'en']) {
      for (const key of KEYS) expect(strings[lang][key], `${lang} ${key}`).toBeTruthy();
    }
    expect(stableKeys('en').sort()).toEqual(stableKeys('de').sort());
  });

  it('names the buttons exactly as they are labeled', () => {
    for (const lang of ['de', 'en']) {
      const texts = all(lang);
      for (const id of ['kb', 'touch']) {
        expect(texts[`help.stable.${id}.pet`]).toContain(texts['stable.action.pet']);
      }
      for (const key of ['stable.action.ride', 'stable.ride.free', 'stable.ride.course']) {
        expect(texts['help.stable.ride'], `${lang} ${key}`).toContain(texts[key]);
      }
    }
  });

  it('the section and title texts are exact', () => {
    expect(strings.de['help.section.ride']).toBe('Reiten');
    expect(strings.en['help.section.ride']).toBe('Riding');
    expect(strings.de['help.section.stable']).toBe('Stall');
    expect(strings.en['help.section.stable']).toBe('Stable');
    expect(strings.de['help.stable.title']).toBe('Tipps für den Stall');
    expect(strings.en['help.stable.title']).toBe('Stable tips');
    expect(strings.de['help.stable.button']).toBe('?');
    expect(strings.en['help.stable.button']).toBe('?');
  });

  it('the touch texts do not mention a mouse or keys', () => {
    for (const id of ['boxes', 'open', 'items', 'pet']) {
      expect(strings.de[`help.stable.touch.${id}`]).not.toMatch(/Maus|Enter|taste|klick/i);
      expect(strings.en[`help.stable.touch.${id}`]).not.toMatch(/mouse|Enter|key|click/i);
    }
  });
});

describe('ride choice, results and pause texts (STA-021)', () => {
  const expected = {
    en: {
      'stable.ride.free': 'Free Riding',
      'stable.ride.course': 'Courses',
      'results.toStable': 'To stable',
      'pause.toStable': 'To stable',
      'pause.toMenu': 'To menu',
    },
    de: {
      'stable.ride.free': 'Freier Modus',
      'stable.ride.course': 'Parcours',
      'results.toStable': 'Zum Stall',
      'pause.toStable': 'Zum Stall',
      'pause.toMenu': 'Zum Menü',
    },
  };

  for (const lang of ['en', 'de']) {
    it(`${lang}: the texts are exact`, () => {
      const texts = all(lang);
      for (const [key, text] of Object.entries(expected[lang])) {
        expect(texts[key], `${lang} ${key}`).toBe(text);
      }
    });
  }
});

describe('exact item and bubble texts of the selections (STA-018, STA-020)', () => {
  it('the English labels of the feed, box and after-ride items are exact', () => {
    const en = strings.en;
    expect([
      en['stable.item.hay'],
      en['stable.item.water'],
      en['stable.item.treat'],
      en['stable.item.carrot'],
      en['stable.item.apple'],
    ]).toEqual(['Hay', 'Water', 'Treat', 'Carrot', 'Apple']);
    expect([
      en['stable.item.fork'],
      en['stable.item.straw'],
      en['stable.item.dryWalk'],
      en['stable.item.wash'],
      en['stable.item.blanketOn'],
      en['stable.item.blanketOff'],
    ]).toEqual(['Muck out', 'Fresh straw', 'Walk dry', 'Hose down', 'Blanket on', 'Blanket off']);
  });

  it('the German labels are exact (a soft hyphen only marks where a word may wrap)', () => {
    const de = (key) => strings.de[key].replaceAll('\u00AD', '');
    expect(['hay', 'water', 'treat', 'carrot', 'apple'].map((k) => de(`stable.item.${k}`))).toEqual(
      ['Heu', 'Wasser', 'Leckerli', 'Karotte', 'Apfel'],
    );
    expect(
      ['fork', 'straw', 'dryWalk', 'wash', 'blanketOn', 'blanketOff'].map((k) =>
        de(`stable.item.${k}`),
      ),
    ).toEqual(['Ausmisten', 'Einstreuen', 'Trockenführen', 'Abspritzen', 'Decke auf', 'Decke ab']);
  });

  it('the bubbles of the box are exact and name the straw', () => {
    expect(strings.en['stable.bubble.boxTidy']).toBe('The box is tidy');
    expect(strings.de['stable.bubble.boxTidy']).toBe('Die Box ist ordentlich');
    expect(strings.en['stable.bubble.needsBedding']).toMatch(/straw/i);
    expect(strings.de['stable.bubble.needsBedding']).toMatch(/Stroh/);
  });
});

describe('honest feedback and walking around (STA-031)', () => {
  it('the three clean bubbles are exact', () => {
    expect(strings.de['stable.bubble.spotClean']).toBe('Hier ist es schon sauber');
    expect(strings.en['stable.bubble.spotClean']).toBe('This spot is already clean');
    expect(strings.de['stable.bubble.toolClean']).toBe('Alles fertig mit diesem Werkzeug');
    expect(strings.en['stable.bubble.toolClean']).toBe('All done with this tool');
    expect(strings.de['stable.bubble.alreadyClean']).toBe('Hier ist alles sauber');
    expect(strings.en['stable.bubble.alreadyClean']).toBe('All clean here');
  });

  it('the orbit buttons and tips are exact in both languages', () => {
    expect(strings.de['stable.orbitLeft']).toBe('Pferd nach links drehen');
    expect(strings.de['stable.orbitRight']).toBe('Pferd nach rechts drehen');
    expect(strings.en['stable.orbitLeft']).toBe('Turn the horse to the left');
    expect(strings.en['stable.orbitRight']).toBe('Turn the horse to the right');
    expect(strings.de['help.stable.touch.orbit']).toMatch(/wischen.*runden Pfeile/);
    expect(strings.de['help.stable.kb.orbit']).toMatch(/ziehen.*Pfeiltasten/);
    expect(strings.en['help.stable.touch.orbit']).toMatch(/swipe.*round arrows/);
    expect(strings.en['help.stable.kb.orbit']).toMatch(/drag.*arrow keys/);
  });
});

describe('what the stable does not show (STA-024 N1, N3, N4)', () => {
  const SRC = new URL('../../../', import.meta.url);
  /** The sources of the app (no tests) with their path below `src/`. */
  const sources = () =>
    readdirSync(SRC, { recursive: true })
      .map((path) => String(path).replaceAll('\\', '/'))
      .filter((path) => path.endsWith('.js') && !path.endsWith('.test.js'))
      .map((path) => ({ path, text: readFileSync(new URL(path, SRC), 'utf8') }));
  const STABLE_PLACES = ['adapters/ui/screens/stable/', 'adapters/ui/i18n/stable.js'];

  it('the need texts and the need symbols are used by the stable screens only (N3)', () => {
    const outside = sources().filter(({ path }) => !STABLE_PLACES.some((p) => path.startsWith(p)));
    expect(outside.length).toBeGreaterThan(100);
    for (const { path, text } of outside) {
      expect(text, `${path} uses a need text`).not.toMatch(/stable\.need\./);
      expect(text, `${path} draws a need symbol`).not.toMatch(/data-need|dataset\.need/);
    }
    // the screens of the stable are the only users, so the check above looks at the right thing
    const hud = sources().find(({ path }) => path.endsWith('stable/stable-hud.js'));
    expect(hud.text).toMatch(/stable\.need\./);
    expect(hud.text).toMatch(/dataset\.need/);
  });

  it('no text outside the stable keys names a need or the state of a box (N3)', () => {
    const needWords =
      /hunger|hungrig|durst|durstig|verschwitzt|schmutzig|hungry|thirsty|sweaty|dirty|needs? care|braucht pflege|groom|putz|muck|mist|straw|stroh|bedding|einstreu/i;
    for (const lang of ['de', 'en']) {
      // the words do name the needs and the box inside the stable, so the check can see them
      expect(all(lang)['stable.bubble.needsMucking']).toMatch(needWords);
      for (const [key, text] of Object.entries(all(lang)).filter(([k]) =>
        k.startsWith('stable.need.'),
      ))
        expect(text, `${lang} ${key}`).toMatch(needWords);
      const outside = Object.entries(all(lang)).filter(([key]) => !key.startsWith('stable.'));
      expect(outside.length).toBeGreaterThan(100);
      for (const [key, text] of outside) {
        expect(text, `${lang} ${key}`).not.toMatch(needWords);
      }
    }
  });

  it('no text of the app names days, streaks or a series, in German and English (N1, N4)', () => {
    const days = /\b(days?|streaks?|tage[sn]?|serien?)\b/i;
    for (const lang of ['de', 'en']) {
      for (const [key, text] of Object.entries(all(lang))) {
        expect(text, `${lang} ${key}`).not.toMatch(days);
      }
    }
  });
});

describe('concentrate feed texts (STA-032a)', () => {
  it('has the hint, the label and the results line in German and English', () => {
    expect(strings.de['boost.announce']).toBe('{name} ist heute voller Schwung!');
    expect(strings.en['boost.announce']).toBe('{name} is full of energy today!');
    expect(strings.de['results.boosted']).toBe('mit Kraftfutter');
    expect(strings.en['results.boosted']).toBe('with concentrate feed');
    expect(strings.de['boost.label']).toBe('Kraftfutter');
    expect(strings.en['boost.label']).toBe('Concentrate feed');
  });

  it('is friendly: never "only with", never reproachful (R48)', () => {
    for (const lang of ['de', 'en']) {
      for (const key of ['boost.announce', 'boost.label', 'results.boosted']) {
        expect(strings[lang][key], `${lang} ${key}`).not.toMatch(
          /nur mit|only with|cheat|schummel/i,
        );
      }
    }
    expect(strings.de['boost.announce'].endsWith('!')).toBe(true);
    expect(strings.de['results.boosted']).not.toContain('!');
    expect(strings.en['results.boosted']).not.toContain('!');
  });

  // STA-032b: the feeding place (R46); "Hafer" only stands for the kind of concentrate feed
  it('names the feeding place and the three kinds of concentrate feed in both languages', () => {
    const de = (key) => strings.de[key].replaceAll('\u00AD', '');
    expect(de('stable.item.feedStand')).toBe('Zum Futterplatz');
    expect(strings.en['stable.item.feedStand']).toBe('To the feeding place');
    expect(['oats', 'muesli', 'pellets'].map((k) => de(`stable.concentrate.${k}`))).toEqual([
      'Hafer',
      'Müsli',
      'Pellets',
    ]);
    expect(['oats', 'muesli', 'pellets'].map((k) => strings.en[`stable.concentrate.${k}`])).toEqual(
      ['Oats', 'Muesli', 'Pellets'],
    );
    expect(strings.de['stable.feedChoice.hint']).toContain('Heu');
    expect(strings.en['stable.feedChoice.hint']).toContain('hay');
    // the wording of the concept: a small portion for horses that work, no replacement for hay
    expect(strings.de['stable.feedChoice.hint']).toContain('für Pferde, die arbeiten');
    expect(strings.en['stable.feedChoice.hint']).toContain('horses that work');
    for (const lang of ['de', 'en']) {
      expect(strings[lang]['stable.feedStand.done'], lang).toBeTruthy();
      expect(strings[lang]['stable.feedStand.done'], lang).not.toContain('!');
    }
    expect(Object.hasOwn(strings.de, 'stable.item.oats')).toBe(false);
    expect(Object.hasOwn(strings.en, 'stable.item.oats')).toBe(false);
  });
  // STA-033b: the pasture (R42 to R44); the tips name the buttons exactly as they are labeled
  describe('the pasture (STA-033b)', () => {
    const KEYS = [
      'stable.action.toPasture',
      'stable.pastureOpen',
      'stable.bringIn',
      'stable.away',
      'stable.pasture.group',
      'stable.pasture.waiting',
      'stable.pasture.coming',
      'stable.pasture.empty',
      'stable.pasture.hint',
      'help.stable.kb.pasture',
      'help.stable.touch.pasture',
      'help.stable.kb.bringIn',
      'help.stable.touch.bringIn',
    ];

    it('has every text in German and English, none with an exclamation mark or a placeholder', () => {
      for (const lang of ['de', 'en']) {
        for (const key of KEYS) {
          expect(strings[lang][key], `${lang} ${key}`).toBeTruthy();
          expect(strings[lang][key], `${lang} ${key}`).not.toMatch(/!|\{/);
        }
      }
    });

    it('names the buttons of the stable the way the tips talk about them', () => {
      expect(strings.de['stable.action.toPasture']).toBe('Auf die Koppel');
      expect(strings.en['stable.action.toPasture']).toBe('To the pasture');
      expect(strings.de['stable.bringIn']).toBe('Hereinholen');
      expect(strings.en['stable.bringIn']).toBe('Bring in');
      for (const lang of ['de', 'en']) {
        for (const id of ['kb', 'touch']) {
          expect(strings[lang][`help.stable.${id}.pasture`], lang).toContain(
            strings[lang]['stable.action.toPasture'],
          );
          expect(strings[lang][`help.stable.${id}.pasture`], lang).toContain(
            strings[lang]['stable.pastureOpen'],
          );
          expect(strings[lang][`help.stable.${id}.bringIn`], lang).toContain(
            strings[lang]['stable.bringIn'],
          );
        }
      }
    });
  });
});
