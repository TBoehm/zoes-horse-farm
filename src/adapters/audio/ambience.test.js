import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { layers, makeRecorder } from '../../../tests/support/audio-recorder.js';
import {
  AMBIENCE_FADE_IN,
  AMBIENCE_FADE_OUT,
  AMBIENCE_KINDS,
  AMBIENCE_LEVEL,
  AMBIENCE_LOOKAHEAD,
  AMBIENCE_START_DELAY,
  STABLE_AMBIENCE,
  bird,
  createAmbienceRunner,
  planAmbience,
  playAmbienceEvent,
  shouldAmbienceRun,
} from './ambience.js';
import { mulberry32 } from './logic.js';
import * as sfx from './sfx.js';

const CARE_SOUNDS = ['chew', 'brush', 'dirtFall', 'water', 'snort', 'whinny', 'straw'];

describe('shouldAmbienceRun', () => {
  const base = { kind: 'stable', hidden: false, paused: false, muted: false };

  it('runs only for a known kind, in the foreground, not paused and not muted', () => {
    expect(AMBIENCE_KINDS).toEqual(['stable']);
    expect(shouldAmbienceRun(base)).toBe(true);
    expect(shouldAmbienceRun({ ...base, hidden: true })).toBe(false);
    expect(shouldAmbienceRun({ ...base, paused: true })).toBe(false);
    expect(shouldAmbienceRun({ ...base, muted: true })).toBe(false);
    expect(shouldAmbienceRun({ ...base, kind: null })).toBe(false);
    expect(shouldAmbienceRun({ ...base, kind: 'forest' })).toBe(false);
    expect(shouldAmbienceRun({ ...base, kind: undefined })).toBe(false);
  });
});

describe('planAmbience', () => {
  // Plans 600 s the way the runner does: every 0.25 s with a lookahead of 0.5 s
  function planLong(seed, seconds = 600) {
    const rng = mulberry32(seed);
    const events = [];
    let state = { nextTime: AMBIENCE_START_DELAY, last: null };
    for (let now = 0; now < seconds; now += 0.25) {
      const plan = planAmbience({
        now,
        nextTime: state.nextTime,
        last: state.last,
        lookahead: AMBIENCE_LOOKAHEAD,
        rng,
      });
      events.push(...plan.events);
      state = plan;
    }
    return events;
  }

  it('plans at least 170 events in 600 s, 1.2 to 3.5 s apart', () => {
    const events = planLong(4711);
    expect(events.length).toBeGreaterThanOrEqual(170);
    for (let i = 1; i < events.length; i++) {
      const gap = events[i].time - events[i - 1].time;
      expect(gap).toBeGreaterThanOrEqual(1.2 - 1e-9);
      expect(gap).toBeLessThanOrEqual(3.5 + 1e-9);
    }
  });

  it('uses all four voices and never the same voice twice in a row', () => {
    const events = planLong(4711);
    expect(new Set(events.map((e) => e.voice))).toEqual(
      new Set(['bird', 'straw', 'chew', 'snort']),
    );
    for (let i = 1; i < events.length; i++) {
      expect(events[i].voice).not.toBe(events[i - 1].voice);
    }
  });

  it('draws voices by weight', () => {
    const events = planLong(4711);
    const count = (name) => events.filter((e) => e.voice === name).length;
    expect(count('bird')).toBeGreaterThan(count('snort'));
    expect(count('straw')).toBeGreaterThan(count('snort'));
  });

  it('keeps every gain between 0.6 and 1', () => {
    for (const e of planLong(4711)) {
      expect(e.gain).toBeGreaterThanOrEqual(STABLE_AMBIENCE.minGain);
      expect(e.gain).toBeLessThanOrEqual(1);
    }
  });

  it('is reproducible: same seed, same sequence; another seed, another sequence', () => {
    const key = (events) => events.map((e) => `${e.voice}@${e.time.toFixed(6)}`).join();
    expect(key(planLong(4711, 60))).toBe(key(planLong(4711, 60)));
    expect(key(planLong(4711, 60))).not.toBe(key(planLong(99, 60)));
  });

  it('does not catch up after a long pause: restarts 0.3 s after now with one event', () => {
    const plan = planAmbience({
      now: 100,
      nextTime: 90,
      last: null,
      lookahead: AMBIENCE_LOOKAHEAD,
      rng: mulberry32(1),
    });
    expect(plan.events).toHaveLength(1);
    expect(plan.events[0].time).toBeCloseTo(100.3, 9);
    expect(plan.nextTime).toBeGreaterThanOrEqual(101.5 - 1e-9);
  });

  it('plays an event that is only a little late at once, not in the past', () => {
    const plan = planAmbience({
      now: 100,
      nextTime: 99.8,
      last: null,
      lookahead: AMBIENCE_LOOKAHEAD,
      rng: mulberry32(1),
    });
    expect(plan.events[0].time).toBe(100);
  });

  it('plans nothing when the next event is beyond the lookahead', () => {
    const plan = planAmbience({
      now: 10,
      nextTime: 12,
      last: 'bird',
      lookahead: AMBIENCE_LOOKAHEAD,
      rng: mulberry32(1),
    });
    expect(plan).toEqual({ events: [], nextTime: 12, last: 'bird' });
  });

  it('is frozen configuration', () => {
    expect(Object.isFrozen(STABLE_AMBIENCE)).toBe(true);
  });
});

describe('bird', () => {
  it('twitters with two to four sine chirps between 3.2 and 4.6 kHz and no noise', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const { voice, out, nodes } = makeRecorder(seed);
      bird(voice, out, 2);
      const all = layers(nodes);
      expect(all.every((l) => l.kind === 'osc')).toBe(true);
      expect(all.length).toBeGreaterThanOrEqual(2);
      expect(all.length).toBeLessThanOrEqual(4);
      for (const l of all) {
        expect(l.type).toBe('sine');
        expect(l.freq).toBeGreaterThanOrEqual(3200);
        expect(l.freq).toBeLessThanOrEqual(4600);
      }
    }
  });

  it('starts and ends silent and its oscillators stop after the envelope', () => {
    const { voice, out, nodes } = makeRecorder();
    bird(voice, out, 2);
    for (const l of layers(nodes)) {
      const calls = l.gainNode.gain.calls;
      expect(calls[0].v).toBeLessThanOrEqual(0.0001);
      expect(calls.at(-1).v).toBeLessThanOrEqual(0.0001);
      expect(l.source.started.t).toBe(l.start);
      expect(l.source.stopped).toBeGreaterThanOrEqual(l.end);
      expect(l.start).toBeGreaterThanOrEqual(2);
    }
  });
});

describe('playAmbienceEvent', () => {
  it('plays the voice at the event time through its own gain into `out`', () => {
    const { voice, out, nodes } = makeRecorder();
    playAmbienceEvent(voice, out, { voice: 'bird', time: 5, gain: 0.7 });
    const [eventGain] = nodes.filter((n) => n.kind === 'gain');
    expect(eventGain.gain.value).toBe(0.7);
    expect(eventGain.targets).toEqual([out]);
    const all = layers(nodes);
    expect(all.length).toBeGreaterThan(0);
    expect(Math.min(...all.map((l) => l.start))).toBe(5);
    for (const l of all) expect(l.gainNode.targets).toEqual([eventGain]);
  });

  it('knows the four voices of the ambience', () => {
    for (const name of ['bird', 'straw', 'chew', 'snort']) {
      const { voice, out, nodes } = makeRecorder();
      playAmbienceEvent(voice, out, { voice: name, time: 0, gain: 1 });
      expect(layers(nodes).length, name).toBeGreaterThan(0);
    }
  });
});

describe('quiet (A10)', () => {
  it('the bus level is at most 0.3 and no planned event is louder than 1', () => {
    expect(AMBIENCE_LEVEL).toBeLessThanOrEqual(0.3);
    const rng = mulberry32(7);
    const plan = planAmbience({ now: 0, nextTime: 0, lookahead: 600, rng });
    expect(plan.events.length).toBeGreaterThan(100);
    expect(Math.max(...plan.events.map((e) => e.gain))).toBeLessThanOrEqual(1);
  });

  it('even the loudest bird is quieter than the quietest care sound', () => {
    const peak = (play) => {
      const { voice, out, nodes } = makeRecorder();
      play(voice, out, 0);
      return Math.max(...layers(nodes).map((l) => l.peak));
    };
    const quietest = Math.min(...CARE_SOUNDS.map((name) => peak(sfx[name])));
    expect(peak(bird) * AMBIENCE_LEVEL).toBeLessThan(quietest);
  });

  it('does not use the whinny', () => {
    expect(STABLE_AMBIENCE.voices.map(([name]) => name)).not.toContain('whinny');
  });
});

describe('createAmbienceRunner', () => {
  let rec;
  let ctx;
  let destination;
  let runner;

  beforeEach(() => {
    vi.useFakeTimers();
    rec = makeRecorder();
    ctx = rec.voice.ctx;
    ctx.currentTime = 0;
    destination = rec.out;
    runner = createAmbienceRunner({ voice: rec.voice, rng: mulberry32(4711) });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const gainNodes = () => rec.nodes.filter((n) => n.kind === 'gain');

  it('start fades in with setTargetAtTime only, attaches to the destination and plays at once', () => {
    runner.start(ctx, destination);
    expect(runner.playing).toBe(true);
    const bus = gainNodes()[0];
    expect(bus.targets).toEqual([destination]);
    expect(bus.gain.calls).toEqual([
      { kind: 'set', v: 0, t: 0 },
      { kind: 'target', v: AMBIENCE_LEVEL, t: 0.02, timeConstant: AMBIENCE_FADE_IN },
    ]);
    // the planner already schedules the first sound (start delay 0.3 s < lookahead 0.5 s)
    expect(rec.nodes.length).toBeGreaterThan(1);
  });

  it('keeps scheduling new sounds over 600 s (in at least 150 ticks)', () => {
    runner.start(ctx, destination);
    let ticksWithNewNodes = 0;
    let known = rec.nodes.length;
    for (let i = 0; i < 2400; i++) {
      ctx.currentTime += 0.25;
      vi.advanceTimersByTime(250);
      if (rec.nodes.length > known) ticksWithNewNodes++;
      known = rec.nodes.length;
    }
    expect(ticksWithNewNodes).toBeGreaterThanOrEqual(150);
  });

  it('stop(false) fades out over 0.1 s, disconnects after 900 ms and schedules nothing more', () => {
    runner.start(ctx, destination);
    const bus = gainNodes()[0];
    ctx.currentTime = 5;
    runner.stop(false);
    expect(runner.playing).toBe(false);
    expect(bus.gain.calls.at(-1)).toEqual({
      kind: 'target',
      v: 0,
      t: 5,
      timeConstant: AMBIENCE_FADE_OUT,
    });
    vi.advanceTimersByTime(899);
    expect(bus.disconnected).toBe(false);
    vi.advanceTimersByTime(1);
    expect(bus.disconnected).toBe(true);
    const known = rec.nodes.length;
    ctx.currentTime += 10;
    vi.advanceTimersByTime(10_000);
    expect(rec.nodes.length).toBe(known);
  });

  it('stop(true) fades out over 0.02 s and disconnects after 250 ms', () => {
    runner.start(ctx, destination);
    const bus = gainNodes()[0];
    runner.stop(true);
    expect(bus.gain.calls.at(-1)).toMatchObject({ kind: 'target', v: 0, timeConstant: 0.02 });
    vi.advanceTimersByTime(249);
    expect(bus.disconnected).toBe(false);
    vi.advanceTimersByTime(1);
    expect(bus.disconnected).toBe(true);
  });

  it('freezes the running fade before fading out (hold, then target)', () => {
    runner.start(ctx, destination);
    const bus = gainNodes()[0];
    runner.stop(false);
    expect(bus.gain.calls.map((c) => c.kind).slice(-2)).toEqual(['cancel', 'target']);
  });

  it('a second start while running does nothing', () => {
    runner.start(ctx, destination);
    const known = rec.nodes.length;
    runner.start(ctx, destination);
    expect(rec.nodes.length).toBe(known);
    expect(gainNodes()[0].gain.calls).toHaveLength(2);
  });

  it('stop without a run does nothing', () => {
    expect(() => runner.stop(false)).not.toThrow();
    expect(() => runner.stop(true)).not.toThrow();
    expect(runner.playing).toBe(false);
    expect(rec.nodes).toHaveLength(0);
  });

  it('can start again after a stop, with a new bus', () => {
    runner.start(ctx, destination);
    runner.stop(true);
    ctx.currentTime = 20;
    runner.start(ctx, destination);
    expect(runner.playing).toBe(true);
    expect(gainNodes().filter((g) => g.targets[0] === destination)).toHaveLength(2);
  });

  it('clear only stops the timer', () => {
    runner.start(ctx, destination);
    const known = rec.nodes.length;
    runner.clear();
    ctx.currentTime += 30;
    vi.advanceTimersByTime(30_000);
    expect(rec.nodes.length).toBe(known);
    expect(gainNodes()[0].disconnected).toBe(false);
  });

  it('ignores a throwing disconnect', () => {
    runner.start(ctx, destination);
    gainNodes()[0].disconnect = () => {
      throw new Error('already gone');
    };
    runner.stop(true);
    expect(() => vi.advanceTimersByTime(300)).not.toThrow();
  });
});
