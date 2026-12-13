// The pure parts of scripts/check-stable-docs.mjs (STA-024) and the run over the real documents.
import { describe, expect, it } from 'vitest';
import { resolve } from 'node:path';
import {
  RITT_TERM,
  SRT_CHECKS,
  checkImpactCoverage,
  checkPlaces,
  checkReferences,
  checkReleaseTable,
  checkStrikethrough,
  checkSrtChanges,
  checkTerms,
  collapse,
  releaseTableRows,
  ruleBlock,
  ruleNumbers,
  run,
  searchCode,
  sectionOf,
  srtRuleRefs,
  stableRuleRefs,
  ticketStatus,
  ticketsOf,
} from '../../scripts/check-stable-docs.mjs';

const ROOT = resolve(import.meta.dirname, '../..');

describe('text helpers', () => {
  it('collapses white space and finds a rule block up to the next rule or heading', () => {
    expect(collapse('a \n   b\t c')).toBe('a b c');
    const text = '### H\n\n1. one\n   more\n2. two\n\n### Next\n3. three';
    expect(ruleBlock(text, 1)).toBe('1. one\n   more');
    expect(ruleBlock(text, 2)).toBe('2. two\n');
    expect(ruleBlock(text, 3)).toBe('3. three');
    expect(ruleBlock(text, 9)).toBeNull();
    expect(ruleNumbers(text)).toEqual([1, 2, 3]);
  });

  it('finds a section up to the next heading of the same level', () => {
    const text = '# A\n## B\nx\n### C\ny\n## D\nz';
    expect(sectionOf(text, 'B')).toBe('## B\nx\n### C\ny');
    expect(sectionOf(text, 'D')).toBe('## D\nz');
    expect(sectionOf(text, 'E')).toBeNull();
  });
});

describe('the table "Release 2 – reduziertes Verhalten"', () => {
  const arch = [
    '## Release 2 – reduziertes Verhalten',
    '',
    '| Regel | In Release 2 | Aufgehoben durch |',
    '| --- | --- | --- |',
    '| R6 | grey | STA-018, STA-019, STA-020 |',
    '| R8 | none | STA-023; STA-018 bis STA-020 mit STA-022b |',
    '',
    '## Entscheidungen',
    '| x | y | STA-999 |',
  ].join('\n');

  it('reads the tickets of a cell, also ranges', () => {
    expect(ticketsOf('STA-018, STA-019, STA-020')).toEqual(['STA-018', 'STA-019', 'STA-020']);
    expect(ticketsOf('STA-023; STA-018 bis STA-020 mit STA-022b')).toEqual([
      'STA-023',
      'STA-018',
      'STA-019',
      'STA-020',
      'STA-022b',
    ]);
    expect(ticketsOf('STA-011 (Nachweis im Bild STA-013b); STA-024')).toEqual([
      'STA-011',
      'STA-013b',
      'STA-024',
    ]);
    expect(ticketsOf('nobody')).toEqual([]);
  });

  it('reads the rows of the section only', () => {
    const rows = releaseTableRows(arch);
    expect(rows.map((r) => r.rule)).toEqual(['R6', 'R8']);
    expect(releaseTableRows('# nothing')).toBeNull();
  });

  it('reads the status from the head of a ticket', () => {
    expect(ticketStatus('---\nid: STA-1\nstatus: in-review\n---\nbody status: no')).toBe(
      'in-review',
    );
    expect(ticketStatus('no head')).toBeNull();
  });

  it('is green when every ticket is in-review or done, and names the ones that are not', () => {
    const all = () => 'in-review';
    expect(checkReleaseTable(arch, all)).toEqual([]);
    expect(checkReleaseTable(arch, () => 'done')).toEqual([]);
    const errors = checkReleaseTable(arch, (id) =>
      id === 'STA-019' ? 'ready-for-dev' : id === 'STA-022b' ? undefined : 'done',
    );
    expect(errors).toEqual([
      'release table R6: ticket STA-019 has status "ready-for-dev", not done',
      'release table R8: ticket STA-019 has status "ready-for-dev", not done',
      'release table R8: ticket STA-022b has no file',
    ]);
    expect(checkReleaseTable('# none', all)).toHaveLength(1);
  });
});

describe('the changes of the SRT concept', () => {
  const srt = [
    '- Keine weiteren Spielbereiche wie Zucht. Pferdepflege, Füttern, mehrere eigene Pferde und der Stall sind im Konzept',
    '  [Pferdestall](../pferdestall/concept.md) beschrieben.',
    '',
    '### Regeln',
    '4. Grafik. Im Stall ([Pferdestall](x), Regel 10) erscheint stattdessen eine',
    '   Hinweis-Ebene über dem Stall; DÜRFEN nie gleichzeitig im',
    '   Grafikspeicher liegen.',
    '5. Other.',
  ].join('\n');
  const checks = [
    {
      nonGoal: 'Keine weiteren Spielbereiche',
      label: 'non-goal',
      tickets: {
        'STA-016a': ['Pferdepflege, Füttern, mehrere eigene Pferde und der Stall sind im Konzept'],
      },
    },
    {
      rule: 4,
      tickets: {
        'STA-004': ['DÜRFEN nie gleichzeitig im Grafikspeicher liegen'],
        'STA-016a': ['erscheint stattdessen eine Hinweis-Ebene über dem Stall'],
      },
    },
  ];

  it('is green when the places hold their sentences, also over line breaks and quotation marks', () => {
    expect(checkSrtChanges(srt, checks)).toEqual([]);
    const quoted = '4. Er sagt „Zum Stall" (Pferdestall).';
    expect(
      checkSrtChanges(quoted, [{ rule: 4, tickets: { 'STA-021': ['Er sagt Zum Stall'] } }]),
    ).toEqual([]);
  });

  it('names a missing rule, a missing pointer to the stable concept and a missing sentence', () => {
    expect(checkSrtChanges(srt, [{ rule: 77, tickets: {} }])).toEqual([
      'SRT rule 77: not found in the concept of the show-jumping trainer',
    ]);
    expect(checkSrtChanges(srt, [{ rule: 5, tickets: {} }])).toEqual([
      'SRT rule 5: does not point to the stable concept',
    ]);
    expect(checkSrtChanges(srt.replace('Hinweis-Ebene', 'Meldung'), checks)).toEqual([
      'SRT rule 4: sentence of STA-016a is missing: "erscheint stattdessen eine Hinweis-Ebene über dem Stall"',
    ]);
    expect(checkSrtChanges('x', [checks[0]])[0]).toMatch(/not found/);
  });

  it('every line of the impact list has a check in the script', () => {
    const stable = [
      '## Auswirkungen auf den Springreiten-Trainer',
      '',
      '- Nicht-Ziel „a": text',
      '- Regel 4: x',
      '- Regeln 38 und 40: y',
    ].join('\n');
    const errors = checkImpactCoverage(stable, checks);
    expect(errors).toEqual([
      'impact list: rule 38 has no check in the script',
      'impact list: rule 40 has no check in the script',
    ]);
    expect(checkImpactCoverage('# none')).toHaveLength(1);
  });
});

describe('the lead path as an exception to "no terrain outside the arena" (STA-028)', () => {
  const check = SRT_CHECKS.find((c) => c.nonGoal === 'Keine weiteren Hindernisarten');
  const nonGoal = [
    '- Keine weiteren Hindernisarten (Mauer, Wassergraben) und kein Gelände außerhalb des Reitplatzes.',
    '  Ausnahme: Der Führweg vor dem Stall ist ein Teil des Stalls und kein Reitgelände; dort wird',
    '  nur geführt (Stall-Regel 38, [Pferdestall](../pferdestall/concept.md)).',
    '  Ebenso ist der Futterplatz neben dem Führweg ein Teil des Stalls und kein Reitgelände; dort',
    '  frisst das Pferd, geritten wird nie (Stall-Regel 46, [Pferdestall](../pferdestall/concept.md)).',
    '  Ebenso ist die Koppel hinter dem Stall ein Teil des Stalls und kein Reitgelände; dort stehen',
    '  und gehen die Pferde, geritten wird nie (Stall-Regeln 42 und 43, [Pferdestall](../pferdestall/concept.md)).',
    '- Keine Gamepad-Steuerung.',
  ].join('\n');

  it('has a check for the non-goal that names STA-028 and the feeding place (STA-032b)', () => {
    expect(check.tickets['STA-028']).toHaveLength(1);
    expect(check.tickets['STA-032b']).toHaveLength(1);
    expect(check.tickets['STA-033b']).toHaveLength(1);
  });

  it('is green with the sentence and the pointer to the stable concept', () => {
    expect(checkSrtChanges(nonGoal, [check])).toEqual([]);
  });

  it('fails without the pointer or without the sentence', () => {
    const noPointer = nonGoal.replaceAll(
      /Stall-Regeln? \d+(?: und \d+)?, \[Pferdestall\]\(..\/pferdestall\/concept.md\)/g,
      'x',
    );
    expect(checkSrtChanges(noPointer, [check])).toEqual([
      'SRT non-goal: no terrain outside the arena: does not point to the stable concept',
    ]);
    const noSentence = nonGoal.replace(
      'Führweg vor dem Stall ist ein Teil',
      'Führweg vor dem Stall ist ein Weg',
    );
    expect(checkSrtChanges(noSentence, [check])).toEqual([
      expect.stringContaining('sentence of STA-028 is missing'),
    ]);
    const noFeedingPlace = nonGoal.replace('Ebenso ist der Futterplatz', 'Ebenso ist die Wiese');
    expect(checkSrtChanges(noFeedingPlace, [check])).toEqual([
      expect.stringContaining('sentence of STA-032b is missing'),
    ]);
    const noPasture = nonGoal.replace('Ebenso ist die Koppel', 'Ebenso ist die Wiese');
    expect(checkSrtChanges(noPasture, [check])).toEqual([
      expect.stringContaining('sentence of STA-033b is missing'),
    ]);
  });
});

describe('the place of the horses in the SRT concept (STA-033b)', () => {
  it('has a check for rule 44 (the place is saved) and rule 48 (the start horse stands in its box)', () => {
    const rule44 = SRT_CHECKS.find((c) => c.rule === 44);
    const rule48 = SRT_CHECKS.find((c) => c.rule === 48);
    expect(rule44.tickets['STA-033b']).toHaveLength(1);
    expect(rule48.tickets['STA-033b']).toHaveLength(1);
  });

  it('fails when the sentence of rule 44 or rule 48 is missing', () => {
    const rule44 = SRT_CHECKS.find((c) => c.rule === 44);
    const rule48 = SRT_CHECKS.find((c) => c.rule === 48);
    const text44 =
      '44. Gespeichert wird die Pferde und der Zustand des Stalls (Stall-Konzept), der Ort jedes Pferdes,\n    Box oder Koppel, Stall-Regel 43, und mehr.';
    expect(
      checkSrtChanges(text44, [{ ...rule44, tickets: { 'STA-033b': rule44.tickets['STA-033b'] } }]),
    ).toEqual([]);
    expect(
      checkSrtChanges(text44.replace('Ort jedes', 'Platz jedes'), [
        { ...rule44, tickets: { 'STA-033b': rule44.tickets['STA-033b'] } },
      ]),
    ).toEqual([expect.stringContaining('sentence of STA-033b is missing')]);
    const text48 =
      '48. Zurücksetzen (Stall-Konzept). Das Startpferd steht danach in seiner Box (Stall-Regel 43).';
    expect(
      checkSrtChanges(text48, [{ ...rule48, tickets: { 'STA-033b': rule48.tickets['STA-033b'] } }]),
    ).toEqual([]);
    expect(
      checkSrtChanges(text48.replace('steht danach', 'liegt danach'), [
        { ...rule48, tickets: { 'STA-033b': rule48.tickets['STA-033b'] } },
      ]),
    ).toEqual([expect.stringContaining('sentence of STA-033b is missing')]);
  });
});

describe('the pasture in the estimate of rule 4 of the SRT concept (STA-033a)', () => {
  const check = SRT_CHECKS.find((c) => c.rule === 4);
  const rule4 = [
    '4. Grafik. Die Abschätzung gilt auch für den Stall ([Pferdestall](../pferdestall/concept.md), Regel 9).',
    '   Das gilt auch mit der Koppel hinter dem Stall und 8 Pferden darauf',
    '   (Stall-Regel 42 und 45, [Pferdestall](../pferdestall/concept.md)).',
    '5. Other.',
  ].join('\n');

  it('has a sentence of STA-033a in the check of rule 4', () => {
    expect(check.tickets['STA-033a']).toHaveLength(1);
  });

  it('is green with the sentence and fails without it', () => {
    const only = { rule: 4, tickets: { 'STA-033a': check.tickets['STA-033a'] } };
    expect(checkSrtChanges(rule4, [only])).toEqual([]);
    expect(checkSrtChanges(rule4.replace('mit der Koppel', 'mit der Wiese'), [only])).toEqual([
      expect.stringContaining('sentence of STA-033a is missing'),
    ]);
  });
});

describe('terms', () => {
  const units =
    '| Reiteinheit, reine Reitzeit | Siehe [Pferdestall-Konzept](../pferdestall/concept.md). |';

  it('is green with the pointer and the unchanged "Ritt"', () => {
    expect(checkTerms([units, RITT_TERM].join('\n'))).toEqual([]);
  });

  it('finds a missing term, a missing pointer and a changed "Ritt"', () => {
    expect(checkTerms(RITT_TERM)).toEqual([
      'SRT terms: the row "Reiteinheit, reine Reitzeit" is missing',
    ]);
    expect(
      checkTerms([units.replace('../pferdestall/concept.md', 'x'), RITT_TERM].join('\n')),
    ).toEqual(['SRT terms: "Reiteinheit, reine Reitzeit" does not point to the stable concept']);
    expect(checkTerms([units, RITT_TERM.replace('Ein Durchgang', 'Ein Lauf')].join('\n'))).toEqual([
      'SRT terms: the term "Ritt" is not the text from before STA-001',
    ]);
  });
});

describe('references between the concepts', () => {
  it('reads the rule numbers of both directions', () => {
    expect(
      stableRuleRefs(
        'Stall-Regel R12, Stall-Regeln 11 und 12, Regel 33 des Stall-Konzepts, (Pferdestall-Konzept, Regel 37), [Pferdestall](../x.md), Regel 9',
      ).sort((a, b) => a - b),
    ).toEqual([9, 11, 12, 12, 33, 37]);
    expect(
      srtRuleRefs(
        '(Regel 56 des Springreiten-Trainers), Regeln 35 und 49 des Springreiten-Trainers',
      ),
    ).toEqual([56, 35, 49]);
    expect(stableRuleRefs('nothing')).toEqual([]);
  });

  it('finds a rule that does not exist and a missing section', () => {
    const stable =
      '37. Tips (Regel 56 des Springreiten-Trainers), Abschnitt „Stall" der Tipps.\n38. Other.';
    const srt =
      '56. Tips Abschnitt „Stall" (Pferdestall-Konzept, Regel 37). Siehe Abschnitt „Freie Assets".';
    expect(
      checkReferences({ srtText: srt, stableText: stable, archText: '## Freie Assets\n' }),
    ).toEqual([]);
    const bad = checkReferences({
      srtText: srt.replace('Regel 37', 'Regel 99'),
      stableText: stable.replace('Regel 56', 'Regel 99'),
      archText: '## Other\n',
    });
    expect(bad).toEqual([
      'SRT concept names stable rule 99: it does not exist',
      'stable concept names SRT rule 99: it does not exist',
      'SRT concept names the section "Freie Assets": it is not in the architecture of the stable',
    ]);
  });
});

describe('places in README, CLAUDE.md and the architecture', () => {
  const places = [
    { file: 'a.md', pattern: /Stall/, label: 'the stable' },
    { file: 'b.md', pattern: /shot=/, label: 'shot' },
  ];

  it('names the file or the keyword that is missing', () => {
    expect(checkPlaces((f) => (f === 'a.md' ? 'Stall' : 'shot=aisle'), places)).toEqual([]);
    expect(checkPlaces((f) => (f === 'a.md' ? 'nein' : null), places)).toEqual([
      'a.md: does not mention the stable',
      'b.md: file is missing (shot)',
    ]);
  });
});

describe('search in the code', () => {
  it('finds notifications in the sources and counting of days only in domain and application', () => {
    const clean = searchCode({ src: [{ path: 'a.js', text: 'const x = 1;' }], logic: [] });
    expect(clean).toEqual([]);
    const errors = searchCode({
      src: [
        { path: 'a.js', text: 'ok\nawait Notification.requestPermission();' },
        { path: 'b.js', text: 'registration.showNotification("x");' },
        { path: 'c.js', text: 'push.PushManager' },
      ],
      logic: [
        { path: 'd.js', text: 'const streak = 3;' },
        { path: 'e.js', text: 'date.getDay()' },
        { path: 'f.js', text: 'ok' },
      ],
    });
    expect(errors).toHaveLength(5);
    expect(errors.some((e) => e.startsWith('a.js:2: notification'))).toBe(true);
    expect(errors.some((e) => e.startsWith('d.js:1: counting'))).toBe(true);
    // a word that only looks similar is no hit
    expect(searchCode({ src: [{ path: 'g.js', text: 'notificationCount' }], logic: [] })).toEqual(
      [],
    );
  });
});

describe('checkStrikethrough', () => {
  it('accepts pairs inside a line or a list item and finds a pair across a blank line or heading', () => {
    expect(checkStrikethrough('a.md', '- ~~done~~ ok\n- ~~two\n  lines~~ ok\n')).toEqual([]);
    expect(checkStrikethrough('a.md', '- ~~open\n\nlabel:~~ ok\n')).toEqual([
      'a.md:1: a strikethrough is not closed before line 2',
    ]);
    expect(checkStrikethrough('a.md', '- ~~open\n### Heading ~~ ok\n')).toHaveLength(1);
    // the stray closing marker after a hit is not reported again
    expect(checkStrikethrough('a.md', '~~a\n\nb~~\n- ~~c~~\n')).toHaveLength(1);
    expect(checkStrikethrough('a.md', '```\n~~a\n\n```\n')).toEqual([]);
    expect(checkStrikethrough('a.md', '~~~\n~~a\n\n~~~\n')).toEqual([]);
    expect(checkStrikethrough('a.md', '- `a~~b` and ~~done~~\n')).toEqual([]);
    // a second open pair after a heading hit is still found
    expect(
      checkStrikethrough('a.md', '- ~~open\n### Heading ~~\n\n- ~~second\n\nlabel\n'),
    ).toHaveLength(2);
    expect(checkStrikethrough('a.md', '~~never closed')).toEqual([
      'a.md:1: a strikethrough is never closed',
    ]);
  });
});

describe('the real documents', () => {
  it('pass every check of the script (the script exits 0)', () => {
    expect(run(ROOT)).toEqual([]);
  });
});
