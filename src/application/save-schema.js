// Save-game sections with field-by-field sanitizing (rule 47).
// Invalid or missing fields → default value, readable fields stay, unknown fields are preserved.

import { isPlainObject } from '../shared/math.js';
import { LANGS } from './languages.js';

export const SAVE_VERSION = 2;

const migrations = new Map();

/**
 * Registers the migration that brings a save game to `toVersion` (an integer >= 2, one per version).
 * `migrate(raw)` is pure: it sees the WHOLE raw save game and returns the migrated one.
 */
export function registerMigration({ toVersion, migrate }) {
  if (!Number.isInteger(toVersion) || toVersion < 2) {
    throw new Error(`Invalid migration version: ${toVersion}`);
  }
  if (migrations.has(toVersion)) throw new Error(`Migration ${toVersion} is already registered`);
  migrations.set(toVersion, migrate);
}

/**
 * Applies every migration above the stored version in ascending order (like redux-persist's
 * createMigrate). Pure: the input is not changed; anything but an object gives `{}`.
 */
export function migrateSave(raw) {
  if (!isPlainObject(raw)) return {};
  const from = Number.isInteger(raw.version) && raw.version >= 1 ? raw.version : 1;
  let out = { ...raw };
  const versions = [...migrations.keys()].filter((v) => v > from).sort((a, b) => a - b);
  for (const version of versions) out = { ...migrations.get(version)(structuredClone(out)) };
  return { ...out, version: Math.max(from, SAVE_VERSION) };
}

export const field = {
  enum: (values, fallback) => ({
    fallback,
    check: (v) => values.includes(v),
  }),
  bool: (fallback) => ({ fallback, check: (v) => typeof v === 'boolean' }),
  number: (min, max, fallback) => ({
    fallback,
    check: (v) => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max,
  }),
};

/** Builds a sanitizer from field specs. `fallback` may be a function of the env. */
export function objectSection(fields) {
  const resolve = (spec, env) =>
    typeof spec.fallback === 'function' ? spec.fallback(env) : spec.fallback;
  return {
    defaults(env) {
      const out = {};
      for (const [k, spec] of Object.entries(fields)) out[k] = resolve(spec, env);
      return out;
    },
    sanitize(raw, env) {
      const out = isPlainObject(raw) ? { ...raw } : {};
      for (const [k, spec] of Object.entries(fields)) {
        if (!spec.check(out[k])) out[k] = resolve(spec, env);
      }
      return out;
    },
  };
}

const sections = new Map();

export function registerSection(name, section) {
  sections.set(name, section);
}

export function getSections() {
  return sections;
}

export function addSettingsFields(fields) {
  settingsFields = { ...settingsFields, ...fields };
  registerSection('settings', objectSection(settingsFields));
}

let settingsFields = {
  lang: field.enum(LANGS, (env) => env.defaultLang ?? 'en'),
};
registerSection('settings', objectSection(settingsFields));
