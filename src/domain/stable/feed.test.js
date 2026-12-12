import { describe, expect, it } from 'vitest';
import { createMoveInHorse } from './horse-record.js';
import { CONCENTRATE_REACTIONS, CONCENTRATES, giveConcentrate } from './feed.js';

describe('concentrate feed (R46, R47)', () => {
  it('has the three kinds oats, muesli and pellets', () => {
    expect(CONCENTRATES).toEqual(['oats', 'muesli', 'pellets']);
    expect(Object.isFrozen(CONCENTRATES)).toBe(true);
  });

  it('has the two reactions', () => {
    expect(CONCENTRATE_REACTIONS).toEqual(['concentrate', 'alreadyBoosted']);
  });

  it.each(CONCENTRATES)('%s: sets the unused portion and reacts with "concentrate"', (kind) => {
    const horse = createMoveInHorse(2);
    const out = giveConcentrate(horse, kind);
    expect(out.reaction).toBe('concentrate');
    expect(out.record.boost).toBe(true);
    expect(out.record).not.toBe(horse);
    expect(horse.boost).toBe(false);
  });

  it('changes nothing but the portion: needs, extras, box state, blanket, name and looks', () => {
    const horse = {
      ...createMoveInHorse(3),
      name: 'Bella',
      extrasGiven: 2,
      boxState: 'mucked',
      blanket: true,
      needs: { hunger: true, thirst: true, sweaty: true, grooming: null },
    };
    const { record } = giveConcentrate(horse, 'muesli');
    expect(record).toEqual({ ...horse, boost: true });
  });

  it('a horse that has its portion already reacts with "alreadyBoosted" and stays the same', () => {
    const horse = { ...createMoveInHorse(2), boost: true };
    for (const kind of CONCENTRATES) {
      const out = giveConcentrate(horse, kind);
      expect(out.reaction).toBe('alreadyBoosted');
      expect(out.record).toBe(horse);
    }
  });

  it('an unknown kind changes nothing and has no reaction', () => {
    const horse = createMoveInHorse(2);
    for (const kind of ['hay', 'carrot', '', null, undefined, 3]) {
      const out = giveConcentrate(horse, kind);
      expect(out.reaction).toBeNull();
      expect(out.record).toBe(horse);
    }
  });
});
