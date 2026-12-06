// The camera rig per horse size (STA-015, stable concept R12; SRT rules 13, 14): both cameras show
// the pony as well as the horse, and the chosen camera is one setting for both sizes. The real
// horse models (with rider and tack) are projected through the real rig; no WebGL needed.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createCameraRig } from './camera.js';
import { followFraming } from './camera-math.js';
import { createHorse } from './horse/index.js';
import { createRng } from './textures.js';
import { SADDLE_SEAT } from './horse/anatomy.js';
import { profileFor } from './horse/profile.js';

const SIZES = ['horse', 'pony'];
const DT = 1 / 60;
const ASPECTS = [4 / 3, 16 / 9];
const FOV = 58; // as in engine.js
// a clear picture: everything of the animal and rider inside this share of the half screen
const FRAME_LIMIT = 0.95;
// the obstacle 12 m ahead (a vertical with its upper pole at 1 m)
const OBSTACLE_Z = 12;
const POLE_Y = 1.0;
const POLE_HALF = 1.75;
// the pony may cover a bit more of the pole than the horse (share of the pole)
const POLE_VISIBLE_TOLERANCE = 0.02;
const MIN_EYE_DISTANCE = 0.2;
const MANE_RADIUS = 0.12;
const STATES = {
  halt: { gait: 'halt', speed: 0 },
  trot: { gait: 'trot', speed: 3.2 },
  canter: { gait: 'canter', speed: 6 },
};

const camera = (aspect) => new THREE.PerspectiveCamera(FOV, aspect, 0.1, 900);

const ride = (size) => createHorse({ size, quality: 'low', rider: true, rng: createRng(5) });

function settle(horse, state) {
  const full = { turnRate: 0, y: 0, jump: null, hop: null, refusal: null, ...state };
  for (let i = 0; i < 120; i++) horse.update(DT, full);
  horse.object.updateMatrixWorld(true);
}

/** All vertices (skinned, world space) of the horse with rider and tack. */
function vertices(horse) {
  const out = [];
  const v = new THREE.Vector3();
  horse.object.traverse((o) => {
    if (!o.isMesh || !o.geometry?.attributes.position) return;
    for (let k = 0; k < o.geometry.attributes.position.count; k++) {
      o.getVertexPosition(k, v).applyMatrix4(o.matrixWorld);
      out.push(v.clone());
    }
  });
  return out;
}

function followView(size, aspect, state = STATES.halt) {
  const horse = ride(size);
  settle(horse, state);
  const cam = camera(aspect);
  const rig = createCameraRig(cam);
  rig.setSize(size);
  const pose = { x: 0, z: 0, heading: 0, y: 0 };
  rig.update(DT, pose, horse.earAnchor);
  cam.updateMatrixWorld(true);
  const points = vertices(horse);
  horse.dispose();
  return { cam, points };
}

const ndc = (cam, p) => p.clone().project(cam);

/** Height of the rider-view camera at halt. */
function riderEyeY(size) {
  const horse = ride(size);
  settle(horse, STATES.halt);
  const cam = camera(16 / 9);
  const rig = createCameraRig(cam);
  rig.setSize(size);
  rig.setMode('rider');
  const pose = { x: 0, z: 0, heading: 0, y: 0 };
  for (let i = 0; i < 30; i++) rig.update(DT, pose, horse.earAnchor);
  const y = cam.position.y;
  horse.dispose();
  return y;
}

/** Share of the upper pole of the obstacle that is in the picture and not behind animal or rider. */
function poleShare(size, aspect) {
  const { cam, points } = followView(size, aspect);
  // screen rectangle of animal and rider
  let x0 = Infinity;
  let x1 = -Infinity;
  let y0 = Infinity;
  let y1 = -Infinity;
  for (const p of points) {
    const n = ndc(cam, p);
    x0 = Math.min(x0, n.x);
    x1 = Math.max(x1, n.x);
    y0 = Math.min(y0, n.y);
    y1 = Math.max(y1, n.y);
  }
  let seen = 0;
  const samples = 100;
  for (let i = 0; i < samples; i++) {
    const x = -POLE_HALF + (2 * POLE_HALF * (i + 0.5)) / samples;
    const n = ndc(cam, new THREE.Vector3(x, POLE_Y, OBSTACLE_Z));
    const inPicture = Math.abs(n.x) <= 1 && Math.abs(n.y) <= 1;
    const covered = n.x >= x0 && n.x <= x1 && n.y >= y0 && n.y <= y1;
    if (inPicture && !covered) seen++;
  }
  return seen / samples;
}

describe('setSize', () => {
  it('does not change the mode, so one camera setting serves both sizes (A12)', () => {
    const rig = createCameraRig(camera(16 / 9));
    rig.setMode('rider');
    rig.setSize('pony');
    expect(rig.mode).toBe('rider');
    rig.setSize('horse');
    expect(rig.mode).toBe('rider');
    expect(rig.toggle()).toBe('follow');
    rig.setSize('pony');
    expect(rig.mode).toBe('follow');
  });

  it('frames the horse as before; the pony lower by the framing of followFraming', () => {
    const pose = { x: 0, z: 0, heading: 0, y: 0 };
    const place = (size) => {
      const cam = camera(16 / 9);
      const rig = createCameraRig(cam);
      if (size) rig.setSize(size);
      rig.update(DT, pose, null);
      return cam.position.clone();
    };
    const horse = followFraming('horse');
    expect(place(undefined).toArray()).toEqual([0, horse.height, -horse.back]);
    expect(place('horse').toArray()).toEqual(place(undefined).toArray());
    expect(place('unicorn').toArray()).toEqual(place(undefined).toArray());
    expect(place('pony').y).toBeCloseTo(followFraming('pony').height, 9);
    expect(place('pony').y).toBeLessThan(place('horse').y - 0.2);
  });
});

describe('default camera (A10)', () => {
  for (const aspect of ASPECTS) {
    for (const size of SIZES) {
      it(`${size} at ${aspect.toFixed(2)}: animal, tack and rider are completely in the picture`, () => {
        const { cam, points } = followView(size, aspect);
        for (const p of points) {
          const n = ndc(cam, p);
          expect(Math.abs(n.x)).toBeLessThanOrEqual(FRAME_LIMIT);
          expect(Math.abs(n.y)).toBeLessThanOrEqual(FRAME_LIMIT);
        }
      });

      it(`${size} at ${aspect.toFixed(2)}: the obstacle 12 m ahead is in the picture`, () => {
        expect(poleShare(size, aspect)).toBeGreaterThan(0.5);
      });
    }
    it(`the upper pole is as visible behind the pony as behind the horse at ${aspect.toFixed(2)}`, () => {
      expect(poleShare('pony', aspect)).toBeGreaterThanOrEqual(
        poleShare('horse', aspect) - POLE_VISIBLE_TOLERANCE,
      );
    });
  }
});

describe('rider view (A11)', () => {
  for (const size of SIZES) {
    for (const [name, state] of Object.entries(STATES)) {
      it(`${size} at ${name}: not inside head, neck or mane; ears and obstacle are in view`, () => {
        const horse = ride(size);
        settle(horse, state);
        const cam = camera(16 / 9);
        const rig = createCameraRig(cam);
        rig.setSize(size);
        rig.setMode('rider');
        const pose = { x: 0, z: 0, heading: 0, y: 0 };
        for (let i = 0; i < 30; i++) rig.update(DT, pose, horse.earAnchor);
        cam.updateMatrixWorld(true);
        const eye = cam.position;
        for (const p of vertices(horse)) {
          expect(p.distanceTo(eye)).toBeGreaterThanOrEqual(MIN_EYE_DISTANCE);
          if (Math.hypot(p.x - eye.x, p.z - eye.z) < MANE_RADIUS) expect(p.y).toBeLessThan(eye.y);
        }
        // the ear tips (bone + ear length) and the obstacle 12 m ahead are in the picture
        const tips = ['Lear', 'Rear'].map((n) =>
          horse.bones[n].getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.12, 0)),
        );
        for (const p of [...tips, new THREE.Vector3(0, POLE_Y, OBSTACLE_Z)]) {
          const n = ndc(cam, p);
          expect(Math.abs(n.x)).toBeLessThanOrEqual(1);
          expect(Math.abs(n.y)).toBeLessThanOrEqual(1);
          expect(n.z).toBeLessThan(1);
        }
        horse.dispose();
      });
    }
  }

  it('the pony eye is lower by the lower seat, within 5 cm', () => {
    const drop = SADDLE_SEAT[1] - profileFor('pony').seat[1];
    const eyes = { horse: riderEyeY('horse'), pony: riderEyeY('pony') };
    expect(eyes.horse - eyes.pony).toBeGreaterThan(drop - 0.05);
    expect(eyes.horse - eyes.pony).toBeLessThan(drop + 0.05);
  });
});
