// The gaits at the raised speeds of the concentrate feed (R47, SRT-R24): up to canterMax times the
// speed factor (horse and pony) the planted hooves do not slide, and the picture of the horse
// (coat, marking, size, gear) never reads the concentrate feed: only the speeds differ.
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { tuningForBoost } from '../../../domain/sim/boost-tuning.js';
import { tuningForSize } from '../../../domain/sim/size-tuning.js';
import { TUNING } from '../../../domain/sim/tuning.js';
import { createRng } from '../textures.js';
import { GAITS, blendedFrequency } from './gaits.js';
import { createMotion, stepMotion } from './motion.js';
import { PROFILES } from './profile.js';

// a planted hoof moves less than this relative to the ground per frame (m), as in continuity.test.js
const SLIDE = 0.001;
const DT = 1 / 60;

const boostedSpeeds = (size) => tuningForBoost(tuningForSize(size)).speeds;

/** Rides `gait` at constant `speed` for 6 s at 60 fps; returns the largest slide of a planted hoof. */
function worstSlide(gait, speed, profile) {
  const m = createMotion({ rng: createRng(5), profile });
  const state = { gait, speed, turnRate: 0, jump: null, hop: null, refusal: null };
  const prev = [null, null, null, null];
  let bodyZ = 0;
  let worst = 0;
  let planted = 0;
  for (let t = 0; t < 6; t += DT) {
    stepMotion(m, DT, state);
    bodyZ += speed * DT;
    m.legs.forEach((leg, k) => {
      const world = bodyZ + leg.dz;
      const down = leg.y === 0 && !leg.squaring;
      if (t > 2 && prev[k]?.down && down) {
        worst = Math.max(worst, Math.abs(world - prev[k].world));
        planted += 1;
      }
      prev[k] = { world, down };
    });
  }
  return { worst, planted };
}

describe.each(['horse', 'pony'])('gaits at the raised speeds (%s)', (size) => {
  const profile = PROFILES[size];
  const s = boostedSpeeds(size);

  it.each([
    ['trot', s.trotMedium],
    ['trot', s.trotMax],
    ['canter', s.canterMedium],
    ['canter', s.canterMax],
  ])('%s at %s m/s: no hoof slides on the ground', (gait, speed) => {
    const { worst, planted } = worstSlide(gait, speed, profile);
    expect(planted).toBeGreaterThan(50);
    expect(worst).toBeLessThanOrEqual(SLIDE);
  });

  it('the raised top speed is beyond the plain one (the test covers the new range)', () => {
    expect(s.canterMax).toBeGreaterThan(TUNING.speeds.canterMax);
    expect(s.trotMax).toBeGreaterThan(TUNING.speeds.trotMax);
  });
});

describe('cadence and stride at the raised speeds', () => {
  it('the cadence stays in the range of a real gait (1.2 to 2.2 strides per second)', () => {
    const s = boostedSpeeds('horse');
    for (const [gait, speed] of [
      ['trot', s.trotMax],
      ['canter', s.canterMax],
    ]) {
      const f = GAITS[gait].freq(speed);
      expect(f).toBeGreaterThan(1.2);
      expect(f).toBeLessThan(2.2);
    }
    const weights = { walk: 0, trot: 0, canter: 1, back: 0 };
    expect(blendedFrequency(weights, s.canterMax)).toBeGreaterThan(
      blendedFrequency(weights, TUNING.speeds.canterMax),
    );
  });

  it('the duty factor stays within the range of its gait above the plain top speed', () => {
    const s = boostedSpeeds('horse');
    const duty = GAITS.canter.duty(s.canterMax);
    expect(duty).toBeGreaterThan(0.25);
    expect(duty).toBeLessThanOrEqual(GAITS.canter.duty(TUNING.speeds.canterMin));
  });
});

describe('the picture of the horse does not read the concentrate feed (R47)', () => {
  const dir = new URL('.', import.meta.url);
  const sources = readdirSync(dir).filter((f) => f.endsWith('.js') && !f.endsWith('.test.js'));

  it('no file of the horse view reads boosted, TUNING.boost or tuningForBoost', () => {
    expect(sources.length).toBeGreaterThan(10);
    for (const file of sources) {
      const text = readFileSync(new URL(file, dir), 'utf8');
      // "boost" as a word of its own appears in comments about shine; the feed is never read
      expect(text, file).not.toMatch(/boosted|tuningForBoost|TUNING\.boost|\.boost\b|boost-tuning/);
    }
  });

  it('the ride screen gives the horse only coat, marking and size', () => {
    const screen = readFileSync(
      new URL('../../ui/screens/ride-screen.js', import.meta.url),
      'utf8',
    );
    const call = screen.match(/horse\.setAppearance\(\{([^}]*)\}\)/g) ?? [];
    expect(call.length).toBeGreaterThan(0);
    for (const c of call) expect(c).not.toMatch(/boost/i);
  });
});
