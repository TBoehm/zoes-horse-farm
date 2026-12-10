// A size switch rebinds the skin with the object at the origin and puts the placement back. The
// ride and the stable then set only rotation.y each frame, so the rotation must come back as a pure
// yaw (a quaternion round trip turns a yaw beyond 90 degrees into x = z = pi and mirrors the horse).
import { describe, expect, it } from 'vitest';
import { createHorse } from './index.js';

const worldYaw = (object) => {
  object.updateMatrixWorld(true);
  const e = object.matrixWorld.elements;
  return Math.atan2(e[8], e[10]);
};

describe('size change keeps the placement of the object', () => {
  for (const heading of [0.4, 2.5, -2.9]) {
    it(`a size switch at heading ${heading} leaves a pure yaw that the ride can keep setting`, () => {
      const horse = createHorse({ quality: 'low' });
      horse.object.rotation.y = heading; // placed by the ride before the switch
      horse.setAppearance({ size: 'pony' });
      expect(horse.object.rotation.x).toBeCloseTo(0, 6);
      expect(horse.object.rotation.z).toBeCloseTo(0, 6);
      expect(horse.object.rotation.y).toBeCloseTo(heading, 6);
      horse.object.rotation.y = 0.3; // the next frame of the ride (placeHorse)
      expect(worldYaw(horse.object)).toBeCloseTo(0.3, 6);
      horse.object.rotation.y = heading;
      horse.setAppearance({ size: 'horse' }); // and back
      expect(horse.object.rotation.x).toBeCloseTo(0, 6);
      expect(horse.object.rotation.z).toBeCloseTo(0, 6);
      expect(horse.object.rotation.y).toBeCloseTo(heading, 6);
    });
  }
});
