// The `stable` area of the save game (stable concept R3, R28, R32, SRT-R43, SRT-R47): up to eight
// horses, the selected one, the cared-for counter, the met move-in conditions and the name answer.
// Importing this module registers the area, the migration from version 1 and `stableHelpSeen`.
import { isPlainObject } from '../shared/math.js';
import { BOX_COUNT } from '../domain/stable/boxes.js';
import { createStartHorse, sanitizeHorse } from '../domain/stable/horse-record.js';
import { addSettingsFields, field, registerMigration, registerSection } from './save-schema.js';

const isBox = (value) => Number.isInteger(value) && value >= 1 && value <= BOX_COUNT;

/** The area of a new save game: only the start horse in box 1. A new object every time. */
export function stableDefaults() {
  return {
    horses: { 1: createStartHorse() },
    selectedBox: 1,
    caredCount: 0,
    metBoxes: [],
    nameAnswered: false,
  };
}

function sanitizeHorses(raw) {
  const horses = isPlainObject(raw) ? { ...raw } : {};
  horses[1] = sanitizeHorse(horses[1], 1);
  for (let box = 2; box <= BOX_COUNT; box++) {
    if (isPlainObject(horses[box])) horses[box] = sanitizeHorse(horses[box], box);
    else delete horses[box];
  }
  return horses;
}

/**
 * Makes saved data readable: always a new, complete area. Unreadable fields fall back to the
 * defaults, readable ones stay, unknown fields (also keys of `horses` outside 1-8) are kept.
 */
export function sanitizeStable(raw) {
  if (!isPlainObject(raw)) return stableDefaults();
  const horses = sanitizeHorses(raw.horses);
  const occupied = [];
  for (let box = 2; box <= BOX_COUNT; box++) if (box in horses) occupied.push(box);
  const listed = Array.isArray(raw.metBoxes)
    ? raw.metBoxes.filter((box) => isBox(box) && box >= 2)
    : [];
  return {
    ...raw,
    horses,
    selectedBox: isBox(raw.selectedBox) && raw.selectedBox in horses ? raw.selectedBox : 1,
    caredCount:
      typeof raw.caredCount === 'number' && Number.isFinite(raw.caredCount) && raw.caredCount >= 0
        ? Math.floor(raw.caredCount)
        : 0,
    metBoxes: [...new Set([...listed, ...occupied])].sort((a, b) => a - b),
    nameAnswered: typeof raw.nameAnswered === 'boolean' ? raw.nameAnswered : false,
  };
}

registerSection('stable', { defaults: stableDefaults, sanitize: sanitizeStable });

// "Stable" part of the tips closed with "Got it" at least once (stable concept R37)
addSettingsFields({ stableHelpSeen: field.bool(false) });

// Version 1 → 2: the single horse becomes the start horse in box 1. `raw.horse` stays untouched.
registerMigration({
  toVersion: 2,
  migrate(raw) {
    if (raw.stable !== undefined || !isPlainObject(raw.horse)) return raw;
    return {
      ...raw,
      stable: {
        horses: { 1: createStartHorse(raw.horse) },
        selectedBox: 1,
        caredCount: 0,
        metBoxes: [],
        nameAnswered: raw.horse.nameAnswered === true,
      },
    };
  },
});
