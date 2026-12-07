import { describe, expect, it } from 'vitest';
import { SFX_NAMES } from '../../../audio/index.js';
import strings from '../../i18n/stable.js';
import { reactionView } from './reactions.js';

describe('reactions (STA-016a: petting only)', () => {
  it('maps enjoysPet to the nudge movement, a snort and a friendly text', () => {
    expect(reactionView('enjoysPet')).toEqual({
      emote: 'nudge',
      sfx: ['snort'],
      burst: null,
      bubbleKey: 'stable.bubble.enjoysPet',
    });
  });

  it('every sound of a reaction is a real effect', () => {
    for (const name of reactionView('enjoysPet').sfx) expect(SFX_NAMES).toContain(name);
  });

  it('the bubble text exists in German and English and is friendly', () => {
    const { bubbleKey } = reactionView('enjoysPet');
    expect(strings.de[bubbleKey]).toBeTruthy();
    expect(strings.en[bubbleKey]).toBeTruthy();
    expect(strings.de[bubbleKey]).not.toMatch(/nicht|kein|schade|traurig/i);
    expect(strings.en[bubbleKey]).not.toMatch(/\bnot\b|\bno\b|sad|sorry/i);
  });

  it('gives an independent copy', () => {
    const view = reactionView('enjoysPet');
    view.sfx.push('hoof');
    expect(reactionView('enjoysPet').sfx).toEqual(['snort']);
  });

  it.each(['unknown', null, undefined, 'eats', 42])('%s has no view yet', (id) => {
    expect(reactionView(id)).toBeNull();
  });
});
