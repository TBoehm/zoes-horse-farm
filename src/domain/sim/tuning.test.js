import { describe, expect, it } from 'vitest';
import { SIZES } from '../horse/appearance.js';
import { COMBI_DISTANCE, TUNING } from './tuning.js';

describe('tuning values the other layers read', () => {
  it('has the control, timing and guard values as finite positive numbers', () => {
    const values = [
      TUNING.control.stickDeadZone,
      TUNING.control.stickSteerFull,
      TUNING.control.stickAxialThrottle,
      TUNING.control.stickAxialSteer,
      TUNING.control.gallopEndTrotUp,
      TUNING.rebuildDelayS,
      TUNING.missingHintS,
      TUNING.refusal.minStopRoom,
      TUNING.fence.releaseGap,
      TUNING.jump.window.heightRef,
      TUNING.jump.lastPoint.maxShareOfNear,
    ];
    for (const v of values) {
      expect(Number.isFinite(v)).toBe(true);
      expect(v).toBeGreaterThan(0);
    }
  });

  it('keeps the stick dead zone small and the near-edge share below 1', () => {
    expect(TUNING.control.stickDeadZone).toBeLessThan(0.5);
    expect(TUNING.jump.lastPoint.maxShareOfNear).toBeLessThanOrEqual(1);
  });

  it('reaches full steering lock before the stick stop (at most 2/3, above the dead zone)', () => {
    expect(TUNING.control.stickSteerFull).toBeLessThanOrEqual(2 / 3);
    expect(TUNING.control.stickSteerFull).toBeGreaterThan(TUNING.control.stickDeadZone);
  });

  it('keeps the axial stick zones narrow: about 7° to 12° around the axes', () => {
    const { stickAxialThrottle, stickAxialSteer } = TUNING.control;
    expect(stickAxialThrottle).toBeGreaterThan(0.1);
    expect(stickAxialThrottle).toBeLessThanOrEqual(0.3);
    expect(stickAxialSteer).toBeGreaterThan(0.05);
    expect(stickAxialSteer).toBeLessThanOrEqual(0.2);
  });

  it('has the course-building values as positive numbers', () => {
    const c = TUNING.course;
    for (const v of [c.stride, c.takeoffLanding, c.landingFree, c.oxerSpread.tall]) {
      expect(Number.isFinite(v)).toBe(true);
      expect(v).toBeGreaterThan(0);
    }
    const heights = c.oxerSpread.byMaxHeight.map((e) => e.maxHeight);
    expect([...heights].sort((a, b) => a - b)).toEqual(heights);
  });

  it('derives the combination distance from the course-building values', () => {
    expect(COMBI_DISTANCE).toBeCloseTo(2 * TUNING.course.takeoffLanding + TUNING.course.stride, 9);
  });
});

describe('stable values (STA-001)', () => {
  const stable = TUNING.stable;

  it('has exactly the fourteen keys', () => {
    expect(Object.keys(stable).sort()).toEqual(
      [
        'aftercareDurationS',
        'autoStrokeS',
        'dryWalkDurationS',
        'extrasLimit',
        'feedWalk',
        'herd',
        'leadSkipLockS',
        'leadStartDelayS',
        'minRidingTimeS',
        'orbit',
        'pasture',
        'rideLeadDurationS',
        'strokeMinTravel',
        'strokesPerSpot',
      ].sort(),
    );
  });

  it('the minimum riding time is 45 seconds (rule 14)', () => {
    expect(stable.minRidingTimeS).toBe(45);
  });

  it('the extras limit is 3, a whole number (rule 18)', () => {
    expect(stable.extrasLimit).toBe(3);
    expect(Number.isInteger(stable.extrasLimit)).toBe(true);
  });

  it('a spot needs 3 strokes, a whole number (rule 19)', () => {
    expect(stable.strokesPerSpot).toBe(3);
    expect(Number.isInteger(stable.strokesPerSpot)).toBe(true);
  });

  it('the wash lasts 10 to 15 seconds (rule 22)', () => {
    expect(stable.aftercareDurationS).toBeGreaterThanOrEqual(10);
    expect(stable.aftercareDurationS).toBeLessThanOrEqual(15);
  });

  it('the dry walk on the lead path has the guide value 25 seconds, within 15 to 30 (rule 22, STA-029)', () => {
    expect(stable.dryWalkDurationS).toBe(25);
    expect(stable.dryWalkDurationS).toBeGreaterThanOrEqual(15);
    expect(stable.dryWalkDurationS).toBeLessThanOrEqual(30);
  });

  it('leading to the arena has the guide value 20 seconds, within 15 to 25 (rule 39, STA-030)', () => {
    expect(stable.rideLeadDurationS).toBe(20);
    expect(stable.rideLeadDurationS).toBeGreaterThanOrEqual(15);
    expect(stable.rideLeadDurationS).toBeLessThanOrEqual(25);
  });

  // STA-032b (R46): the way to the feeding place has the guide value 12 seconds, within 8 to 15;
  // eating takes about 6 seconds
  it('the way to the feeding place has the guide value 12 seconds, within 8 to 15, and eating takes 6 (rule 46)', () => {
    const { outS, outMinS, outMaxS, eatS } = stable.feedWalk;
    expect(outS).toBe(12);
    expect(outMinS).toBe(8);
    expect(outMaxS).toBe(15);
    expect(outS).toBeGreaterThanOrEqual(outMinS);
    expect(outS).toBeLessThanOrEqual(outMaxS);
    expect(eatS).toBe(6);
  });

  // STA-033a (R45): grazing is the most frequent behaviour; the other values give the pace of the day
  it('the pasture values are ranges of seconds and metres, shares of chance, and grazing takes at least half', () => {
    const p = stable.pasture;
    for (const range of [p.grazeS, p.lookS, p.stepM, p.drinkS]) {
      expect(range).toHaveLength(2);
      expect(range[0]).toBeGreaterThan(0);
      expect(range[1]).toBeGreaterThanOrEqual(range[0]);
    }
    // what a horse does next is chosen by the herd (herd.shares), not by chances of the pasture
    expect(p).not.toHaveProperty('moveChance');
    expect(p).not.toHaveProperty('drinkChance');
    expect(p.walkSpeedMps).toBeGreaterThan(0.3);
    expect(p.walkSpeedMps).toBeLessThanOrEqual(1.4);
    expect(p.grazeShareMin).toBe(0.5);
    for (const key of ['drinkStageM', 'drinkLeaveM', 'bodyHalfLengthM', 'bodyRadiusM', 'minGapM']) {
      expect(p[key], key).toBeGreaterThan(0);
    }
    expect(p.stallS).toBeGreaterThan(0);
    expect(p.arriveM).toBeGreaterThan(0.05);
    expect(p.arriveM).toBeLessThan(0.5);
  });

  // STA-033c (R45): the behaviour of the herd
  it('the herd shares add up to one, grazing takes at least half and every behaviour has a share', () => {
    const { shares, durationS } = stable.herd;
    expect(Object.keys(shares).sort()).toEqual(
      ['doze', 'drink', 'graze', 'groom', 'look', 'play', 'roll', 'walk'].sort(),
    );
    const sum = Object.values(shares).reduce((a, b) => a + b, 0);
    expect(sum).toBeCloseTo(1, 9);
    expect(shares.graze).toBeGreaterThanOrEqual(0.5);
    for (const [kind, share] of Object.entries(shares)) {
      expect(share, kind).toBeGreaterThan(0);
    }
    for (const range of Object.values(durationS)) {
      expect(range).toHaveLength(2);
      expect(range[0]).toBeGreaterThan(0);
      expect(range[1]).toBeGreaterThanOrEqual(range[0]);
    }
  });

  it('the groom lasts 10 to 30 seconds and a play at most 10 seconds, at least 2 minutes apart (R45)', () => {
    const h = stable.herd;
    expect(h.durationS.groom[0]).toBeGreaterThanOrEqual(10);
    expect(h.durationS.groom[1]).toBeLessThanOrEqual(30);
    expect(h.playMaxS).toBeLessThanOrEqual(10);
    expect(h.durationS.play[1]).toBeLessThanOrEqual(h.playMaxS);
    expect(h.playGapS).toBeGreaterThanOrEqual(120);
  });

  it('the chances of the herd are chances, the roll after the turn out falls into the first minute', () => {
    const h = stable.herd;
    for (const key of [
      'rollAfterTurnOut',
      'rollFollow',
      'playAloneChance',
      'canterChance',
      'dozeAtShelterChance',
    ]) {
      expect(h[key], key).toBeGreaterThanOrEqual(0);
      expect(h[key], key).toBeLessThanOrEqual(1);
    }
    expect(h.rollAfterTurnOut).toBe(0.5);
    expect(h.rollFollow).toBe(0.4);
    expect(h.rollAfterTurnOutS[1]).toBeLessThan(h.rollWindowS);
    expect(h.rollWindowS).toBe(60);
    expect(Number.isInteger(h.playPartnersMax)).toBe(true);
    expect(h.groomLateralM).toBeGreaterThan(0);
    expect(h.groomAlongM).toBeGreaterThan(0);
  });

  // STA-033c (QA round 1, M3): every game value of the movement of the herd is in the tuning
  it('has the values of the movement of the herd (the sand, the groom, the play, the share keeper) as numbers', () => {
    const h = stable.herd;
    for (const key of [
      'deficitFloor',
      'deficitPriorHorseS',
      'rollSpotsMax',
      'rollFollowValidS',
      'rollAwayM',
      'rollTwoRoundsS',
      'groomWalkMps',
      'groomAwayWaitS',
      'rollRetryS',
      'rollGrassLateS',
      'rollFollowWaitS',
      'rollFollowApproachM',
      'rollSpotClearM',
      'groomLaneClearM',
      'groomRoomM',
      'groomStepEaseS',
      'groomStepFailsMax',
      'routeRoomM',
      'routeEndsM',
      'routeCutM',
      'rollArriveM',
      'rollNoProgressS',
      'rollNoProgressM',
      'rollWalkFactor',
      'rollWalkBaseS',
      'backoffM',
      'backoffAfterS',
      'backoffTries',
      'sandKeepFreeM',
      'routeStartFreeM',
      'routeLegMaxM',
      'sidestepM',
      'playLaneClearM',
      'playMateClearM',
      'playMinPeakMps',
      'playBuckM',
      'buckS',
    ]) {
      expect(Number.isFinite(h[key]), key).toBe(true);
      expect(h[key], key).toBeGreaterThan(0);
    }
    expect(h.sidestepTurns.length).toBeGreaterThan(2);
    expect(Number.isInteger(h.rollSpotsMax)).toBe(true);
    expect(h.rollSpotsMax).toBeGreaterThanOrEqual(2);
    expect(h.rollWayGraceS).toBeGreaterThanOrEqual(0);
    expect(h.rollFollowWaitS).toBeGreaterThan(0);
    // a horse that follows comes soon enough to be seen following (coordinator decision 2026-12-13)
    expect(h.rollFollowValidS).toBeLessThanOrEqual(120);
    expect(h.groomAwayShortM.length).toBeGreaterThan(1);
    expect(Math.min(...h.groomAwayShortM)).toBeLessThan(Math.min(...h.groomAwayM));
    expect(h.deficitFloor).toBeLessThan(1);
    expect(h.rollGrassLateS).toBeLessThan(h.rollWindowS - h.rollAfterTurnOutS[1]);
    expect(h.rollTwoRoundsS).toBeGreaterThan(h.durationS.roll[0]);
    expect(h.rollTwoRoundsS).toBeLessThan(h.durationS.roll[1]);
  });

  // STA-033b (R43): the way through the paddock door and the beat of the changes by themselves
  it('the way through the paddock door has a guide value below its limit of 12 seconds (R43)', () => {
    const { turnOut, bringIn, callSpeedMps, autoMove } = stable.pasture;
    expect(turnOut.targetS).toBe(6);
    expect(bringIn.targetS).toBe(8);
    for (const way of [turnOut, bringIn]) {
      expect(way.maxS).toBe(12);
      expect(way.targetS).toBeLessThan(way.maxS);
    }
    expect(bringIn.walkS).toBeGreaterThan(0);
    expect(bringIn.walkS).toBeLessThan(bringIn.maxS);
    expect(callSpeedMps).toBeGreaterThan(stable.pasture.walkSpeedMps);
    expect(callSpeedMps).toBeLessThanOrEqual(TUNING.speeds.walkMax);
    expect(autoMove.meanS).toBe(60);
    expect(autoMove.minS).toBeGreaterThan(0);
    expect(autoMove.minS).toBeLessThan(autoMove.meanS);
    expect(autoMove.retryS).toBeGreaterThan(0);
  });

  it('the wait before leading is 1 second and the lock on a tap into the picture is 1 second (rule 39)', () => {
    expect(stable.leadStartDelayS).toBe(1);
    expect(stable.leadSkipLockS).toBe(1);
  });

  it('the skip lock is shorter than the lead (rule 39: the tap must be able to skip)', () => {
    expect(stable.leadSkipLockS).toBeGreaterThan(0);
    expect(stable.leadSkipLockS).toBeLessThan(stable.rideLeadDurationS);
  });

  it('the stroke values are finite and positive; one stroke is a share of the shorter screen side', () => {
    for (const v of [stable.strokeMinTravel, stable.autoStrokeS]) {
      expect(Number.isFinite(v)).toBe(true);
      expect(v).toBeGreaterThan(0);
    }
    expect(stable.strokeMinTravel).toBeLessThan(1);
  });
});

describe('orbit values (rule 40, STA-031)', () => {
  const orbit = TUNING.stable.orbit;

  it('has exactly the seven values of the spec', () => {
    expect(Object.keys(orbit).sort()).toEqual(
      [
        'cutEngageRad',
        'cutMarginM',
        'hintS',
        'stopGlideS',
        'swipeStripPx',
        'swipeTurn',
        'tailClearM',
      ].sort(),
    );
  });

  it('a swipe over the whole width is half a round, the hint lasts 1.5 s, the strip is 44 px', () => {
    expect(orbit.swipeTurn).toBe(Math.PI);
    expect(orbit.hintS).toBe(1.5);
    expect(orbit.swipeStripPx).toBe(44);
    expect(orbit.tailClearM).toBe(2);
    expect(orbit.stopGlideS).toBe(0.6);
    expect(orbit.cutMarginM).toBe(1.1);
    expect(orbit.cutEngageRad).toBe(0.3);
  });
});

describe('size values (STA-001)', () => {
  it('has one entry per size with radius and rearLength', () => {
    expect(Object.keys(TUNING.sizes).sort()).toEqual([...SIZES].sort());
    for (const size of SIZES) {
      expect(Object.keys(TUNING.sizes[size]).sort(), size).toEqual(['radius', 'rearLength']);
    }
  });

  it('the horse values equal the existing horse values', () => {
    expect(TUNING.sizes.horse.radius).toBe(TUNING.horse.radius);
    expect(TUNING.sizes.horse.rearLength).toBe(TUNING.horse.rearLength);
  });

  it('final pony values (STA-015): from the measured body (rearLength shorter than the horse)', () => {
    expect(TUNING.sizes.pony.radius).toBe(0.9);
    expect(TUNING.sizes.pony.rearLength).toBe(1.29);
    expect(TUNING.sizes.pony.rearLength).toBeLessThan(TUNING.sizes.horse.rearLength);
  });
});
