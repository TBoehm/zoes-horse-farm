#!/usr/bin/env node
// Checks the documentation of the stable (STA-024, mini-spec docs/specs/pferdestall/STA-024-abschluss.md).
// No dependencies. Exit code 0 when everything is in place, 1 with one line per error otherwise.
//
//   node scripts/check-stable-docs.mjs
//
// The checks (the functions are pure and tested in tests/build/check-stable-docs.test.js):
//   1. every ticket of the column "Aufgehoben durch" of the table "Release 2 - reduziertes Verhalten"
//      of docs/specs/pferdestall/architecture.md is done (`status: in-review` or `done`)
//   2. every line of "Auswirkungen auf den Springreiten-Trainer" of the stable concept is in the
//      concept of the show-jumping trainer (SRT): the rule or non-goal exists, points to the stable
//      concept, and holds the key sentence of every ticket that changed it
//   3. the terms "Reiteinheit, reine Reitzeit" point to the stable concept, "Ritt" is unchanged
//   4. the references between both concepts point to existing rules and sections
//   5. README.md, CLAUDE.md and the SRT architecture name the stable at the places of the scope
//   6. the code has no notifications and no counting of days or streaks
//   7. no ticket has a strikethrough (`~~`) that spans a blank line or a heading
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// --- text helpers -----------------------------------------------------------------------------

/** All white space (also line breaks and the indentation of a list) becomes one space. */
export const collapse = (text) => text.replace(/\s+/g, ' ').trim();

/** The text of numbered rule `n` (from its line `n. ` up to the next rule or heading). */
export function ruleBlock(conceptText, n) {
  const lines = conceptText.split('\n');
  const start = lines.findIndex((line) => line.startsWith(`${n}. `));
  if (start < 0) return null;
  let end = start + 1;
  while (end < lines.length && !/^(\d+\. |#{1,6} )/.test(lines[end])) end += 1;
  return lines.slice(start, end).join('\n');
}

/** The numbers of all numbered rules of a concept. */
export function ruleNumbers(conceptText) {
  return [...conceptText.matchAll(/^(\d+)\. /gm)].map((m) => Number(m[1]));
}

/** The text of the section with this heading (up to the next heading of the same or higher level). */
export function sectionOf(text, heading) {
  const lines = text.split('\n');
  const start = lines.findIndex(
    (line) => /^#{1,6} /.test(line) && line.replace(/^#+ /, '') === heading,
  );
  if (start < 0) return null;
  const level = lines[start].match(/^#+/)[0].length;
  let end = start + 1;
  while (end < lines.length) {
    const m = /^(#+) /.exec(lines[end]);
    if (m && m[1].length <= level) break;
    end += 1;
  }
  return lines.slice(start, end).join('\n');
}

// --- 1. the table "Release 2 - reduziertes Verhalten" ------------------------------------------

/** Tickets named in a cell: "STA-018 bis STA-020 mit STA-022b" gives STA-018, 019, 020, 022b. */
export function ticketsOf(cell) {
  const out = [];
  const pattern = /STA-(\d{3})([ab]?)(?:\s+bis\s+STA-(\d{3})([ab]?))?/g;
  for (const m of cell.matchAll(pattern)) {
    const from = Number(m[1]);
    if (m[3]) {
      for (let n = from; n <= Number(m[3]); n += 1) out.push(`STA-${String(n).padStart(3, '0')}`);
    } else {
      out.push(`STA-${m[1]}${m[2]}`);
    }
  }
  return [...new Set(out)];
}

/** The rows of the table: `[{ rule, tickets }]` (the column "Aufgehoben durch"). */
export function releaseTableRows(archText) {
  const section = sectionOf(archText, 'Release 2 – reduziertes Verhalten');
  if (section === null) return null;
  const rows = [];
  for (const line of section.split('\n')) {
    if (!line.startsWith('|') || /^\|\s*(Regel|---)/.test(line)) continue;
    const cells = line
      .split('|')
      .slice(1, -1)
      .map((c) => c.trim());
    if (cells.length < 3) continue;
    rows.push({ rule: cells[0], tickets: ticketsOf(cells[cells.length - 1]) });
  }
  return rows;
}

/** The value of `status:` in the head of a ticket file. */
export function ticketStatus(ticketText) {
  const head = /^---\n([\s\S]*?)\n---/.exec(ticketText);
  const status = head && /^status:\s*(\S+)/m.exec(head[1]);
  return status ? status[1] : null;
}

export const DONE_STATUS = ['in-review', 'done'];

/** Errors of the table: no table, a ticket without a file, a ticket that is not done. */
export function checkReleaseTable(archText, statusOf) {
  const rows = releaseTableRows(archText);
  if (rows === null)
    return ['architecture: the section "Release 2 – reduziertes Verhalten" is missing'];
  if (rows.length === 0)
    return ['architecture: the table "Release 2 – reduziertes Verhalten" has no rows'];
  const errors = [];
  for (const { rule, tickets } of rows) {
    if (tickets.length === 0) errors.push(`release table ${rule}: no ticket in "Aufgehoben durch"`);
    for (const id of tickets) {
      const status = statusOf(id);
      if (status === undefined) errors.push(`release table ${rule}: ticket ${id} has no file`);
      else if (!DONE_STATUS.includes(status)) {
        errors.push(`release table ${rule}: ticket ${id} has status "${status}", not done`);
      }
    }
  }
  return errors;
}

// --- 2. "Auswirkungen auf den Springreiten-Trainer" ---------------------------------------------

/** A word that says that a place points to the stable concept. */
export const STABLE_POINTER = /Pferdestall|Stall-Konzept|Stall-Regel|Stall-Regeln/;

/**
 * One check per line of the list: the SRT rule `rule` (or the non-goal `nonGoal`: a text that its
 * line starts with), and per ticket the key sentences that it put there (as plain text without
 * quotation marks, white space is ignored).
 */
export const SRT_CHECKS = [
  {
    nonGoal: 'Keine weiteren Spielbereiche',
    label: 'non-goal: more areas, several own horses',
    tickets: {
      'STA-016a': ['Pferdepflege, Füttern, mehrere eigene Pferde und der Stall sind im Konzept'],
    },
  },
  {
    nonGoal: 'Keine Pferde mit unterschiedlichen Eigenschaften',
    label: 'non-goal: no horses with different properties',
    tickets: {
      'STA-015': [
        'Ausnahme: Beim Pony passen der Stopp an der Umzäunung und das Rückwärtsrichten zu seinem Körper',
      ],
      'STA-032a': [
        'Ausnahme: Kraftfutter (Stall-Regel 47): Ein Pferd mit Kraftfutter läuft in seiner nächsten Reiteinheit schneller und springt höher, für jedes Pferd gleich und ohne bleibende Eigenschaft',
      ],
    },
  },
  {
    nonGoal: 'Keine weiteren Hindernisarten',
    label: 'non-goal: no terrain outside the arena',
    tickets: {
      'STA-028': ['Der Führweg vor dem Stall ist ein Teil des Stalls und kein Reitgelände'],
      'STA-032b': [
        'Ebenso ist der Futterplatz neben dem Führweg ein Teil des Stalls und kein Reitgelände; dort frisst das Pferd, geritten wird nie',
      ],
      'STA-033b': [
        'Ebenso ist die Koppel hinter dem Stall ein Teil des Stalls und kein Reitgelände; dort stehen und gehen die Pferde, geritten wird nie',
      ],
    },
  },
  {
    rule: 4,
    tickets: {
      'STA-004': ['DÜRFEN nie gleichzeitig im Grafikspeicher liegen'],
      'STA-012': ['Die Abschätzung gilt auch für den Stall'],
      'STA-033a': [
        'Das gilt auch mit der Koppel hinter dem Stall und 8 Pferden darauf (Stall-Regel 42 und 45',
      ],
      'STA-016a': [
        'erscheint stattdessen eine Hinweis-Ebene über dem Stall',
        'und im Stall die aktuelle Bildrate',
      ],
    },
  },
  {
    rule: 9,
    tickets: {
      'STA-015': [
        'Beim Pony halten Hindernis und Umzäunung die kürzere Hinterhand entsprechend näher auf',
      ],
    },
  },
  {
    rule: 13,
    tickets: { 'STA-015': ['Beim Pony passt sie zu seiner kleineren Größe und tieferen Sitzhöhe'] },
  },
  {
    rule: 14,
    tickets: { 'STA-015': ['Beim Pony zeigt die Reiter-Sicht den Blick zwischen den Pony-Ohren'] },
  },
  {
    rule: 18,
    tickets: {
      'STA-032a': [
        'Mit Kraftfutter (Stall-Regel 47) wächst der Zielbereich des Tempos (auch das Mindesttempo zum Selbst-Springen) mit demselben Faktor wie das Tempo',
      ],
    },
  },
  {
    rule: 23,
    tickets: {
      'STA-032a': [
        'Mit Kraftfutter (Stall-Regel 47) ist der Bogen eines sauberen Sprungs und des Hopsers nur sichtbar höher; bei einem Abwurf berührt das Pferd die Stange wie bisher',
      ],
    },
  },
  {
    rule: 24,
    tickets: {
      'STA-009': [
        'Das Pony (Größe `pony` im Stall, Stall-Regel R12) hat die Proportionen eines Ponys',
      ],
      'STA-015': [
        'Beim Pony passt der Stopp-Abstand vor der Umzäunung zu seinem Körper (Stall-Regel R12)',
      ],
      'STA-032a': [
        'Auch bis zum erhöhten Höchsttempo mit Kraftfutter (Stall-Regel 47) passen die Gangarten zum Tempo, die Hufe rutschen nicht',
      ],
    },
  },
  {
    rule: 33,
    tickets: {
      'STA-032a': ['Mit Kraftfutter (Stall-Regel 47) bleibt die erlaubte Zeit dieselbe Zahl'],
    },
  },
  {
    rule: 34,
    tickets: {
      'STA-032a': [
        'Mit Kraftfutter (Stall-Regel 47) zeigt die Anzeige zusätzlich ein kleines Kraftfutter-Symbol mit dem Pferdenamen, auch im Vorstart und im freien Modus',
        'beim Betreten des Reitplatzes erscheint die Einblendung <Name> ist heute voller Schwung!',
      ],
    },
  },
  {
    rule: 35,
    tickets: {
      'STA-021': [
        '(Nahansicht des gerittenen Pferdes)',
        'Der Pferdename ist der des Pferdes, das den Ritt gemacht hat',
      ],
      'STA-022b': ['neue Pferde (Stall-Regel 26'],
      'STA-032a': [
        'Nach einem Ritt mit Kraftfutter (Stall-Regel 47) steht in der Ergebnisanzeige zusätzlich die Zeile mit Kraftfutter mit Symbol (Stall-Regel 48)',
      ],
    },
  },
  {
    rule: 38,
    tickets: {
      'STA-021': [
        'Nahansicht des gerittenen Pferdes; Stall-Regel 29), Einstellungen, Bedienungs-Tipps (Regel 56)',
      ],
    },
  },
  {
    rule: 40,
    tickets: { 'STA-021': ['vor dem Ziel; Stall-Regel 29) MUSS ohne Wertung bleiben'] },
  },
  {
    rule: 43,
    tickets: {
      'STA-001': ['Falbe, Palomino'],
      'STA-016a': [
        'Name, Fellfarbe und Kopfabzeichen werden im Stall',
        'jedes Pferd eine Größe (Pferd oder Pony)',
      ],
      'STA-032a': [
        'Kraftfutter (Stall-Regel 47) ist keine Anpassung und keine Eigenschaft des Pferdes; es wirkt nur eine Reiteinheit lang',
      ],
    },
  },
  {
    rule: 44,
    tickets: {
      'STA-007': ['die Pferde und der Zustand des Stalls'],
      'STA-032a': [
        'das unverbrauchte Kraftfutter je Pferd und das Merkmal mit Kraftfutter je Bestleistung',
      ],
      'STA-033b': ['der Ort jedes Pferdes, Box oder Koppel, Stall-Regel 43'],
    },
  },
  {
    rule: 48,
    tickets: {
      'STA-022a': [
        'alle anderen Pferde ziehen aus',
        'Die Sicherheitsabfrage sagt, dass die anderen Pferde ausziehen',
      ],
      'STA-032a': ['Zustand des Startpferds (ohne Kraftfutter) sind wie beim ersten Start'],
      'STA-033b': ['Das Startpferd steht danach in seiner Box (Stall-Regel 43)'],
    },
  },
  {
    rule: 49,
    tickets: {
      'STA-022b': [
        'Erfüllte Einzugs-Bedingungen für neue Pferde (Stall-Regel 26) werden wie Auszeichnungen angekündigt',
      ],
    },
  },
  {
    rule: 51,
    tickets: {
      'STA-016a': [
        'Im Stall läuft keine Melodie, sondern eine leise Stall-Atmosphäre (Stall-Regel 35',
      ],
    },
  },
  {
    rule: 53,
    tickets: {
      'STA-016a': ['Stall, Auszeichnungen'],
      'STA-022b': [
        'Der Eintrag Stall trägt ein kleines Zeichen, solange ein neues Pferd einziehen darf (Stall-Regel 26)',
      ],
    },
  },
  {
    rule: 54,
    tickets: {
      'STA-016a': ['Ausnahme: Stall ersetzt den früheren Eintrag Mein Pferd'],
      'STA-021': ['reiten mit dem gewählten Pferd'],
    },
  },
  {
    rule: 55,
    tickets: {
      'STA-021': ['mit dem aktuellen Namen des Pferdes, das sie geritten hat'],
      'STA-032a': [
        'wurde sie mit Kraftfutter geritten, steht daneben das Kraftfutter-Symbol (Stall-Regel 48)',
      ],
    },
  },
  {
    rule: 56,
    tickets: {
      'STA-023': [
        'hat zusätzlich den Abschnitt Stall (Pferdestall-Konzept, Regel 37) mit eigenem Merker',
      ],
    },
  },
];

/** Quotation marks of the documents (typographic and straight) do not count in key sentences. */
const plain = (text) => collapse(text.replace(/[„“”"]/g, ''));

/** Errors of the list: the place is missing, does not point to the stable concept, or lacks a sentence. */
export function checkSrtChanges(srtText, checks = SRT_CHECKS) {
  const errors = [];
  for (const check of checks) {
    let block;
    let label;
    if (check.rule !== undefined) {
      label = `SRT rule ${check.rule}`;
      block = ruleBlock(srtText, check.rule);
    } else {
      label = `SRT ${check.label ?? check.nonGoal}`;
      const lines = srtText.split('\n');
      const start = lines.findIndex((line) => line.startsWith(`- ${check.nonGoal}`));
      if (start >= 0) {
        let end = start + 1;
        while (end < lines.length && /^ {2}\S/.test(lines[end])) end += 1;
        block = lines.slice(start, end).join('\n');
      } else block = null;
    }
    if (block === null) {
      errors.push(`${label}: not found in the concept of the show-jumping trainer`);
      continue;
    }
    const text = plain(block);
    if (!STABLE_POINTER.test(text)) errors.push(`${label}: does not point to the stable concept`);
    for (const [ticket, sentences] of Object.entries(check.tickets)) {
      for (const sentence of sentences) {
        if (!text.includes(plain(sentence)))
          errors.push(`${label}: sentence of ${ticket} is missing: "${sentence}"`);
      }
    }
  }
  return errors;
}

/** Does every line of the list "Auswirkungen auf den Springreiten-Trainer" have a check? */
export function checkImpactCoverage(stableText, checks = SRT_CHECKS) {
  const section = sectionOf(stableText, 'Auswirkungen auf den Springreiten-Trainer');
  if (section === null)
    return ['stable concept: the section "Auswirkungen auf den Springreiten-Trainer" is missing'];
  const rules = new Set();
  for (const m of section.matchAll(/^- Regeln? ((?:\d+(?:, | und )?)+)/gm)) {
    for (const n of m[1].matchAll(/\d+/g)) rules.add(Number(n[0]));
  }
  const checked = new Set(checks.filter((c) => c.rule !== undefined).map((c) => c.rule));
  const errors = [];
  for (const n of rules)
    if (!checked.has(n)) errors.push(`impact list: rule ${n} has no check in the script`);
  const nonGoals = (section.match(/^- Nicht-Ziel/gm) ?? []).length;
  const checkedNonGoals = checks.filter((c) => c.nonGoal !== undefined).length;
  if (nonGoals !== checkedNonGoals) {
    errors.push(`impact list: ${nonGoals} non-goals but ${checkedNonGoals} checks in the script`);
  }
  return errors;
}

// --- 3. terms -----------------------------------------------------------------------------------

/** The text of the term "Ritt" before STA-001 (the concept of the show-jumping trainer). */
export const RITT_TERM =
  '| Ritt | Ein Durchgang durch einen Parcours vom Überqueren der Startlinie bis zur Ziellinie (beendet) oder bis zum Abbruch. |';

export function checkTerms(srtText) {
  const errors = [];
  const rows = srtText.split('\n').filter((line) => line.startsWith('|'));
  const units = rows.find((line) => line.startsWith('| Reiteinheit, reine Reitzeit'));
  if (!units) errors.push('SRT terms: the row "Reiteinheit, reine Reitzeit" is missing');
  else if (!/pferdestall\/concept\.md/.test(units)) {
    errors.push('SRT terms: "Reiteinheit, reine Reitzeit" does not point to the stable concept');
  }
  if (!rows.includes(RITT_TERM))
    errors.push('SRT terms: the term "Ritt" is not the text from before STA-001');
  return errors;
}

// --- 4. references between the concepts ---------------------------------------------------------

const numbersIn = (list) => [...list.matchAll(/\d+/g)].map((m) => Number(m[0]));

/** Rule numbers of the stable concept that the SRT concept names. */
export function stableRuleRefs(srtText) {
  const refs = [];
  const patterns = [
    /Stall-Regeln? R?(\d+(?:(?:,| und) R?\d+)*)/g,
    /Regeln? (\d+(?:(?:,| und) \d+)*) des Stall-Konzepts/g,
    /Pferdestall-Konzept, Regel (\d+)/g,
    /\[Pferdestall\]\([^)]*\), Regel (\d+)/g,
  ];
  for (const pattern of patterns) {
    for (const m of srtText.matchAll(pattern)) refs.push(...numbersIn(m[1]));
  }
  return refs;
}

/** Rule numbers of the SRT concept that the stable concept names. */
export function srtRuleRefs(stableText) {
  const refs = [];
  const pattern =
    /(?:SRT-)?Regeln? (\d+(?:(?:,| und) \d+)*) (?:des|im) (?:Springreiten-Trainers|SRT-Konzepts)/g;
  for (const m of stableText.matchAll(pattern)) refs.push(...numbersIn(m[1]));
  return refs;
}

export function checkReferences({ srtText, stableText, archText }) {
  const errors = [];
  const stableRules = new Set(ruleNumbers(stableText));
  const srtRules = new Set(ruleNumbers(srtText));
  for (const n of stableRuleRefs(srtText)) {
    if (!stableRules.has(n)) errors.push(`SRT concept names stable rule ${n}: it does not exist`);
  }
  for (const n of srtRuleRefs(stableText)) {
    if (!srtRules.has(n)) errors.push(`stable concept names SRT rule ${n}: it does not exist`);
  }
  // sections: the tips section "Stall" (rule 37 of the stable concept, rule 56 of the SRT concept)
  if (!/Abschnitt „Stall["“]/.test(ruleBlock(stableText, 37) ?? '')) {
    errors.push('stable rule 37 does not name the section "Stall" of the tips');
  }
  if (!/Abschnitt „Stall["“]/.test(ruleBlock(srtText, 56) ?? '')) {
    errors.push('SRT rule 56 does not name the section "Stall" of the tips');
  }
  // the section of the architecture that the SRT concept names
  for (const m of srtText.matchAll(/Abschnitt „([^"“]+)["“]/g)) {
    if (m[1] === 'Stall') continue;
    if (archText !== undefined && sectionOf(archText, m[1]) === null) {
      errors.push(
        `SRT concept names the section "${m[1]}": it is not in the architecture of the stable`,
      );
    }
  }
  return errors;
}

// --- 5. places in README, CLAUDE.md and the SRT architecture ------------------------------------

export const DOC_PLACES = [
  { file: 'README.md', pattern: /Pferdestall|Stall/, label: 'the stable' },
  { file: 'README.md', pattern: /harness=stable/, label: 'the test page of the stable' },
  { file: 'README.md', pattern: /shot=/, label: 'the fixed cameras (shot) of the test page' },
  { file: 'README.md', pattern: /stepwise/, label: 'the stepwise tour' },
  {
    file: 'README.md',
    pattern:
      /Speicherstand[\s\S]{0,400}Pferde|Pferde[\s\S]{0,400}Speicherstand|SAVE_VERSION|Version 2/,
    label: 'the save game with horses and stable',
  },
  { file: 'CLAUDE.md', pattern: /Stall/, label: 'the stable in the layers' },
  {
    file: 'docs/specs/springreiten-trainer/architecture.md',
    pattern: /Szenen-Slot|scene slot/i,
    label: 'engine with scene slots',
  },
  {
    file: 'docs/specs/springreiten-trainer/architecture.md',
    pattern:
      /Spielstand[\s\S]{0,600}(Migration|migrier)|(Migration|migrier)[\s\S]{0,600}Spielstand/i,
    label: 'save game and migration',
  },
  {
    file: 'docs/specs/springreiten-trainer/architecture.md',
    pattern: /Abschnitte der Bedienungs-Tipps/,
    label: 'tips with sections',
  },
  {
    file: 'docs/specs/springreiten-trainer/architecture.md',
    pattern: /Stall-Atmosph/,
    label: 'stable atmosphere',
  },
  {
    file: 'docs/specs/springreiten-trainer/architecture.md',
    pattern: /estimateStableMB/,
    label: 'memory estimate of the stable',
  },
];

export function checkPlaces(readFile, places = DOC_PLACES) {
  const errors = [];
  for (const { file, pattern, label } of places) {
    const text = readFile(file);
    if (text === null) errors.push(`${file}: file is missing (${label})`);
    else if (!pattern.test(text)) errors.push(`${file}: does not mention ${label}`);
  }
  return errors;
}

// --- 6. search in the code ----------------------------------------------------------------------

export const FORBIDDEN_IN_SRC = /\bNotification\b|requestPermission|showNotification|PushManager/;
export const FORBIDDEN_COUNTING = /streak|getDay\(|getDate\(|toDateString/i;

/** Errors for every hit; `files` is `[{ path, text }]` of the non-test sources. */
export function searchCode({ src, logic }) {
  const errors = [];
  const scan = (files, pattern, what) => {
    for (const { path, text } of files) {
      text.split('\n').forEach((line, i) => {
        if (pattern.test(line)) errors.push(`${path}:${i + 1}: ${what}: ${line.trim()}`);
      });
    }
  };
  scan(src, FORBIDDEN_IN_SRC, 'notification in the code');
  scan(logic, FORBIDDEN_COUNTING, 'counting of days or streaks');
  return errors;
}

// --- 7. strikethrough in the tickets -----------------------------------------------------------

/** A `~~` pair of a ticket may span lines of one list item, but not a blank line or a heading. */
export function checkStrikethrough(path, text) {
  const errors = [];
  let open = null;
  let stray = false;
  let inFence = false;
  text.split('\n').forEach((raw, i) => {
    if (/^\s*(```|~~~)/.test(raw)) {
      inFence = !inFence;
      return;
    }
    if (inFence) return;
    // inline code is left out, unless a code span runs over the line break (odd count of backticks)
    const ticks = (raw.match(/`/g) ?? []).length;
    const line = ticks % 2 === 0 ? raw.replace(/`[^`]*`/g, '') : raw;
    const odd = (line.match(/~~/g) ?? []).length % 2 === 1;
    const breaks = line.trim() === '' || /^#{1,6} /.test(line);
    if (open !== null && breaks) {
      errors.push(`${path}:${open + 1}: a strikethrough is not closed before line ${i + 1}`);
      open = null;
      // the closing marker of the broken pair may sit on this heading or come later
      stray = !odd;
      return;
    }
    // a stray closing marker never reaches past the next blank line or heading
    if (breaks) stray = false;
    if (odd) {
      if (stray) stray = false;
      else open = open === null ? i : null;
    }
  });
  if (open !== null) errors.push(`${path}:${open + 1}: a strikethrough is never closed`);
  return errors;
}

// --- main ---------------------------------------------------------------------------------------

const isSource = (path) => path.endsWith('.js') && !path.endsWith('.test.js');

function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) out.push(...walk(path));
    else out.push(path);
  }
  return out;
}

export function run(root) {
  const read = (file) =>
    existsSync(join(root, file)) ? readFileSync(join(root, file), 'utf8') : null;
  const srtText = read('docs/features/springreiten-trainer/concept.md') ?? '';
  const stableText = read('docs/features/pferdestall/concept.md') ?? '';
  const archText = read('docs/specs/pferdestall/architecture.md') ?? '';

  const tasksDir = join(root, 'docs/features/pferdestall/tasks');
  const statusOf = (id) => {
    const file = readdirSync(tasksDir).find((name) => name.startsWith(`${id}-`));
    return file === undefined
      ? undefined
      : ticketStatus(readFileSync(join(tasksDir, file), 'utf8'));
  };

  const sources = (dir) =>
    existsSync(join(root, dir))
      ? walk(join(root, dir))
          .filter(isSource)
          .map((path) => ({ path: relative(root, path), text: readFileSync(path, 'utf8') }))
      : [];

  const ticketDirs = [
    'docs/features/pferdestall/tasks',
    'docs/features/springreiten-trainer/tasks',
  ];
  const strikes = ticketDirs.flatMap((dir) =>
    existsSync(join(root, dir))
      ? readdirSync(join(root, dir))
          .filter((name) => name.endsWith('.md'))
          .flatMap((name) =>
            checkStrikethrough(`${dir}/${name}`, readFileSync(join(root, dir, name), 'utf8')),
          )
      : [],
  );

  return [
    ...checkReleaseTable(archText, statusOf),
    ...strikes,
    ...checkImpactCoverage(stableText),
    ...checkSrtChanges(srtText),
    ...checkTerms(srtText),
    ...checkReferences({ srtText, stableText, archText }),
    ...checkPlaces(read),
    ...searchCode({
      src: sources('src'),
      logic: [...sources('src/domain'), ...sources('src/application')],
    }),
  ];
}

const here = dirname(fileURLToPath(import.meta.url));
if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
  const errors = run(resolve(here, '..'));
  if (errors.length > 0) {
    for (const error of errors) console.error(error);
    console.error(`${errors.length} error(s)`);
    process.exit(1);
  }
  console.log('check-stable-docs: all checks passed');
}
