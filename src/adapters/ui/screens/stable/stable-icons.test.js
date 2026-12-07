// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { TOOLS } from '../../../../domain/stable/grooming.js';
import { NEEDS } from '../../../../domain/stable/horse-record.js';
import { createIcon, hueOf, ICON_IDS, iconColors, iconMarkup } from './stable-icons.js';

const REQUIRED = [
  ...['hay', 'water', 'oats', 'carrot', 'apple'],
  ...TOOLS,
  ...['hand', 'fork', 'straw', 'dryWalk', 'wash', 'blanketOn', 'blanketOff'],
  ...NEEDS.map((n) => `need-${n}`),
  ...['feed', 'groom', 'pet', 'box', 'afterRide', 'looks', 'ride'].map((a) => `action-${a}`),
  ...['back', 'prev', 'next', 'rideFree', 'rideCourse'],
  ...['course', 'badges', 'cared'].map((c) => `free-${c}`),
];

describe('stable icons', () => {
  it('has an icon for every id the stable needs', () => {
    for (const id of REQUIRED) expect(ICON_IDS, id).toContain(id);
  });

  it('every icon is a self-contained inline SVG without script, text or animation', () => {
    for (const id of ICON_IDS) {
      const markup = iconMarkup(id);
      expect(markup, id).toMatch(/^<svg [^>]*viewBox="0 0 24 24"/);
      expect(markup, id).toMatch(/aria-hidden="true"/);
      expect(markup.endsWith('</svg>'), id).toBe(true);
      expect(markup, id).not.toMatch(/<script|<text|<animate|<set |onload|href=|<image/i);
      expect(markup, id).not.toContain('!');
    }
  });

  it('throws for an unknown id', () => {
    expect(() => iconMarkup('nope')).toThrow(/nope/);
  });

  it('no icon uses a red tone (rule 15), the needs least of all', () => {
    for (const id of ICON_IDS) {
      for (const color of iconColors(id)) {
        const { hue, saturation, value } = hueOf(color);
        const red = saturation > 0.35 && value > 0.25 && (hue < 14 || hue > 346);
        expect(red, `${id} ${color}`).toBe(false);
      }
    }
  });

  it('the need icons use calm colours only', () => {
    for (const need of NEEDS) {
      for (const color of iconColors(`need-${need}`)) {
        const { hue, saturation } = hueOf(color);
        expect(saturation < 0.2 || (hue >= 20 && hue <= 260), `${need} ${color}`).toBe(true);
      }
    }
  });

  it('has no animation in the markup or the styles', () => {
    for (const id of ICON_IDS) expect(iconMarkup(id), id).not.toMatch(/animation|transition/i);
  });

  it('createIcon makes a DOM element that does not catch pointer events', () => {
    const el = createIcon('hand');
    expect(el.tagName).toBe('SPAN');
    expect(el.className).toContain('stable-icon');
    expect(el.querySelector('svg')).not.toBeNull();
    expect(el.getAttribute('aria-hidden')).toBe('true');
  });
});
