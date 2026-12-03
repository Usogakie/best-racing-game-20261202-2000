/* Ember Loop — physics.js
 * One job: how a car moves. Arcade driving model with acceleration,
 * speed-sensitive steering, drift (sideways slip that keeps speed but
 * smokes), off-track slowdown, nitro boost, boost pads, car-to-car
 * shoves, and lap/checkpoint bookkeeping against the track centerline.
 */
(function () {
  'use strict';

  var G = window.EMBER;
  var CFG = G.CONFIG;
  var TRACK = G.TRACK;

  var TAU = Math.PI * 2;

  // Drive one car for dt seconds. ctrl: {throttle, brake, steer (-1..1),
  // nitro} — produced by input.js for the player, ai.js for opponents.
  function stepCar(car, ctrl, dt, time, race) {
    if (car.finished) {
      // Finished cars cruise slowly to the line and stop mattering.
      car.speed = Math.max(0, car.speed - 300 * dt);
    }

    var topSpeed = car.def.topSpeed * (car.rubberBand || 1);
    var accel = car.def.accel;

    // Nitro: drains charge, raises the ceiling and the pull.
    if (ctrl.nitro && car.nitro > 0.15 && car.nitroActive <= 0 && !car.finished) {
      car.nitroActive = CFG.nitroSeconds;
    }
    if (car.nitroActive > 0) {
      car.nitroActive -= dt;
      topSpeed = CFG.nitroTopSpeed;
      accel = CFG.nitroAccel;
      car.nitro = Math.max(0, car.nitro - dt / CFG.nitroSeconds);
    } else {
      car.nitro = Math.min(1, car.nitro + dt / CFG.nitroRefillSeconds);
    }

    // Off-track (sand) caps the speed hard and drags.
    var near = TRACK.nearest(car.x, car.y);
    car.offTrack = near.gap > TRACK.halfWidth + 4;
    if (car.offTrack) topSpeed = Math.min(topSpeed, CFG.offTrackMaxSpeed);

    // Longitudinal.
    if (ctrl.throttle) car.speed += accel * dt;
    if (ctrl.brake) {
      if (car.speed > 20) car.speed -= CFG.brakeDecel * dt;
      else car.speed -= CFG.reverseAccel * dt; // brake doubles as reverse
    }
    if (!ctrl.throttle && !ctrl.brake) car.speed -= Math.sign(car.speed) * 130 * dt;
    if (car.offTrack) car.speed -= Math.sign(car.speed) * 260 * dt;
    car.speed = G.clamp(car.speed, -CFG.maxReverseSpeed, topSpeed);
    if (Math.abs(car.speed) < 4 && !ctrl.throttle && !ctrl.brake) car.speed = 0;

    // Steering: less bite at high speed, more when drifting.
    var speedFactor = G.clamp(Math.abs(car.speed) / 300, 0.25, 1);
    var steerAmount = ctrl.steer * CFG.steerRate * (1.15 - 0.55 * speedFactor);
    var hardTurn = Math.abs(ctrl.steer) > 0.75 && Math.abs(car.speed) > 300;
    if (hardTurn) steerAmount *= CFG.driftSteerBonus;
    car.steer = G.lerp(car.steer, steerAmount, Math.min(1, dt * 10));
    car.angle += car.steer * dt * Math.sign(car.speed || 1);

    // Drift: at speed + hard steer, part of the velocity goes sideways.
    var targetSlip = hardTurn ? ctrl.steer * 0.42 : 0;
    car.slip = G.lerp(car.slip, targetSlip, Math.min(1, dt * 6));
    car.drifting = Math.abs(car.slip) > 0.18 && Math.abs(car.speed) > 280;

    // Integrate: heading + slip angle gives the velocity direction.
    var moveAngle = car.angle + car.slip;
    car.x += Math.cos(moveAngle) * car.speed * dt;
    car.y += Math.sin(moveAngle) * car.speed * dt;

    // Boost pads: crossing one refills nitro and gives a kick.
    for (var i = 0; i < TRACK.boostPads.length; i++) {
      var pad = TRACK.boostPads[i];
      var dx = car.x - pad.x, dy = car.y - pad.y;
      var along = dx * Math.cos(pad.angle) + dy * Math.sin(pad.angle);
      var across = -dx * Math.sin(pad.angle) + dy * Math.cos(pad.angle);
      if (Math.abs(along) < pad.halfLen && Math.abs(across) < TRACK.halfWidth - 8) {
        if (car.speed >= 0 && car.speed < CFG.nitroTopSpeed) {
          car.speed = Math.min(CFG.nitroTopSpeed, car.speed + 260 * dt);
        }
        car.nitro = Math.min(1, car.nitro + dt * 1.6);
        car.padGlow = 0.25;
      }
    }
    if (car.padGlow > 0) car.padGlow -= dt;

    // Lap + checkpoint bookkeeping from centerline progress.
    updateProgress(car, near, time, race);
  }

  function updateProgress(car, near, time, race) {
    // Unwrap the centerline distance so it grows monotonically.
    var d = near.dist;
    var delta = d - car.lastDist;
    if (delta < -TRACK.length / 2) delta += TRACK.length;
    if (delta > TRACK.length / 2) delta -= TRACK.length;
    // Ignore teleports / respawns (huge jumps are not driving).
    if (Math.abs(delta) < 120) {
      car.progress += delta;
      car.wrongWay = delta < -0.5;
    }
    car.lastDist = d;

    var lapLen = TRACK.length;
    var lapFloat = car.progress / lapLen;
    var lapNow = Math.floor(lapFloat) + 1;

    // Checkpoints: a lap only counts once the car passed 25/50/75% while
    // driving forward. Reversing across the line grants nothing.
    var frac = lapFloat - Math.floor(lapFloat);
    if (delta > 0) {
      if (frac >= 0.25 && car.checkpointsHit === 0) car.checkpointsHit = 1;
      if (frac >= 0.5 && car.checkpointsHit === 1) car.checkpointsHit = 2;
      if (frac >= 0.75 && car.checkpointsHit === 2) car.checkpointsHit = 3;
    }

    if (lapNow > car.lap && car.checkpointsHit >= 3) {
      var lapTime = time - car.lapStartTime;
      if (car.lap > 0 && (!car.bestLap || lapTime < car.bestLap)) car.bestLap = lapTime;
      car.lap = lapNow;
      car.lapStartTime = time;
      car.checkpointsHit = 0;
      if (car.lap > CFG.lapsToWin && !car.finished) {
        car.finished = true;
        car.finishTime = time;
        if (race) race.onFinish(car);
      }
    }
    // Fresh lap: checkpoints reset once the car is past the line going
    // forward, so cutting the track cannot lap you.
    if (delta > 0 && frac < 0.1) car.checkpointsHit = 0;
  }

  // Push overlapping cars apart (simple circle shove, no damage model).
  function resolveCollisions(cars) {
    for (var i = 0; i < cars.length; i++) {
      for (var j = i + 1; j < cars.length; j++) {
        var a = cars[i], b = cars[j];
        var dx = b.x - a.x, dy = b.y - a.y;
        var d2 = dx * dx + dy * dy;
        var min = CFG.carRadius * 2;
        if (d2 < min * min && d2 > 0.01) {
          var d = Math.sqrt(d2);
          var push = (min - d) / 2;
          var nx = dx / d, ny = dy / d;
          a.x -= nx * push; a.y -= ny * push;
          b.x += nx * push; b.y += ny * push;
          // Trade a little speed so bumps feel like bumps.
          var avg = (a.speed + b.speed) / 2;
          a.speed = G.lerp(a.speed, avg, 0.25);
          b.speed = G.lerp(b.speed, avg, 0.25);
        }
      }
    }
  }

  // Rank cars by race progress (finished cars first, by finish time).
  function rankCars(cars) {
    var sorted = cars.slice().sort(function (a, b) {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.progress - a.progress;
    });
    for (var i = 0; i < sorted.length; i++) sorted[i].position = i + 1;
    return sorted;
  }

  // Put a car back on the centerline ahead of where it got stuck.
  function respawnCar(car) {
    var near = TRACK.nearest(car.x, car.y);
    var p = TRACK.pointAt(near.dist + 30);
    car.x = p.x; car.y = p.y;
    car.angle = p.angle;
    car.speed = 0; car.slip = 0;
    car.lastDist = near.dist + 30;
    car.respawnTimer = CFG.respawnSeconds;
  }

  G.stepCar = stepCar;
  G.resolveCollisions = resolveCollisions;
  G.rankCars = rankCars;
  G.respawnCar = respawnCar;
})();
