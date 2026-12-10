import { describe, expect, it } from 'vitest';
import { buildOutdoorGeometry } from './outdoor.js';
import { outdoorGeometry } from './outdoor-plan.js';

describe('buildOutdoorGeometry (STA-028)', () => {
  it.each(['low', 'medium', 'high'])(
    'has position, colour and a normal for every vertex on %s',
    (level) => {
      const geometry = buildOutdoorGeometry(level);
      const count = outdoorGeometry(level).position.length / 3;
      expect(geometry.attributes.position.count).toBe(count);
      expect(geometry.attributes.color.count).toBe(count);
      // the normal is unused by the unlit material, but without it the renderer builds a shader
      // program of its own for the yard (programs budget of the stable)
      expect(geometry.attributes.normal.count).toBe(count);
    },
  );
});
