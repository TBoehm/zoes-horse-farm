import { describe, expect, it, vi } from 'vitest';
import { WATER_REPEAT_S } from '../../../audio/index.js';
import { createCareRunner } from './care-runner.js';

// Same guard as care-motion.test.js: the default of vitest.config.js (30 s) can run out on an
// overloaded CI host while the assertions still hold; 60 s here, a real hang still fails, only later.
vi.setConfig({ testTimeout: 60_000 });

const POINT = { x: 1, y: 2, z: 3 };

function setup({ outcome = { reaction: 'enjoysPet' }, duration = 0.9, horse = true } = {}) {
  const calls = [];
  const emote = vi.fn((kind) => {
    calls.push(`emote:${kind}`);
    return duration;
  });
  const runner = createCareRunner({
    careFor: vi.fn((box, action) => {
      calls.push(`careFor:${box}:${action.type}`);
      return outcome;
    }),
    reconcile: () => calls.push('reconcile'),
    horse: (box) => (horse ? { emote, box } : null),
    playSfx: (name) => calls.push(`sfx:${name}`),
    showBubble: (bubble) => calls.push(`bubble:${bubble.key}:${bubble.box}`),
  });
  return { runner, calls, emote };
}

describe('createCareRunner (petting)', () => {
  it('calls the care exactly once, then refreshes, then shows the reaction', () => {
    const { runner, calls } = setup();
    runner.run({ type: 'pet' }, 3, POINT);
    expect(calls).toEqual([
      'careFor:3:pet',
      'reconcile',
      'emote:nudge',
      'sfx:snort',
      'bubble:stable.bubble.enjoysPet:3',
    ]);
  });

  it('returns the outcome of the care', () => {
    const { runner } = setup({ outcome: { reaction: 'enjoysPet', cared: false } });
    expect(runner.run({ type: 'pet' }, 1, POINT)).toEqual({ reaction: 'enjoysPet', cared: false });
  });

  it('passes the point to the bubble', () => {
    const shown = [];
    const runner = createCareRunner({
      careFor: () => ({ reaction: 'enjoysPet' }),
      reconcile() {},
      horse: () => ({ emote: () => 0 }),
      playSfx() {},
      showBubble: (bubble) => shown.push(bubble),
    });
    runner.run({ type: 'pet' }, 2, POINT);
    expect(shown).toEqual([{ key: 'stable.bubble.enjoysPet', box: 2, point: POINT }]);
  });

  it('is busy exactly as long as the movement of the reaction lasts', () => {
    const { runner } = setup({ duration: 0.9 });
    expect(runner.busy).toBe(false);
    runner.run({ type: 'pet' }, 1, POINT);
    expect(runner.busy).toBe(true);
    runner.update(0.5);
    expect(runner.busy).toBe(true);
    runner.update(0.39);
    expect(runner.busy).toBe(true);
    runner.update(0.02);
    expect(runner.busy).toBe(false);
    runner.update(5);
    expect(runner.busy).toBe(false);
  });

  it('a duration of 0 (no movement yet) is never busy', () => {
    const { runner } = setup({ duration: 0 });
    runner.run({ type: 'pet' }, 1, POINT);
    expect(runner.busy).toBe(false);
  });

  it('a new call while busy starts the time again', () => {
    const { runner } = setup({ duration: 1 });
    runner.run({ type: 'pet' }, 1, POINT);
    runner.update(0.8);
    runner.run({ type: 'pet' }, 1, POINT);
    runner.update(0.8);
    expect(runner.busy).toBe(true);
    runner.update(0.3);
    expect(runner.busy).toBe(false);
  });

  it('an unknown reaction only refreshes the picture', () => {
    const { runner, calls, emote } = setup({ outcome: { reaction: 'somethingNew' } });
    runner.run({ type: 'pet' }, 1, POINT);
    expect(calls).toEqual(['careFor:1:pet', 'reconcile']);
    expect(emote).not.toHaveBeenCalled();
    expect(runner.busy).toBe(false);
  });

  it('no reaction at all (invalid action) only refreshes the picture', () => {
    const { runner, calls } = setup({ outcome: { reaction: null } });
    runner.run({ type: 'nonsense' }, 1, POINT);
    expect(calls).toEqual(['careFor:1:nonsense', 'reconcile']);
  });

  it('a box without a horse shows no movement but still plays the sound and the text', () => {
    const { runner, calls } = setup({ horse: false });
    runner.run({ type: 'pet' }, 1, POINT);
    expect(calls).toEqual([
      'careFor:1:pet',
      'reconcile',
      'sfx:snort',
      'bubble:stable.bubble.enjoysPet:1',
    ]);
    expect(runner.busy).toBe(false);
  });

  it('cancel ends the busy state', () => {
    const { runner } = setup({ duration: 2 });
    runner.run({ type: 'pet' }, 1, POINT);
    runner.cancel();
    expect(runner.busy).toBe(false);
  });
});

// --- STA-016b: satisfied reaction, deferral, registry, water ---------------------------------------

const STEP = 1 / 60;

/** A runner whose horse reports the duration per movement kind; `log` has every shown thing. */
function lab({ durations = { nudge: 2, chew: 3.5, drink: 5, content: 3.2, full: 2 } } = {}) {
  const log = [];
  let outcome = { reaction: 'eats', cared: false, newHorses: [] };
  const burst = vi.fn((kind, point) => log.push(`burst:${kind}:${point ? 'point' : 'none'}`));
  let time = 0;
  const horse = (box) => ({
    emote: (kind) => {
      log.push(`emote:${kind}:${box}`);
      return durations[kind] ?? 0;
    },
  });
  const runner = createCareRunner({
    careFor: vi.fn(() => outcome),
    reconcile: () => log.push('reconcile'),
    horse,
    playSfx: (name) => log.push(`sfx:${name}@${time.toFixed(2)}`),
    showBubble: (bubble) => log.push(`bubble:${bubble.key}`),
    burst,
  });
  return {
    runner,
    log,
    burst,
    set outcome(value) {
      outcome = value;
    },
    /** Runs `seconds` in steps of 1/60 s. */
    advance(seconds) {
      const steps = Math.round(seconds / STEP);
      for (let i = 0; i < steps; i++) {
        time += STEP;
        runner.update(STEP);
      }
    },
  };
}

describe('createCareRunner (satisfied reaction)', () => {
  it(
    'after the movement of the action comes the content reaction (W7)',
    { timeout: 10_000 },
    () => {
      const t = lab();
      t.outcome = { reaction: 'eats', cared: true, newHorses: [] };
      t.runner.run({ type: 'feed', item: 'hay' }, 2, POINT);
      expect(t.log).toEqual([
        'reconcile',
        'emote:chew:2',
        'sfx:chew@0.00',
        'bubble:stable.bubble.eats',
      ]);
      t.advance(3.4);
      expect(t.log).not.toContain('emote:content:2');
      t.advance(0.2);
      const start = t.log.indexOf('emote:content:2');
      expect(start).toBeGreaterThan(-1);
      expect(t.log[start + 1]).toBe('bubble:stable.bubble.content');
      t.advance(0.5);
      expect(t.log.filter((e) => e.startsWith('sfx:snort'))).toHaveLength(1);
      expect(t.log.some((e) => e.startsWith('sfx:whinny'))).toBe(false);
      t.advance(1.2);
      expect(t.log.filter((e) => e.startsWith('sfx:whinny'))).toHaveLength(1);
      const snortAt = Number(t.log.find((e) => e.startsWith('sfx:snort')).split('@')[1]);
      const whinnyAt = Number(t.log.find((e) => e.startsWith('sfx:whinny')).split('@')[1]);
      expect(whinnyAt - snortAt).toBeCloseTo(0.9, 1);
    },
  );

  it('a reaction without movement is followed by content at once', () => {
    const t = lab();
    t.outcome = { reaction: 'bedded', cared: true, newHorses: [] };
    t.runner.run({ type: 'bed' }, 1, POINT);
    expect(t.log).toContain('emote:content:1');
    expect(t.log.indexOf('bubble:stable.bubble.bedded')).toBeLessThan(
      t.log.indexOf('emote:content:1'),
    );
  });

  it('no content without cared', { timeout: 10_000 }, () => {
    const t = lab();
    t.runner.run({ type: 'feed' }, 2, POINT);
    t.advance(6);
    expect(t.log).not.toContain('emote:content:2');
  });

  it(
    'a new tap plays its reaction at once and content follows after it, only one waits',
    { timeout: 10_000 },
    () => {
      const t = lab();
      t.outcome = { reaction: 'eats', cared: true, newHorses: [] };
      t.runner.run({ type: 'feed' }, 2, POINT);
      t.advance(1);
      t.outcome = { reaction: 'enjoysPet', cared: false, newHorses: [] };
      t.runner.run({ type: 'pet' }, 2, POINT);
      expect(t.log).toContain('emote:nudge:2');
      t.outcome = { reaction: 'eats', cared: true, newHorses: [] };
      t.runner.run({ type: 'feed' }, 2, POINT);
      t.advance(10);
      expect(t.log.filter((e) => e === 'emote:content:2')).toHaveLength(1);
    },
  );

  it('wash and dryWalk wait for runEnded before content (W8, W14)', { timeout: 10_000 }, () => {
    for (const reaction of ['washStart', 'walkStart']) {
      const t = lab();
      const heard = [];
      t.runner.onNewHorses((list) => heard.push(list));
      t.outcome = { reaction, cared: true, newHorses: [7] };
      t.runner.run({ type: reaction === 'washStart' ? 'wash' : 'dryWalk' }, 4, null);
      expect(heard).toEqual([[7]]);
      expect(t.runner.busy).toBe(true);
      t.advance(8);
      expect(t.log).not.toContain('emote:content:4');
      t.runner.runEnded();
      expect(t.log).toContain('emote:content:4');
      t.runner.runEnded();
      expect(t.log.filter((e) => e === 'emote:content:4')).toHaveLength(1);
    }
  });

  it('runEnded without a waiting content does nothing', () => {
    const t = lab();
    t.runner.runEnded();
    expect(t.log).toEqual([]);
    expect(t.runner.busy).toBe(false);
  });

  it(
    'content(box, { done }) shows the same reaction and calls done once after the movement (W9)',
    { timeout: 10_000 },
    () => {
      const t = lab();
      const done = vi.fn();
      t.runner.content(3, { done });
      expect(t.log).toContain('emote:content:3');
      expect(t.log).toContain('bubble:stable.bubble.content');
      expect(done).not.toHaveBeenCalled();
      t.advance(3.1);
      expect(done).not.toHaveBeenCalled();
      t.advance(0.2);
      expect(done).toHaveBeenCalledTimes(1);
      t.advance(2);
      expect(done).toHaveBeenCalledTimes(1);
    },
  );

  it('done is never called synchronously, not even without a horse', () => {
    const t = lab({ durations: {} });
    const done = vi.fn();
    t.runner.content(3, { done });
    expect(done).not.toHaveBeenCalled();
    t.advance(STEP);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it('done is called once when another reaction replaces the content movement', () => {
    const t = lab();
    const done = vi.fn();
    t.runner.content(3, { done });
    t.advance(1);
    t.runner.run({ type: 'pet' }, 3, POINT);
    expect(done).toHaveBeenCalledTimes(1);
    t.advance(5);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it('done is called once on cancel, also for a content that still waits', () => {
    const t = lab();
    const first = vi.fn();
    t.runner.content(3, { done: first });
    t.runner.cancel();
    expect(first).toHaveBeenCalledTimes(1);
    const second = vi.fn();
    t.outcome = { reaction: 'eats', cared: false, newHorses: [] };
    t.runner.run({ type: 'feed' }, 3, POINT);
    t.runner.content(3, { done: second });
    expect(t.log.filter((e) => e === 'emote:content:3')).toHaveLength(1);
    t.runner.cancel();
    expect(second).toHaveBeenCalledTimes(1);
    expect(t.runner.busy).toBe(false);
  });

  it('a second content call replaces the waiting one and finishes its done', () => {
    const t = lab();
    t.outcome = { reaction: 'eats', cared: false, newHorses: [] };
    t.runner.run({ type: 'feed' }, 3, POINT);
    const first = vi.fn();
    const second = vi.fn();
    t.runner.content(3, { done: first });
    t.runner.content(3, { done: second });
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).not.toHaveBeenCalled();
  });

  it('is busy exactly 2 s for a movement of 2 s (W10)', { timeout: 10_000 }, () => {
    const t = lab({ durations: { nudge: 2 } });
    t.outcome = { reaction: 'enjoysPet', cared: false, newHorses: [] };
    t.runner.run({ type: 'pet' }, 1, POINT);
    t.advance(2 - STEP);
    expect(t.runner.busy).toBe(true);
    t.advance(STEP);
    expect(t.runner.busy).toBe(false);
  });
});

describe('createCareRunner (new horses, dust, run order)', () => {
  it('tells every listener the new horses once, after the refresh and before the reaction (W13)', () => {
    const t = lab();
    const heard = [];
    const off = t.runner.onNewHorses((list) => {
      heard.push(list);
      t.log.push('newHorses');
    });
    t.outcome = { reaction: 'eats', cared: true, newHorses: [7] };
    t.runner.run({ type: 'feed' }, 1, POINT);
    expect(heard).toEqual([[7]]);
    expect(t.log.slice(0, 3)).toEqual(['reconcile', 'newHorses', 'emote:chew:1']);
    off();
    t.runner.run({ type: 'feed' }, 1, POINT);
    expect(heard).toHaveLength(1);
  });

  it('works without a listener and ignores an empty or missing list', () => {
    const t = lab();
    t.outcome = { reaction: 'eats', cared: false, newHorses: [5] };
    expect(() => t.runner.run({ type: 'feed' }, 1, POINT)).not.toThrow();
    const heard = vi.fn();
    t.runner.onNewHorses(heard);
    for (const newHorses of [[], undefined]) {
      t.outcome = { reaction: 'eats', cared: false, newHorses };
      t.runner.run({ type: 'feed' }, 1, POINT);
    }
    expect(heard).not.toHaveBeenCalled();
  });

  it('uses the outcome of the options instead of the care rule', () => {
    const careFor = vi.fn(() => ({ reaction: null }));
    const shown = [];
    const runner = createCareRunner({
      careFor,
      reconcile() {},
      horse: () => null,
      playSfx() {},
      showBubble: (b) => shown.push(b.key),
    });
    runner.run({ type: 'x' }, 1, POINT, { outcome: { reaction: 'eats' } });
    expect(careFor).not.toHaveBeenCalled();
    expect(shown).toEqual(['stable.bubble.eats']);
  });

  it('raises dust or straw at the point, only with a point', () => {
    const t = lab();
    t.outcome = { reaction: 'dirtFalls', cared: false, newHorses: [] };
    t.runner.run({ type: 'groom' }, 1, POINT);
    expect(t.burst).toHaveBeenCalledWith('dust', POINT);
    t.burst.mockClear();
    t.runner.run({ type: 'groom' }, 1, null);
    expect(t.burst).not.toHaveBeenCalled();
    t.outcome = { reaction: 'mucked', cared: false, newHorses: [] };
    t.runner.run({ type: 'box' }, 1, POINT);
    expect(t.burst).toHaveBeenCalledWith('straw', POINT);
  });

  it('works without a burst function', () => {
    const runner = createCareRunner({
      careFor: () => ({ reaction: 'dirtFalls' }),
      reconcile() {},
      horse: () => null,
      playSfx() {},
      showBubble() {},
    });
    expect(() => runner.run({ type: 'x' }, 1, POINT)).not.toThrow();
  });

  it('plays the sounds of a reaction in order', () => {
    const t = lab();
    t.outcome = { reaction: 'toolDone', cared: false, newHorses: [] };
    t.runner.run({ type: 'groom' }, 1, POINT);
    expect(t.log.filter((e) => e.startsWith('sfx:'))).toEqual([
      'sfx:brush@0.00',
      'sfx:dirtFall@0.00',
    ]);
  });
});

describe('createCareRunner (water)', () => {
  it('washing plays no water by itself (W11)', { timeout: 10_000 }, () => {
    const t = lab();
    t.outcome = { reaction: 'washStart', cared: false, newHorses: [] };
    t.runner.run({ type: 'wash' }, 1, null);
    t.advance(3);
    expect(t.log.some((e) => e.startsWith('sfx:water'))).toBe(false);
  });

  it(
    'waterOn plays at once and then every WATER_REPEAT_S, waterOff stops it (W11)',
    { timeout: 10_000 },
    () => {
      const t = lab();
      t.runner.waterOn();
      t.runner.waterOn();
      const times = () =>
        t.log.filter((e) => e.startsWith('sfx:water')).map((e) => Number(e.split('@')[1]));
      expect(times()).toEqual([0]);
      t.advance(2);
      const all = times();
      expect(all.length).toBeGreaterThanOrEqual(5);
      for (let i = 1; i < all.length; i++) {
        expect(Math.abs(all[i] - all[i - 1] - WATER_REPEAT_S)).toBeLessThanOrEqual(STEP + 1e-9);
      }
      t.runner.waterOff();
      const count = all.length;
      t.advance(2);
      expect(times()).toHaveLength(count);
    },
  );

  it('cancel switches the water off', () => {
    const t = lab();
    t.runner.waterOn();
    t.runner.cancel();
    t.advance(2);
    expect(t.log.filter((e) => e.startsWith('sfx:water'))).toHaveLength(1);
  });

  it('washing and runEnded without waterOn make no water (W12)', () => {
    const t = lab();
    t.outcome = { reaction: 'washStart', cared: true, newHorses: [] };
    t.runner.run({ type: 'wash' }, 1, null);
    t.runner.runEnded();
    t.advance(2);
    expect(t.log.some((e) => e.startsWith('sfx:water'))).toBe(false);
  });

  it('waterOff without waterOn does nothing and waterOn works again afterwards', () => {
    const t = lab();
    expect(() => t.runner.waterOff()).not.toThrow();
    t.runner.waterOn();
    t.runner.waterOff();
    t.runner.waterOn();
    expect(t.log.filter((e) => e.startsWith('sfx:water'))).toHaveLength(2);
  });
});
