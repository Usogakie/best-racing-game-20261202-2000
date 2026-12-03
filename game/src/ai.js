/* Ember Loop — ai.js
 * One job: drive the opponents. Each AI car chases a point on the racing
 * line ahead of it, brakes for corners it can see coming, uses nitro on
 * straights, and gets a small rubber-band nudge so the field stays close
 * for the whole race. Different skill per driver, same rules as the player.
 */
(function () {
  'use strict';

  var G = window.EMBER;
  var CFG = G.CONFIG;
  var TRACK = G.TRACK;

  // Curvature ahead: angle change of the centerline over the next stretch.
  // Returns 0 on a straight, up to ~1 in a hairpin.
  function curvatureAhead(dist, ahead) {
    var a = TRACK.pointAt(dist + ahead * 0.25);
    var b = TRACK.pointAt(dist + ahead);
    var turn = Math.abs(G.wrapAngle(b.angle - a.angle));
    return G.clamp(turn / 1.6, 0, 1);
  }

  function driveAi(car, dt, race, rng) {
    var near = TRACK.nearest(car.x, car.y);
    var speed = Math.abs(car.speed);

    // Look further ahead the faster we go.
    var lookahead = CFG.aiLookaheadBase + speed * CFG.aiLookaheadPerSpeed;
    var target = TRACK.pointAt(near.dist + lookahead);

    // Wobble the racing line a little per driver so cars don't stack.
    // Each driver also holds a base lane offset across the track width.
    var baseLane = (car.index - 2) * 16;
    var lane = baseLane + Math.sin(car.index * 2.4 + car.progress * 0.001) * 14;
    var tx = target.x - target.ty * lane;
    var ty = target.y + target.tx * lane;

    // Steer toward the target point.
    var wantAngle = Math.atan2(ty - car.y, tx - car.x);
    var diff = G.wrapAngle(wantAngle - car.angle);
    var steer = G.clamp(diff * 2.4, -1, 1);

    // Brake before a corner we cannot take at this speed.
    var curve = curvatureAhead(near.dist, lookahead);
    var cornerSpeed = 560 - curve * 340;
    var throttle = true;
    var brake = false;
    if (speed > cornerSpeed * car.skill + 40) {
      throttle = false;
      brake = speed > cornerSpeed * car.skill + 120;
    }

    // Recover when beached off-track: aim at the nearest point on the
    // line so the car rejoins quickly instead of cutting the corner.
    // Spun around: steer hard back toward the racing line.
    if (car.offTrack) {
      var home = TRACK.pointAt(near.dist);
      var homeAngle = Math.atan2(home.y - car.y, home.x - car.x);
      var homeDiff = G.wrapAngle(homeAngle - car.angle);
      throttle = true;
      brake = false;
      steer = G.clamp(homeDiff * 3, -1, 1);
    } else if (Math.abs(diff) > 2.4) {
      throttle = true;
      brake = false;
      steer = G.clamp(diff * 3, -1, 1);
    }

    // Nitro on a straight when the tank is full and the road ahead is clear.
    var nitro = false;
    if (curve < 0.12 && speed > 320 && car.nitro > 0.9 && race.time > 4) {
      nitro = true;
    }

    // Rubber band: a car far behind the leader gets a little extra pull,
    // a runaway leader loses a little, so the field stays close.
    var leaderProgress = race.leaderProgress || 0;
    var gap = leaderProgress - car.progress;
    var boost = 1;
    if (gap > 300) boost = 1 + Math.min(0.10, (gap - 300) / 6000) * CFG.aiRubberBand / 26;
    if (gap < -400) boost = 0.97;
    car.rubberBand = boost;

    return {
      throttle: throttle,
      brake: brake,
      steer: steer * (car.skill * 0.6 + 0.4),
      nitro: nitro,
      // stepCar reads top speed from the car def; rubber band applies here
      // by temporarily lifting the def's ceiling through this field.
      speedBoost: boost
    };
  }

  G.driveAi = driveAi;
  G.curvatureAhead = curvatureAhead;
})();
