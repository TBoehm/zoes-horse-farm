import { describe, expect, it } from 'vitest';
import { REACTIONS } from '../../../../domain/stable/care.js';
import { CONCENTRATE_REACTIONS } from '../../../../domain/stable/feed.js';
import { SFX_NAMES } from '../../../audio/index.js';
import { TUNING } from '../../../../domain/sim/tuning.js';
import strings from '../../i18n/stable.js';
import { reactionView } from './reactions.js';

const EMOTES = ['content', 'nudge', 'snort', 'whinny', 'full', 'chew', 'drink'];
const IDS = [...REACTIONS, ...CONCENTRATE_REACTIONS, 'content'];

describe('reactions', () => {
  it('maps enjoysPet to the nudge movement, a snort and a friendly text', () => {
    expect(reactionView('enjoysPet')).toEqual({
      emote: 'nudge',
      sfx: ['snort'],
      burst: null,
      bubbleKey: 'stable.bubble.enjoysPet',
    });
  });

  it.each(IDS)('%s has a complete view', (id) => {
    const view = reactionView(id);
    expect(view).not.toBeNull();
    expect(view.emote === null || EMOTES.includes(view.emote)).toBe(true);
    for (const name of view.sfx) expect(SFX_NAMES).toContain(name);
    expect(['dust', 'straw', null]).toContain(view.burst);
    expect(view.bubbleKey).toBe(`stable.bubble.${id}`);
    if (view.sfxAtS !== undefined) {
      expect(view.sfxAtS).toHaveLength(view.sfx.length);
      for (const at of view.sfxAtS) expect(at).toBeGreaterThanOrEqual(0);
    }
  });

  it.each(IDS)('the text of %s exists in German and English, is short and friendly', (id) => {
    const key = reactionView(id).bubbleKey;
    for (const [lang, text] of [
      ['de', strings.de[key]],
      ['en', strings.en[key]],
    ]) {
      expect(text, `${lang} ${key}`).toBeTruthy();
      expect(text.length).toBeLessThanOrEqual(32);
    }
    expect(strings.de[key]).not.toMatch(/nicht|kein|schade|traurig/i);
    expect(strings.en[key]).not.toMatch(/\bnot\b|\bno\b|sad|sorry/i);
  });

  it('the portion of concentrate is chewed for as long as the horse eats at the trough', () => {
    const view = reactionView('concentrate');
    expect(view.emote).toBeNull();
    expect(view.sfx.every((name) => name === 'chew')).toBe(true);
    expect(view.sfxAtS[view.sfxAtS.length - 1]).toBeLessThan(TUNING.stable.feedWalk.eatS);
  });

  it('the satisfied reaction is content with a snort at 0.4 s and a whinny at 1.3 s', () => {
    expect(reactionView('content')).toEqual({
      emote: 'content',
      sfx: ['snort', 'whinny'],
      sfxAtS: [0.4, 1.3],
      burst: null,
      bubbleKey: 'stable.bubble.content',
    });
  });

  it('eating chews, drinking drinks with water, a full horse snorts without chewing', () => {
    expect(reactionView('eats')).toMatchObject({ emote: 'chew', sfx: ['chew'] });
    expect(reactionView('drinks')).toMatchObject({ emote: 'drink', sfx: ['water'] });
    expect(reactionView('full')).toMatchObject({ emote: 'full', sfx: ['snort'] });
    expect(reactionView('full').sfx).not.toContain('chew');
    expect(reactionView('notThirsty')).toMatchObject({ emote: 'full', sfx: [] });
  });

  it.each(['dirtFalls', 'spotDone', 'toolDone'])('%s brushes, drops dirt and raises dust', (id) => {
    expect(reactionView(id)).toMatchObject({ sfx: ['brush', 'dirtFall'], burst: 'dust' });
  });

  it.each(['alreadyClean', 'spotClean', 'toolClean'])(
    '%s brushes without movement, without dirt falling and without dust',
    (id) => {
      expect(reactionView(id)).toMatchObject({ emote: null, sfx: ['brush'], burst: null });
    },
  );

  it('the three clean reactions have their own bubble text key', () => {
    expect(reactionView('spotClean').bubbleKey).toBe('stable.bubble.spotClean');
    expect(reactionView('toolClean').bubbleKey).toBe('stable.bubble.toolClean');
    expect(reactionView('alreadyClean').bubbleKey).toBe('stable.bubble.alreadyClean');
  });

  it('bedding and mucking raise straw', () => {
    expect(reactionView('bedded')).toMatchObject({ sfx: ['straw'], burst: 'straw' });
    expect(reactionView('mucked')).toMatchObject({ sfx: ['straw'], burst: 'straw' });
  });

  it('the runs start without sound or movement', () => {
    for (const id of ['walkStart', 'washStart']) {
      expect(reactionView(id)).toMatchObject({ emote: null, sfx: [], burst: null });
    }
  });

  it('gives an independent copy', () => {
    const view = reactionView('content');
    view.sfx.push('hoof');
    view.sfxAtS.push(9);
    expect(reactionView('content').sfx).toEqual(['snort', 'whinny']);
    expect(reactionView('content').sfxAtS).toEqual([0.4, 1.3]);
  });

  it.each(['unknown', null, undefined, 42])('%s has no view', (id) => {
    expect(reactionView(id)).toBeNull();
  });
});
