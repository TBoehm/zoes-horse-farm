// Tuning values (concept glossary "tuning value"). All numbers that set the game feel live
// here. Units: meters, seconds, radians.

const DEG = Math.PI / 180;

export const ARENA = Object.freeze({ width: 40, length: 70 });

export const POLE_LENGTH = 3.5;
export const STAND_WIDTH = 0.15;
export const TUNING = {
  speeds: {
    // below this speed the horse counts as standing (gait halt)
    haltBelow: 0.15,
    walkMax: 1.8,
    trotMin: 2.0,
    trotMedium: 3.2,
    trotMax: 4.0,
    canterMin: 4.5,
    // jumping canter ≈ 325–350 m/min
    canterMedium: 5.8,
    canterMax: 8.0,
  },
  // Approach distance (glossary "approach"): closer than this distance before an obstacle
  approachDistance: 12,

  // The horse's reference point is the ground under chest/forelegs; all takeoff distances
  // are measured from this point.
  horse: {
    // distance to the fence
    radius: 0.8,
    // half body width (lateral distance to stands)
    halfWidth: 0.45,
    // minimum distance before a pole as long as no jump happens
    frontMargin: 0.15,
    // the hindquarters (rear point) are this far behind the reference point and also stay
    // inside the arena, rearMargin away from the fence
    rearLength: 1.5,
    rearMargin: 0.3,
  },

  control: {
    // speed change (m/s²) at full deflection of W or S
    speedUp: 2.0,
    slowDown: 3.0,
    // acceleration when striking off into canter up to canterMin
    canterDepart: 3.0,
    // gentle deceleration after the gallop ends down to trotMedium
    settleDecel: 2.5,
    // turn rate on the spot (rad/s); it drops with speed as ω = turnInPlace / (1 + v / turnSpeedRef),
    // so the turn radius v / ω grows with speed. Reference values (real horses): 10 m volte
    // (r = 5 m) at walk/trot, 20 m circle (r = 10 m) at canter, jump-off turns at jumping canter
    // r ≈ 6–8 m, turn on the haunches ≈ on the spot (real lateral acceleration v·ω: 2.5 m/s² on
    // a 20 m canter circle, ≈ 6–8 m/s² in tight turns).
    // The game is deliberately MUCH more agile than reality (SRT-009): the child found turning
    // "far too hard" and asked for it to be about 50 % better, so every radius is 1/1.5 of the
    // earlier value (turnInPlace 1.8 → 2.7 rad/s, same speed falloff). Full lock now gives
    // r ≈ 0.7 m at walk (1.5 m/s), 1.8 m at medium trot (3.2 m/s), 4.2 m at jumping canter
    // (5.8 m/s) and 6.9 m at full gallop (8 m/s); v·ω peaks at ≈ 9.3 m/s² (full gallop), kept
    // below 1 g on purpose. Agility beats realism in a children's game, but the horse stays
    // controllable: first-order turn-in (no overshoot) and the axial stick dead zone below.
    turnInPlace: 2.7,
    turnSpeedRef: 6.0,
    // steering responsiveness (1/s): the turn rate reaches 90 % of its target in ~0.13 s
    // (12 → ~0.19 s before SRT-009); a first-order filter, so it never overshoots
    turnResponse: 18,
    // gamepad/touch stick: deflection (share of the stick radius) below this value counts as
    // centered; scaled radial dead zone, see joystick-mapping.js
    stickDeadZone: 0.12,
    // stick: sideways deflection (share of the stick radius) that already gives full steering
    // lock; must stay ≤ 2/3 so the tightest turn is reached before the stop (rule 10). Lowered
    // from 0.6 to 0.5 (SRT-009): full lock comes earlier, a 45° forward hold already turns fully.
    stickSteerFull: 0.5,
    // stick: axial dead zones on the unit direction components (hybrid dead zone), so the two
    // controls do not bleed into each other. A hold within ±asin(0.2) ≈ ±11.5° of horizontal
    // changes no speed (turning on the spot stays a turn, no rein-back or walk-off); a hold
    // within ±asin(0.12) ≈ ±7° of vertical does not steer (straight approach, thumb wobble).
    stickAxialThrottle: 0.2,
    stickAxialSteer: 0.12,
    // ending the gallop below trotMin (strike-off): acceleration (m/s²) up to the working trot
    // instead of dropping to a walk
    gallopEndTrotUp: 2.5,
  },

  // Rein-back (concept rule 9). A horse reins back in a slow two-beat diagonal gait (same footfall
  // as the trot, reversed; Mad Barn "Guide to Horse Gaits", USDF "We Got Rhythm"). No published
  // speed exists, so the values are estimated from the dressage test requirement of a few clear,
  // calm steps: ≈ 0.5 m per diagonal step at about one stride per second, well below the walk.
  reinBack: {
    // standing with S (or the stick down) held: pause before the horse starts to step back (< 0.5 s);
    // long enough that a child who is still braking has time to release before it reverses
    delayS: 0.45,
    // backing speed (m/s) at full deflection; the stick deflection scales it
    maxSpeed: 0.5,
    // speed up from the first step to the target speed (m/s²)
    accel: 1.5,
    // slow down to a stop when S is released or the deflection is reduced (m/s²)
    decel: 3.0,
    // when fence or obstacle hold the hindquarters back, the backward travel of a step falls
    // below this share of the intended distance: the horse stops (until S is released)
    blockedShare: 0.98,
    // clearance (m) the rear point keeps from an obstacle's pole line while backing: the
    // buttocks reach ≈ 0.02 m and the tail ≈ 0.19 m behind the rear point (the fence uses
    // horse.rearMargin = 0.3)
    rearClearance: 0.35,
  },

  fence: {
    // angle to the wall normal below which an impact counts as frontal
    frontalAngle: 35 * DEG,
    // turn rate (rad/s) at which the heading eases parallel to the wall on a glancing hit
    slideTurnRate: 6.0,
    // after a frontal stop the stop only counts as "left" again once the horse is this far
    // (m) from the wall or turned away
    releaseGap: 0.05,
  },

  jump: {
    maxAngle: 30 * DEG,
    // difficulty 0..1 from height and spread
    difficulty: { heightRef: 0.4, spreadWeight: 0.5, range: 0.8 },
    // center of the takeoff zone (m before the leading edge); real ≈ 1.3–1.8 m at 40–85 cm
    zone: {
      base: 1.0,
      perHeight: 0.8,
      // an oxer is approached slightly closer than a vertical
      perSpread: -0.2,
      perSpeed: 0.08,
      speedRef: 4.0,
      minCenter: 0.8,
      minNear: 0.5,
      // minimum speed used to compute the zone (halt/walk)
      minSpeed: 2.0,
    },
    // half time window of the zone (s); depth = 2 · window · speed
    window: {
      cross: 0.22,
      base: 0.22,
      perHeight: 0.14,
      perSpread: 0.08,
      min: 0.08,
      // height (m) above which the window narrows
      heightRef: 0.4,
    },
    // reach starts this much time (at least reachMin m) before the zone
    reachLead: 0.35,
    reachMin: 0.6,
    // last takeoff point: this much time behind the zone, but never closer than min and never
    // farther than this share of the near edge
    lastPoint: { lead: 0.12, min: 0.3, maxShareOfNear: 0.9 },
    // angle tolerance of the safe core
    safeAngle: { base: 16 * DEG, perDifficulty: 2 * DEG },
    // target speed range (m/s)
    speedBand: {
      // factor on the whole target range incl. the self-jump minimum (1 = as is); only
      // tuningForBoost raises it, together with the speeds (stable concept R47)
      scale: 1,
      crossMin: 2.6,
      crossMax: 7.2,
      crossSelfMin: 2.2,
      base: 3.1,
      perHeight: 2.6,
      perSpread: 0.4,
      width: 2.2,
      // self-jump minimum speed = target range minimum minus selfMargin
      selfMargin: 0.8,
    },
    // knockdown risk per deviation, scaled with severity = base + gain · difficulty
    risk: {
      perSpeed: 0.22, // per m/s outside the target range
      perDistance: 0.2, // per m outside the takeoff zone
      perDegree: 0.012, // per degree above the angle tolerance
      severityBase: 0.5,
      severityGain: 1.5,
      // base risk of a self-jump (no Space); lowered from 0.3 with SRT-016 ("rarer knockdowns"),
      // it stays well above the risk with Space (jump.test.js)
      selfBase: 0.2,
      selfPerDifficulty: 0.2,
      factorCap: 0.95,
      max: 0.9,
    },
    flight: {
      landBase: 0.4,
      landPerTakeoff: 0.6,
      landPerHeight: 0.5,
      // a clean jump lands at least this far behind the rear pole: the hind legs (1.3 m behind
      // the chest) and the tail (about 1.9 m) are then past the pole (rule 23, SRT-018)
      landMin: 2.5,
      // a knocked jump (the pole is at the hooves): the former minimum
      landMinKnocked: 1.2,
      landMax: 3.0,
      minSpeed: 2.0,
      takeoffShare: 0.2,
      landingShare: 0.25,
      clearance: 0.25,
      // peak above the rail on a knockdown: the hooves reach the pole (rule 23)
      knockClearance: 0.05,
    },
    // Where the touching hooves are relative to the reference point (the ground under the chest)
    // while a knocked jump passes the pole (rule 23). Measured on the rendered horse model
    // (SRT-017 anatomy: hind hooves 1.315 m behind the reference point at rest), in the jump
    // pose: the fore hooves reach slightly ahead of the chest, the hind hooves trail about a
    // metre behind it (not rearLength = buttock, which only serves the fence and rein-back).
    // The view moves the touching hooves to exactly these offsets and to the pole top.
    contact: {
      frontLead: 0.15,
      hindLag: 0.95,
      // The legs need this long (s) after the take-off starts to get to the pole (the leg joints
      // turn at most 20 rad/s): a contact that the geometry puts earlier (a very close take-off)
      // waits, and the hooves then trail behind the chest at the pole instead of the legs popping
      // up to it within a frame or two.
      minDelay: 0.15,
      // ... by this far behind the chest (m) at most (a foreleg does not trail further; 0.2-0.3
      // measured worse on the rendered model: the forelegs then miss the pole by more)
      maxTrail: 0.4,
    },
    // Stride adjustment before a fence (rule 23): the view keeps the forefeet off a pole while a
    // take-off a little closer than now would still be clean. How far ahead (s) the sim looks for
    // that: about three and a half frames. borderline-roll.test.js guards only the upper edge:
    // 0.068 s and more fails on the rendered horse and pony (a clean jump starts from an unheld
    // hoof); shorter values down to 0.01 s pass. A forefoot does not touch down closer than
    // max(keepOffMin, keepOffTime · speed) before the pole (m; the leg needs a roughly fixed time
    // to come up, so the room grows with the speed), and the limit goes away at most `release` m/s
    // after the pole is passed.
    stride: { lookahead: 0.058, keepOffMin: 0.4, keepOffTime: 0.12, release: 3 },
    // Which poles the view is told about to keep legs and tail out of them (rule 23): within
    // this far ahead of / behind the horse (m), of an element it faces at least this squarely
    // (cos of the angle to the jump axis) and at most this far (m) beside the pole's end
    clearance: { lookAhead: 5, lookBehind: 3.5, minCos: 0.3, sideMargin: 0.5 },
    hop: { duration: 0.4, height: 0.2 },
    // oxer, risk > 0 in the middle of the zone: chance that the pole crossed first is chosen
    railChoice: { firstProbability: 0.5 },
    // Space pressed this long before landing counts for the next obstacle (s)
    spaceBuffer: 0.15,
  },

  refusal: {
    stopDuration: 1.2,
    // the stop ends this far before the leading edge, so the horse clearly stands "in front"
    stopMargin: 0.4,
    // the stop decelerates at least this much (m/s²), however much room there is
    stopDecelMin: 4,
    // smallest braking distance (m) assumed for the stop deceleration (avoids division by ~0)
    minStopRoom: 0.05,
    runoutDuration: 1.2,
    // turn rate when evading/running past (rad/s)
    maneuverTurnRate: 5.0,
    clearMargin: 0.1,
    maneuverTimeout: 5.0,
    // from this lateral component (sin 10°) on, the course direction decides the evasion side
    driftSide: Math.sin(10 * DEG),
  },

  // fallen rails are rebuilt this long after the fall (rules 26, 29, 41); course run and free mode
  rebuildDelayS: 3,
  // how long the "missing obstacle" hint stays visible (s)
  missingHintS: 5,

  sim: { maxDt: 0.1, substep: 1 / 120 },

  // course building (concept rule 25): related distances and oxer depths
  course: {
    // canter stride (m)
    stride: 3.7,
    // landing or takeoff distance next to an obstacle edge (m)
    takeoffLanding: 1.8,
    // straight stretch after landing before a turn (m)
    landingFree: 8,
    // oxer depth by the height of the top pole: first entry with height <= maxHeight, else tall
    oxerSpread: {
      byMaxHeight: [
        { maxHeight: 0.7, spread: 0.7 },
        { maxHeight: 0.8, spread: 0.8 },
      ],
      tall: 0.9,
    },
  },

  // stable (stable concept R14, R18, R19, R22)
  stable: {
    // pure riding time (s) after which a ride makes the horse need care (R14)
    minRidingTimeS: 45,
    // extra treats a horse accepts per care round (R18)
    extrasLimit: 3,
    // strokes with a tool until a spot is done (R19)
    strokesPerSpot: 3,
    // the wash lasts this long (s) (R22)
    aftercareDurationS: 15,
    // guide value of the dry walk on the lead path (box, aisle, yard, one lap, back) (s) (R22: 15 to 30);
    // the plan takes its natural length at walking pace, the tests hold it to the window
    dryWalkDurationS: 25,
    // guide value of leading the saddled horse from its box to the gate of the arena (s) (R39: 15 to 25);
    // the plan takes its natural length at walking pace, the tests hold it to the window
    rideLeadDurationS: 20,
    // the way to the feeding place (R46): guide value, window and the time the horse eats (s); the plan
    // takes its natural length at walking pace, the tests hold it to the window
    feedWalk: { outS: 12, outMinS: 8, outMaxS: 15, eatS: 6 },
    // the horses on the pasture (R45, STA-033a): how long they graze, look up, walk a few steps and drink
    // (what they do next is chosen by the herd, see `herd` below); `grazeShareMin` is the share of the time
    // that grazing takes at least (R45: at least half), which the tests hold the mean to
    pasture: {
      grazeS: [12, 30],
      lookS: [2.5, 6],
      stepM: [2.5, 6],
      walkSpeedMps: 0.85,
      drinkS: [6, 12],
      grazeShareMin: 0.5,
      // the way to the trough and away from it (m): the stage east of the trough end, where the horse turns
      // to walk west to its place along the trough, and how far it walks on in a straight line when it leaves
      // (as far as its tail needs to clear the trough: it cannot turn on the spot there)
      drinkStageM: 2.2,
      drinkLeaveM: 2.8,
      // the body of a horse for the rules of the walk: a capsule of this half length and radius (m) round
      // the body centre along the heading; two horses keep `minGapM` between their capsules, a stop
      // that lasts `stallS` ends the walk
      bodyHalfLengthM: 1,
      bodyRadiusM: 0.35,
      minGapM: 0.5,
      stallS: 3,
      arriveM: 0.2,
      // the way between the box and the pasture through the paddock door (R43, STA-033b), seconds: guide
      // value and the most it may take (R43: out 6, in 8, at most 12); `walkS` is the most that a horse
      // that is called in walks across the grass before a veil brings it to the door (R43: a long way
      // may be shortened with a veil), `callSpeedMps` the pace of that walk
      turnOut: { targetS: 6, maxS: 12 },
      bringIn: { targetS: 8, maxS: 12, walkS: 3.5 },
      callSpeedMps: 1.4,
      // a horse changes its place by itself about every `meanS` seconds of stable time (R43), never
      // sooner than `minS` after the last change; when nobody can go, the next try comes after `retryS`
      autoMove: { meanS: 60, minS: 15, retryS: 6 },
    },
    // the behaviour of the herd on the pasture (R45, STA-033c): who does what next, for how long. `shares` is
    // the share of the time that each behaviour takes (they add up to 1; grazing at least half); the horses
    // choose the next behaviour by chance with weights that make the shares come out (herd.js). `durationS`
    // are the ranges of the behaviours that the herd times itself (the rest is the walk of the horse).
    herd: {
      shares: {
        graze: 0.594,
        walk: 0.11,
        look: 0.1,
        drink: 0.02,
        doze: 0.1,
        roll: 0.02,
        groom: 0.05,
        play: 0.006,
      },
      durationS: { doze: [40, 120], groom: [10, 30], play: [5, 10], roll: [15, 22] },
      // the herd keeps the shares of the time that it really shows (the walk to a place and the waiting count for
      // their behaviour): a behaviour that is behind its share is drawn more often, one that is ahead less often
      // (herd.js); `deficitFloor` is the share of the plain weight that is always left (the draw stays a chance),
      // `deficitPriorHorseS` the horse-seconds of the share of the tuning that count as already seen at the start
      deficitFloor: 0.003,
      deficitPriorHorseS: 600,
      // a horse that comes onto the pasture rolls soon with this chance, `rollAfterTurnOutS` seconds after it
      // came out (always within `rollWindowS`); when a horse rolls, another one follows at the same place
      // with chance `rollFollow`, `rollFollowDelayS` seconds after the first one has got up
      rollAfterTurnOut: 0.5,
      rollAfterTurnOutS: [3, 15],
      rollWindowS: 60,
      rollFollow: 0.4,
      rollFollowDelayS: [1.5, 6],
      // the sand: this many horses roll at once (the second one at another place of it); a follow order is
      // valid `rollFollowValidS` after its delay; the horse that has got up walks `rollAwayM` away from the place
      // (the one that follows takes it); the roll is two rounds over the back from `rollTwoRoundsS` on (the rest
      // of its time is the rest on the breast bone)
      rollSpotsMax: 3,
      rollFollowValidS: 120,
      rollAwayM: 5,
      rollTwoRoundsS: 20.5,
      // play is short and rare: at most `playMaxS` long, `playGapS` apart on the whole pasture; a horse plays
      // alone with chance `playAloneChance`, else with one or two others; `canterChance` of the plays
      // are a canter (else a trot)
      playMaxS: 10,
      playGapS: 120,
      playAloneChance: 0.3,
      playPartnersMax: 2,
      canterChance: 0.4,
      // the pace of a play: trot and canter speed (m/s), how fast it speeds up and slows down (m/s²), how fast it
      // turns at the trot and at the canter (rad/s); a horse bucks once in a play, a little jump that lasts `buckS`
      trotMps: 3,
      canterMps: 5.2,
      runAccelMps2: 1.6,
      runTurnRadS: [1, 0.65],
      buckS: 0.9,
      // where a resting horse likes to stand: this far (m) in front of the open south side of the shelter
      dozeShelterGapM: 2.6,
      // a horse that lies keeps this much more room (m) between its body and the others; the way in front of the
      // groom place from which the second horse walks up, and the ways (m, the longest first) on which it walks away
      // again (the partner stands, so it must go at least 5 m for the bodies to be 0.5 m apart); a play runs this far (m) from the
      // fence; the height of the buck (m); the slowest peak speed (m/s) of a play that is cut short
      lyingGapExtraM: 1.1,
      groomStageM: 3.5,
      groomAwayM: [6.4, 5.8, 5.2],
      playInsetM: 2.6,
      playBuckM: 0.25,
      playMinPeakMps: 2.2,
      // a play keeps this far (m) from the horses it passes
      playLaneClearM: 3,
      // the first metres of a lane keep the gap to the horses that run too (m)
      playMateClearM: 4,
      // the pair that grooms each other: the second horse stands `groomLateralM` beside the first, its
      // withers `groomAlongM` ahead of the withers of the first (the heads reach the withers of the other)
      groomLateralM: 0.78,
      groomAlongM: 0.9,
      // the last metres to the groom place at this pace (m/s); a pair that cannot part (no free way) waits this long
      // (s) for one, then it leaves straight on by the first of the shorter ways `groomAwayShortM` (m) that is clear; the way of the lead keeps this gap (m) between the bodies and the other horses; the room (m) that a planned
      // way keeps from the trough and the shelter
      groomWalkMps: 0.6,
      groomAwayWaitS: 4,
      // a step apart of a pair that cannot part otherwise takes `groomStepEaseS` s; after `groomStepFailsMax` steps in vain
      // (boxed in) the pair is over
      groomStepEaseS: 0.4,
      groomStepFailsMax: 5,
      groomAwayShortM: [4.6, 4, 3.4],
      groomLaneClearM: 1,
      // the room (m) that the other horses leave a pair that grooms, besides the gap that horses keep
      groomRoomM: 0.6,
      routeRoomM: 0.3,
      routeEndsM: 0.5,
      routeCutM: 1.0,
      rollArriveM: 0.8,
      // a roll whose way stays blocked is tried again after this long (s)
      rollBlockedRetryS: [1, 3],
      // a roll that is due and finds the sand taken waits and asks again after `rollRetryS` (s); only in the last
      // `rollGrassLateS` (s) of the first minute out, or when the way to the sand has failed for `rollWayGraceS` (s), it is
      // done on the grass beside the sand
      rollRetryS: 1,
      rollGrassLateS: 20,
      rollWayGraceS: 0,
      // a horse that follows waits at the place of the roll until the one before it is away, at most `rollFollowWaitS` s
      rollFollowWaitS: 15,
      // a place to roll keeps this far (m) from the trough and the shelter, so that a horse that follows can walk up to it
      rollSpotClearM: 1.2,
      // the last metres of the way of a horse that follows are not kept clear of the horses: the one before it may be there
      rollFollowApproachM: 2.5,
      // a walk to the sand that gets less than `rollNoProgressM` (m) in `rollNoProgressS` (s) is given up
      rollNoProgressS: 4,
      rollNoProgressM: 0.5,
      // a walk to the place of a roll may take its length at the pace of a call, times this, plus these seconds
      rollWalkFactor: 1.0,
      rollWalkBaseS: 7,
      // a planned roll that does not get to the sand is done this far from the horse (m, from to)
      rollLocalM: [1.5, 3.5],
      // a horse that cannot turn beside another one steps back this far (m) after standing this long (s)
      backoffM: 0.3,
      backoffAfterS: 0.5,
      backoffTries: 3,
      // a walk that a horse blocks tries a way point this far off (m), turned from the way to the goal by these (rad)
      // the horses that graze keep this far off the sand of the roll (m, beyond its radius)
      sandKeepFreeM: 2.5,
      // a roll plans its way round the horses that stand there (the first metre of it is not looked at)
      routeStartFreeM: 1,
      // the longest leg between two way points of such a way (m)
      routeLegMaxM: 5,
      sidestepM: 1.6,
      sidestepTurns: [0, 0.8, -0.8, 1.6, -1.6, 2.4, -2.4, Math.PI],
      // the doze: the chance that a horse goes to rest beside the shelter (else where it stands)
      dozeAtShelterChance: 0.5,
    },
    // the wait between putting on the second piece and the start of the lead (s) (R39: about 1)
    leadStartDelayS: 1,
    // a tap into the picture skips the lead only this long after its start (s) (R39: about 1)
    leadSkipLockS: 1,
    // minimum travel of a stroke as a share of the shorter screen side
    strokeMinTravel: 0.08,
    // duration (s) of a stroke the game performs on tapping; 17 pairs x 3 strokes x 0.45 s = 23 s
    autoStrokeS: 0.45,
    // walking around the horse while grooming (R40, STA-031)
    orbit: {
      // yaw (rad) that a swipe over the whole width of the free picture turns: half a round
      swipeTurn: Math.PI,
      // seconds of the glide to the next view direction and back to the close view
      stopGlideS: 0.6,
      // the camera stays at least this far (m) from the hindquarters of the horse
      tailClearM: 2.0,
      // how long (s) the hint (a button or a ring) lights up after "this spot is already clean"
      hintS: 1.5,
      // the cut plane lies this far (m) behind the nearest point of the horse, inside the horse
      // (the horse is never cut): the head wall and the manger reach 0.5 m behind its head and the
      // diagonal views need more; the aisle side of the box stays 1.6 m beyond the far side
      cutMarginM: 1.1,
      // the cut plane fades in over this angle (rad) from the aisle side: no pop when walking round
      cutEngageRad: 0.3,
      // the free strip beside the horse for swiping is at least this wide (px)
      swipeStripPx: 44,
    },
  },

  // Concentrate feed (stable concept R47, STA-032a): for one riding unit the horse is faster and
  // jumps visibly higher. Applied by tuningForBoost (boost-tuning.js); the target speed range of
  // the jumps grows with the same factor (jump.speedBand.scale), so full speed is not punished.
  boost: {
    // factor on the medium/maximum trot and canter speed (window 1.05 to 1.15)
    speedFactor: 1.1,
    // factor on the acceleration (control.speedUp, control.canterDepart)
    accelFactor: 1.1,
    // extra height (m) of a clean jump over the pole and of the hop (window 0.15 to 0.20)
    extraClearanceM: 0.18,
  },

  // length-dependent distances per horse size (m) (R12), applied by tuningForSize (size-tuning.js).
  // horse = the values of TUNING.horse; pony = final (STA-015): radius 0.90, rearLength 1.29,
  // measured by view3d/size-distances.test.js (see docs/specs/pferdestall/STA-015-pony-reiten.md).
  sizes: {
    horse: { radius: 0.8, rearLength: 1.5 },
    pony: { radius: 0.9, rearLength: 1.29 },
  },
};

// Combination distance a→b (center to center): landing + one stride + takeoff (≈ 7.3 m).
export const COMBI_DISTANCE = 2 * TUNING.course.takeoffLanding + TUNING.course.stride;
