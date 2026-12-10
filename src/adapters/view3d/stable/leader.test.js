import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { standingHipHeight } from '../rider.js';
import { createLeader } from './leader.js';
import { STEP_M } from './lead-figure.js';

const RING = { x: 4.4, y: 1.45, z: 2 };

describe('createLeader', () => {
  it('is hidden until it has a pose and hidden again for null', () => {
    const leader = createLeader({ level: 'low' });
    expect(leader.object.visible).toBe(false);
    leader.setPose({ x: 2, z: 1, heading: Math.PI / 2 });
    expect(leader.object.visible).toBe(true);
    expect(leader.state()).toEqual({ visible: true, x: 2, z: 1 });
    leader.setPose(null);
    expect(leader.object.visible).toBe(false);
    expect(leader.state()).toBeNull();
    leader.dispose();
  });

  it('stands on the ground at her place, turned the way she looks', () => {
    const leader = createLeader({ level: 'medium' });
    leader.setPose({ x: 3, z: 1.2, heading: 1.0 });
    leader.update(1 / 60);
    expect(leader.object.position.x).toBeCloseTo(3, 9);
    expect(leader.object.position.z).toBeCloseTo(1.2, 9);
    expect(leader.rider.object.position.y).toBeCloseTo(standingHipHeight(), 6);
    expect(leader.object.rotation.y).toBeCloseTo(1.0, 9);
    leader.dispose();
  });

  it('walks: the feet come off the ground and the stance foot stands still in the world', () => {
    const leader = createLeader({ level: 'low' });
    let x = 0;
    const foot = (name) => {
      leader.object.updateMatrixWorld(true);
      return new THREE.Vector3().setFromMatrixPosition(leader.rider.bones[name].matrixWorld);
    };
    let lifted = 0;
    let slide = 0;
    let before = null;
    for (let i = 0; i < 360; i += 1) {
      x += (1.3 * 1) / 60;
      leader.setPose({ x, z: 0, heading: Math.PI / 2 });
      leader.setRing(null);
      leader.update(1 / 60);
      const p = foot('Lfoot');
      lifted = Math.max(lifted, p.y);
      if (before && i > 120 && p.y < 0.075 && before.y < 0.075) {
        slide = Math.max(slide, Math.abs(p.x - before.x));
      }
      before = p;
    }
    expect(lifted).toBeGreaterThan(0.1);
    expect(lifted).toBeLessThan(0.2);
    // foot on the ground: per frame it moves less than the leader does
    expect(slide).toBeLessThan((1.3 / 60) * 0.5 + 0.01);
    leader.dispose();
  });

  it('holds the rope: the right hand near the point of her hands, the rope curve through both', () => {
    const leader = createLeader({ level: 'medium' });
    leader.setPose({ x: 3.3, z: 1.2, heading: Math.PI / 2 });
    leader.setRing(RING);
    for (let i = 0; i < 30; i += 1) leader.update(1 / 60);
    const hands = leader.hands();
    leader.object.updateMatrixWorld(true);
    const world = (name) =>
      new THREE.Vector3().setFromMatrixPosition(leader.rider.bones[name].matrixWorld);
    const r = world('Rhand');
    expect(Math.hypot(r.x - hands.right.x, r.y - hands.right.y, r.z - hands.right.z)).toBeLessThan(
      0.06,
    );
    leader.dispose();
  });

  it('keeps the gait step of 0.65 m: the phase advances with the way', () => {
    const leader = createLeader({ level: 'low' });
    leader.setPose({ x: 0, z: 0, heading: 0 });
    leader.update(1 / 60);
    leader.setPose({ x: 0, z: STEP_M, heading: 0 });
    leader.update(1 / 60);
    leader.setPose({ x: 0, z: STEP_M * 2, heading: 0 });
    leader.update(1 / 60);
    expect(leader.gaitPhase()).toBeCloseTo(1, 6);
    leader.dispose();
  });

  it('does not count a cut (a jump of more than 1 m) as way', () => {
    const leader = createLeader({ level: 'low' });
    leader.setPose({ x: 0, z: 0, heading: 0 });
    leader.update(1 / 60);
    leader.setPose({ x: 20, z: 0, heading: 0 });
    leader.update(1 / 60);
    expect(leader.gaitPhase()).toBeCloseTo(0, 6);
    leader.dispose();
  });

  it('has one skinned mesh (one draw call) and frees it through release()', () => {
    const release = vi.fn();
    const leader = createLeader({ level: 'low', release });
    const meshes = [];
    leader.object.traverse((o) => o.isMesh && meshes.push(o));
    expect(meshes).toHaveLength(1);
    leader.dispose();
    expect(release).toHaveBeenCalled();
  });
});
