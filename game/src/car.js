/* Ember Loop — car.js
 * One job: what a car is. Creates car state from a config entry, owns the
 * per-car silhouette (each of the five cars draws a different body shape),
 * and draws one car at its pose with speed effects (tilt, nitro flame).
 */
(function () {
  'use strict';

  var G = window.EMBER;
  var CFG = G.CONFIG;

  // Body dimensions per silhouette: length, width, nose taper, spoiler.
  var SHAPES = {
    wedge:   { len: 46, wid: 22, nose: 0.55, spoiler: true,  cabin: 0.28 },
    gt:      { len: 50, wid: 22, nose: 0.42, spoiler: true,  cabin: 0.34 },
    muscle:  { len: 48, wid: 26, nose: 0.30, spoiler: false, cabin: 0.38 },
    hatch:   { len: 42, wid: 24, nose: 0.62, spoiler: false, cabin: 0.42 },
    kart:    { len: 38, wid: 24, nose: 0.70, spoiler: false, cabin: 0.30 }
  };

  function makeCar(index, isPlayer) {
    var def = CFG.cars[index % CFG.cars.length];
    var shape = SHAPES[def.shape];
    return {
      index: index,
      def: def,
      shape: shape,
      isPlayer: !!isPlayer,
      // Pose.
      x: 0, y: 0, angle: 0,
      // Motion: forward speed + sideways slip (drift).
      speed: 0,
      slip: 0,
      steer: 0,
      // Race state.
      lap: 1,
      progress: 0,          // total distance travelled along the track
      lastDist: 0,          // centerline distance last frame (lap logic)
      checkpointsHit: 0,
      finished: false,
      finishTime: 0,
      position: index + 1,
      bestLap: 0,
      lapStartTime: 0,
      // Nitro.
      nitro: 1,             // 0..1 charge
      nitroActive: 0,       // seconds of boost left
      // Feel.
      drifting: false,
      offTrack: false,
      smokeTimer: 0,
      respawnTimer: 0,
      wrongWay: false,
      // AI tuning (ignored for the player).
      skill: 0.86 + index * 0.03,
      aggression: 0.9 + ((index * 37) % 10) / 50
    };
  }

  // Draw one car. ctx is already translated to the car and rotated to its
  // heading; the car points along +x. Flame is drawn when boosting.
  function drawCar(ctx, car) {
    var s = car.shape;
    var halfL = s.len / 2, halfW = s.wid / 2;
    var def = car.def;

    ctx.save();

    // Shadow.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.ellipse(2, 3, halfL + 2, halfW + 2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Nitro flame behind the car.
    if (car.nitroActive > 0) {
      var fl = 16 + Math.sin(car.nitroActive * 40) * 6;
      var grad = ctx.createLinearGradient(-halfL, 0, -halfL - fl, 0);
      grad.addColorStop(0, 'rgba(255, 220, 90, 0.95)');
      grad.addColorStop(0.5, 'rgba(255, 120, 30, 0.85)');
      grad.addColorStop(1, 'rgba(255, 60, 10, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-halfL + 2, -6);
      ctx.lineTo(-halfL - fl, 0);
      ctx.lineTo(-halfL + 2, 6);
      ctx.closePath();
      ctx.fill();
    }

    // Wheels (four dark blocks, slightly outboard).
    ctx.fillStyle = '#14121a';
    var wy = halfW + 1;
    ctx.fillRect(-halfL + 5, -wy - 3, 12, 5);
    ctx.fillRect(halfL - 17, -wy - 3, 12, 5);
    ctx.fillRect(-halfL + 5, wy - 2, 12, 5);
    ctx.fillRect(halfL - 17, wy - 2, 12, 5);

    // Body: nose taper via a path.
    var noseW = halfW * s.nose;
    ctx.beginPath();
    ctx.moveTo(-halfL, -halfW);
    ctx.lineTo(halfL * 0.35, -halfW);
    ctx.lineTo(halfL, -noseW);
    ctx.lineTo(halfL, noseW);
    ctx.lineTo(halfL * 0.35, halfW);
    ctx.lineTo(-halfL, halfW);
    ctx.closePath();
    ctx.fillStyle = def.color;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = def.dark;
    ctx.stroke();

    // Racing stripe down the middle.
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(-halfL + 2, -2.5, s.len - 4, 5);

    // Cabin / windshield.
    var cabinX = -halfL + s.len * s.cabin;
    ctx.fillStyle = '#1d2436';
    ctx.beginPath();
    ctx.roundRect(cabinX, -halfW + 5, s.len * 0.30, s.wid - 10, 4);
    ctx.fill();
    ctx.fillStyle = 'rgba(160, 210, 255, 0.55)';
    ctx.beginPath();
    ctx.roundRect(cabinX + s.len * 0.16, -halfW + 7, s.len * 0.10, s.wid - 14, 3);
    ctx.fill();

    // Spoiler for wedge / gt silhouettes.
    if (s.spoiler) {
      ctx.fillStyle = def.dark;
      ctx.fillRect(-halfL - 3, -halfW - 1, 5, s.wid + 2);
    }

    // Number roundel on the roof (player + AI alike).
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.beginPath();
    ctx.arc(-2, 0, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1c1c22';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(car.index + 1), -2, 0.5);

    ctx.restore();
  }

  G.makeCar = makeCar;
  G.drawCar = drawCar;
})();
