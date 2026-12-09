import { describe, expect, it } from 'vitest';
import { bubblePlace, headRect, troughRect } from './bubble-place.js';

const rectOf = (c, size) => ({ x: c.x - size.width / 2, y: c.y - size.height, ...size });
const overlaps = (a, b) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

// the two window sizes of the project: tablet and phone (free area = the window without the HUD)
const SCREENS = {
  'tablet 1024x768': {
    free: { x: 90, y: 60, width: 850, height: 560 },
    mouth: { x: 520, y: 330 },
    neck: { x: 470, y: 290 },
    trough: { x: 600, y: 400 },
  },
  'phone 568x320': {
    free: { x: 60, y: 40, width: 450, height: 220 },
    mouth: { x: 300, y: 170 },
    neck: { x: 270, y: 150 },
    trough: { x: 350, y: 200 },
  },
};
const size = { width: 120, height: 36 };

describe('bubblePlace', () => {
  it.each(Object.entries(SCREENS))('%s: sits above the head and clear of the trough', (_, s) => {
    const head = headRect(s.mouth, s.neck);
    const scale = Math.hypot(s.mouth.x - s.neck.x, s.mouth.y - s.neck.y);
    const avoid = [troughRect(s.trough, scale)];
    for (const point of [s.mouth, s.neck, s.trough]) {
      const at = bubblePlace({ point, head, avoid, free: s.free, size });
      const rect = rectOf(at, size);
      expect(overlaps(rect, head)).toBe(false);
      expect(overlaps(rect, avoid[0])).toBe(false);
      expect(rect.x).toBeGreaterThanOrEqual(s.free.x);
      expect(rect.x + rect.width).toBeLessThanOrEqual(s.free.x + s.free.width);
      expect(rect.y).toBeGreaterThanOrEqual(s.free.y);
      expect(rect.y + rect.height).toBeLessThanOrEqual(s.free.y + s.free.height);
    }
  });

  it('goes to the side when there is no room above the head', () => {
    const free = { x: 0, y: 0, width: 400, height: 300 };
    const head = { x: 180, y: 20, width: 80, height: 60 }; // touches the top of the free area
    const at = bubblePlace({ point: { x: 220, y: 60 }, head, free, size });
    const rect = rectOf(at, size);
    expect(overlaps(rect, head)).toBe(false);
    expect(rect.y).toBeGreaterThanOrEqual(0);
  });

  it('without a head it sits above the point like before, inside the free area', () => {
    const free = { x: 0, y: 0, width: 400, height: 300 };
    expect(bubblePlace({ point: { x: 200, y: 150 }, free, size })).toEqual({ x: 200, y: 138 });
    const corner = bubblePlace({ point: { x: 0, y: 0 }, free, size });
    expect(corner.x).toBeGreaterThanOrEqual(size.width / 2);
    expect(corner.y).toBeGreaterThanOrEqual(size.height);
  });
});

describe('headRect and troughRect', () => {
  it('the head rectangle contains both points', () => {
    const r = headRect({ x: 100, y: 50 }, { x: 60, y: 20 });
    expect(r.x).toBeLessThan(60);
    expect(r.y).toBeLessThan(20);
    expect(r.x + r.width).toBeGreaterThan(100);
    expect(r.y + r.height).toBeGreaterThan(50);
  });
  it('the trough rectangle is centred on the point', () => {
    const r = troughRect({ x: 10, y: 20 }, 50);
    expect(r.x + r.width / 2).toBe(10);
    expect(r.y + r.height / 2).toBe(20);
  });
});
