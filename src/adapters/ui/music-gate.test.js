import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMusicGate } from './music-gate.js';

let calls;
let gate;

beforeEach(() => {
  vi.useFakeTimers();
  calls = [];
  gate = createMusicGate((value) => calls.push(value));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('music gate (music per screen, optionally delayed)', () => {
  it('passes the music wish of a screen on immediately', () => {
    gate.onScreen({ music: true });
    gate.onScreen({ music: false });
    expect(calls).toEqual([true, false]);
  });

  it('starts the music after the delay of the screen, not before', () => {
    gate.onScreen({ music: false });
    calls.length = 0;
    gate.onScreen({ music: true, musicDelayMs: 1500 });
    vi.advanceTimersByTime(1499);
    expect(calls).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(calls).toEqual([true]);
  });

  it('leaving the screen before the delay is over cancels the start', () => {
    gate.onScreen({ music: true, musicDelayMs: 1500 });
    vi.advanceTimersByTime(500);
    gate.onScreen({ music: false });
    vi.advanceTimersByTime(5000);
    expect(calls).toEqual([false]);
  });

  it('a newer screen replaces a pending delayed start', () => {
    gate.onScreen({ music: true, musicDelayMs: 1500 });
    vi.advanceTimersByTime(500);
    gate.onScreen({ music: true });
    expect(calls).toEqual([true]);
    vi.advanceTimersByTime(5000);
    expect(calls).toEqual([true]);
  });

  it('music that already plays is not delayed again (e.g. language change on the screen)', () => {
    gate.onScreen({ music: true });
    calls.length = 0;
    gate.onScreen({ music: true, musicDelayMs: 1500 });
    expect(calls).toEqual([true]);
  });
});

describe('ambience per screen (rule 35)', () => {
  let ambienceCalls;
  let ordered;

  beforeEach(() => {
    ambienceCalls = [];
    ordered = [];
    gate = createMusicGate(
      (value) => {
        calls.push(value);
        ordered.push(`music:${value}`);
      },
      (kind) => {
        ambienceCalls.push(kind);
        ordered.push(`ambience:${kind}`);
      },
    );
  });

  it('passes the ambience of every screen on, "stable" or null', () => {
    gate.onScreen({ music: true });
    gate.onScreen({ music: false, ambience: 'stable' });
    gate.onScreen({ music: false });
    expect(ambienceCalls).toEqual([null, 'stable', null]);
  });

  it('an ambience beats the melody, also when the screen asks for music and a delay', () => {
    gate.onScreen({ music: true, ambience: 'stable' });
    gate.onScreen({ music: true, musicDelayMs: 1500, ambience: 'stable' });
    vi.advanceTimersByTime(5000);
    expect(calls).toEqual([false, false]);
    expect(ambienceCalls).toEqual(['stable', 'stable']);
  });

  it('menu to stable to menu: melody off, ambience on, then ambience off, melody on', () => {
    gate.onScreen({ music: true });
    ordered.length = 0;
    gate.onScreen({ music: false, ambience: 'stable' });
    expect(ordered).toEqual(['music:false', 'ambience:stable']);
    ordered.length = 0;
    gate.onScreen({ music: true });
    expect(ordered).toEqual(['ambience:null', 'music:true']);
  });

  it('two screens with the ambience in a row ask for it twice and never for null', () => {
    gate.onScreen({ music: false, ambience: 'stable' });
    gate.onScreen({ music: false, ambience: 'stable' });
    expect(ambienceCalls).toEqual(['stable', 'stable']);
  });

  it('a waiting delayed melody is dropped when a screen with an ambience comes', () => {
    gate.onScreen({ music: true, musicDelayMs: 1500 });
    vi.advanceTimersByTime(500);
    gate.onScreen({ music: false, ambience: 'stable' });
    vi.advanceTimersByTime(5000);
    expect(calls).toEqual([false]);
    expect(ambienceCalls).toEqual([null, 'stable']);
  });

  it('results: no ambience at once, the melody after the delay', () => {
    gate.onScreen({ music: false, ambience: 'stable' });
    ordered.length = 0;
    gate.onScreen({ music: true, musicDelayMs: 1500 });
    expect(ordered).toEqual(['ambience:null']);
    vi.advanceTimersByTime(1499);
    expect(ordered).toEqual(['ambience:null']);
    vi.advanceTimersByTime(1);
    expect(ordered).toEqual(['ambience:null', 'music:true']);
  });

  it('works without an ambience callback and ignores non-string values', () => {
    const plain = createMusicGate((v) => calls.push(v));
    expect(() => plain.onScreen({ music: true, ambience: 'stable' })).not.toThrow();
    gate.onScreen({ music: true, ambience: 5 });
    gate.onScreen({ music: true, ambience: '' });
    expect(ambienceCalls).toEqual([null, null]);
  });
});
