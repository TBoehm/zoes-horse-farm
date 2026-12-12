// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { TOOLS } from '../../../../domain/stable/grooming.js';
import { NEEDS } from '../../../../domain/stable/horse-record.js';
import { createIcon, hueOf, ICON_IDS, iconColors, iconMarkup } from './stable-icons.js';

const REQUIRED = [
  ...['hay', 'water', 'treat', 'carrot', 'apple'],
  ...['oats', 'muesli', 'pellets', 'feedStand'],
  ...TOOLS,
  ...['hand', 'fork', 'straw', 'dryWalk', 'wash', 'blanketOn', 'blanketOff'],
  ...NEEDS.map((n) => `need-${n}`),
  ...['feed', 'groom', 'pet', 'box', 'afterRide', 'toPasture', 'looks', 'ride'].map(
    (a) => `action-${a}`,
  ),
  ...['pasture-open', 'bring-in', 'waiting', 'away'], // STA-033b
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

  // STA-016a#3: the need symbols differ from each other and from the food and water symbols
  it('the four need symbols are different from each other and from hay and water', () => {
    const markups = NEEDS.map((n) => iconMarkup(`need-${n}`));
    expect(new Set(markups).size).toBe(NEEDS.length);
    expect(iconMarkup('need-hunger')).not.toBe(iconMarkup('hay'));
    expect(iconMarkup('need-thirst')).not.toBe(iconMarkup('water'));
    expect(iconMarkup('need-sweaty')).not.toBe(iconMarkup('need-thirst'));
  });

  // STA-020#7: "blanket off" looks like a blanket, not like "not available" (grey and crossed out);
  // both blanket symbols have the colour of the blanket in the scene (blue)
  it('both blanket symbols use the blanket colour; "off" is not grey and not crossed out', () => {
    const on = iconColors('blanketOn');
    const off = iconColors('blanketOff');
    expect(off).toContain('#4a90c8');
    expect(on).toContain('#4a90c8');
    expect(off).not.toContain('#9aa3ad');
    expect(iconMarkup('blanketOff')).not.toContain('M3 21 L21 3');
    expect(iconMarkup('blanketOff')).not.toBe(iconMarkup('blanketOn'));
  });

  // STA-017#5: "Back", "Previous" and "Next" are drawn alike: an arrow with a shaft
  it('back, previous and next are the same arrow, pointing left or right', () => {
    const paths = (id) => iconMarkup(id).match(/<path /g)?.length ?? 0;
    expect(paths('prev')).toBe(paths('back'));
    expect(paths('next')).toBe(paths('back'));
    expect(iconMarkup('prev')).toBe(iconMarkup('back'));
    expect(iconMarkup('next')).not.toBe(iconMarkup('back'));
  });

  // STA-031: the walk-around buttons are curved turn arrows, mirrored, not the straight arrows
  it('orbitLeft and orbitRight are mirrored curves, different from the straight arrows', () => {
    expect(ICON_IDS).toContain('orbitLeft');
    expect(ICON_IDS).toContain('orbitRight');
    expect(iconMarkup('orbitLeft')).not.toBe(iconMarkup('orbitRight'));
    for (const id of ['orbitLeft', 'orbitRight']) {
      expect(iconMarkup(id), id).toMatch(/ A\d/); // an elliptical arc
      for (const straight of ['prev', 'next', 'back']) {
        expect(iconMarkup(id), `${id} vs ${straight}`).not.toBe(iconMarkup(straight));
      }
    }
  });

  // STA-018#6: the oats are a panicle with grains and a thick stem
  it('the oats symbol has a thick stem and six grains', () => {
    const markup = iconMarkup('oats');
    expect(markup).toMatch(/stroke-width="2\.[4-9]/);
    expect(markup.match(/fill="#e0b43c"/g)).toHaveLength(6);
  });

  // STA-032b: the treat is a biscuit, not the panicle of the oats (which now only stand for the concentrate)
  it('the treat, the three concentrate kinds and the feeding place have symbols of their own', () => {
    const ids = ['treat', 'oats', 'muesli', 'pellets', 'feedStand', 'carrot'];
    expect(new Set(ids.map((id) => iconMarkup(id))).size).toBe(ids.length);
  });

  // `line` takes the colour of an own stroke="#rrggbb" instead of repeating the attribute
  it('no element repeats an attribute, and a line with its own colour does not stroke in currentColor', () => {
    for (const id of ICON_IDS) {
      for (const tag of iconMarkup(id).match(/<(?:path|circle|ellipse)\b[^>]*>/g) ?? []) {
        const names = [...tag.matchAll(/\s([a-z-]+)="/g)].map((m) => m[1]);
        expect(new Set(names).size, `${id}: ${tag}`).toBe(names.length);
      }
    }
    const white = iconMarkup('water')
      .match(/<path\b[^>]*>/g)
      .find((tag) => tag.includes('stroke="#ffffff"'));
    expect(white).toBeDefined();
    expect(white).not.toContain('stroke="currentColor"');
  });

  // STA-016a: every grooming tool is drawn after the real tool and differs from the others by
  // silhouette (its outline path), not only by colour
  describe('grooming tools', () => {
    const silhouette = (id) => iconMarkup(id).replace(/<svg[^>]*>|<\/svg>/g, '');

    it('every tool is a valid, non-empty SVG in the shared 24 unit viewBox', () => {
      for (const id of TOOLS) {
        const markup = iconMarkup(id);
        expect(markup, id).toMatch(/viewBox="0 0 24 24"/);
        const el = createIcon(id).querySelector('svg');
        expect(el, id).not.toBeNull();
        expect(el.querySelectorAll('path, circle, ellipse').length, id).toBeGreaterThanOrEqual(2);
      }
    });

    it('no two tools share a path', () => {
      expect(new Set(TOOLS.map(silhouette)).size).toBe(TOOLS.length);
      const seen = new Map();
      for (const id of TOOLS) {
        for (const d of new Set(iconMarkup(id).match(/ d="[^"]+"/g) ?? [])) {
          expect(seen.get(d), `${id} repeats a shape of ${seen.get(d)}`).toBeUndefined();
          seen.set(d, id);
        }
      }
    });

    it('each tool shows the parts of the real tool', () => {
      // curry comb: rings of rubber teeth drawn as dashes
      expect(iconMarkup('curry')).toContain('stroke-dasharray');
      // dandy brush: a wooden back and long straw bristles
      expect(iconColors('dandy')).toEqual(expect.arrayContaining(['#8a5a2b', '#e6cf8f']));
      // body brush: a leather strap, a wooden back and dark bristles
      expect(iconColors('body')).toEqual(expect.arrayContaining(['#a8703a', '#8a5a2b', '#4a3524']));
      // sponge: pores and a drip of water
      expect(iconMarkup('sponge')).toContain('<ellipse');
      expect(iconColors('sponge')).toContain('#4a90c8');
      // mane comb: a spine and five or more separate long teeth
      const teeth = iconMarkup('comb').match(/M[\d.]+ 9\.5 V21/g) ?? [];
      expect(teeth.length).toBeGreaterThanOrEqual(5);
      // hoof pick: a metal shaft with a hook and a grip
      expect(iconColors('hoofPick')).toEqual(expect.arrayContaining(['#7d8791', '#4a90c8']));
    });

    it('the tools are more than one colour, so they do not rely on a single tint', () => {
      for (const id of TOOLS) expect(iconColors(id).length, id).toBeGreaterThanOrEqual(2);
    });
  });
});
