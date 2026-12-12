// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { boostIcon } from './boost-icon.js';
import { h } from './dom.js';
import { hueOf } from './screens/stable/stable-icons.js';

describe('boost icon (R46, R47)', () => {
  it('is an inline SVG span, hidden for assistive tech without a label', () => {
    const icon = boostIcon(h);
    expect(icon.tagName).toBe('SPAN');
    expect(icon.querySelector('svg')).not.toBeNull();
    expect(icon.getAttribute('aria-hidden')).toBe('true');
    expect(icon.hasAttribute('role')).toBe(false);
  });

  it('with a label it is an image for assistive tech and no longer hidden', () => {
    const icon = boostIcon(h, 'Concentrate feed');
    expect(icon.getAttribute('role')).toBe('img');
    expect(icon.getAttribute('aria-label')).toBe('Concentrate feed');
    expect(icon.hasAttribute('aria-hidden')).toBe(false);
  });

  it('has no red tone and no file reference (rule 15, the asset rule)', () => {
    const icon = boostIcon(h);
    const colors = icon.innerHTML.match(/#[0-9a-f]{6}/gi) ?? [];
    expect(colors.length).toBeGreaterThan(0);
    for (const color of colors) {
      const { hue, saturation } = hueOf(color.toLowerCase());
      expect((hue < 20 || hue > 340) && saturation > 0.4, color).toBe(false);
    }
    expect(icon.innerHTML).not.toMatch(/href|src=|url\(/);
  });

  it('every call gives a new element', () => {
    expect(boostIcon(h)).not.toBe(boostIcon(h));
  });
});
