// Horse use cases for the name question and "My horse": always the horse in box 1 (the start horse).
// Name rules live in domain/horse; this service validates through them and calls the stable service,
// which is the only writer of the stable area.
import { COATS, MARKINGS, SIZES } from '../domain/horse/appearance.js';
import { cleanName, NAME_MAX_LENGTH } from '../domain/horse/horse-name.js';
import {
  horseView,
  renameHorse,
  setHorseAppearance,
  setNameAnswered,
  stableView,
} from './stable-service.js';

/** Longest name the rules accept (single constant, defined in the domain). */
export { NAME_MAX_LENGTH };

const START_BOX = 1;

export const isValidName = (input) => cleanName(input) !== null;

/**
 * True while the first-start name question was neither answered nor skipped (rule 43).
 * A horse with an own name never needs the question (an older save with a name but no flag).
 */
export function needsNamePrompt(store) {
  return !stableView(store).nameAnswered && horseView(store, START_BOX).name === null;
}

/**
 * One rule for the name prompt (`answerName`) and for renaming (`rename`): typing the language
 * default name does not make a custom name (name stays null); any other valid name does. Either
 * way the question is answered. An invalid name is not saved, the last valid name stays (rule 43).
 * @param {{ defaultName?: string }} [options] the language default name
 * @returns {boolean} false if the input is invalid (nothing is saved)
 */
function saveName(store, input, options) {
  if (!renameHorse(store, START_BOX, input, options)) return false;
  setNameAnswered(store);
  return true;
}

/** Saves the answer to the name question (first start). See `saveName`. */
export const answerName = saveName;

/** Renames the horse. See `saveName`. */
export const rename = saveName;

/** "Skip": the language default name stays, the question counts as answered. */
export function skipName(store) {
  setNameAnswered(store);
}

/** The selectable sizes, coats and markings (new lists on every call). */
export function appearanceOptions() {
  return { sizes: [...SIZES], coats: [...COATS], markings: [...MARKINGS] };
}

/**
 * Saves coat and/or marking (values outside the choices are ignored).
 * @returns {{ coat: string, marking: string }} the saved appearance
 */
export function setAppearance(store, { coat, marking } = {}) {
  const { coat: savedCoat, marking: savedMarking } = setHorseAppearance(store, START_BOX, {
    coat,
    marking,
  });
  return { coat: savedCoat, marking: savedMarking };
}

/** Own name, else the language default name. */
export function displayName(horse, defaultName) {
  return horse?.name ?? defaultName;
}
