/* Ember Loop — render.js
 * One job: paint the world. Sand and scrub outside the circuit, the
 * asphalt ribbon with red/white kerbs and a dashed centre line, the
 * checkered start line, glowing boost pads, skid marks and drift smoke,
 * then the cars. The camera follows the player, north-up, no rotation,
 * so the track always reads the same way in a screenshot.
 */
(function () {
  'use strict';

  var G = window.EMBER;
  var CFG = G.CONFIG;
  var TRACK = G.TRACK;

  // Scrub tufts scattered on the sand, placed once from a fixed seed so
  // every run — and every screenshot — shows the same desert.
  var scrub = (function () {
    var rng = G.makeRng(20261202);
    var out = [];
    var tries = 0;
    while (out.length < 240 && tries < 4000) {
      tries++;
      var x = rng() * CFG.worldWidth;
      var y = rng() * CFG.worldHeight;
      if (TRACK.nearest(x, y).gap < TRACK.halfWidth + 46) continue;
      out.push({ x: x, y: y, r: 3 + rng() * 7, a: rng() * Math.PI * 2 });
    }
    return out;
  })();

  // Edge polylines of the ribbon, for the kerb stripes.
  function edgePath(side) {
    var pts = TRACK.points;
    var path = [];
    for (var i = 0; i < pts.length; i++) {
      var p = pts[i];
      var nx = -p.ty, ny = p.tx;
      path.push({ x: p.x + nx * TRACK.halfWidth * side, y: p.y + ny * TRACK.halfWidth * side });
    }
    return path;
  }
  var leftEdge = edgePath(1);
  var rightEdge = edgePath(-1);

  function strokePolyline(ctx, pts, close) {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    if (close) ctx.closePath();
    ctx.stroke();
  }

  function drawGround(ctx, cam) {
    var C = CFG.colors;
    // Sand base: the whole visible world.
    ctx.fillStyle = C.sand;
    ctx.fillRect(cam.x - 700, cam.y - 500, 1400, 1000);
    // Soft dunes: big translucent blotches.
    ctx.fillStyle = C.sandDark;
    for (var i = 0; i < scrub.length; i++) {
      var s = scrub[i];
      if (Math.abs(s.x - cam.x) > 750 || Math.abs(s.y - cam.y) > 550) continue;
      ctx.globalAlpha = 0.16;
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, s.r * 4, s.r * 2.4, s.a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Scrub tufts.
    ctx.strokeStyle = C.grassTuft;
    ctx.lineWidth = 2;
    for (var j = 0; j < scrub.length; j++) {
      var t = scrub[j];
      if (Math.abs(t.x - cam.x) > 750 || Math.abs(t.y - cam.y) > 550) continue;
      ctx.beginPath();
      ctx.moveTo(t.x - t.r, t.y);
      ctx.lineTo(t.x, t.y - t.r * 1.4);
      ctx.lineTo(t.x + t.r, t.y);
      ctx.stroke();
    }
  }

  function drawTrack(ctx, time) {
    var C = CFG.colors;
    var pts = TRACK.points;

    // Dark outer edge, then asphalt.
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = C.asphaltEdge;
    ctx.lineWidth = (TRACK.halfWidth + 8) * 2;
    strokePolyline(ctx, pts, true);
    ctx.strokeStyle = C.asphalt;
    ctx.lineWidth = TRACK.halfWidth * 2;
    strokePolyline(ctx, pts, true);

    // Kerbs: alternating red/white dashes along both edges.
    ctx.lineWidth = CFG.kerbWidth;
    ctx.setLineDash([26, 26]);
    ctx.strokeStyle = C.kerbA;
    ctx.lineDashOffset = 0;
    strokePolyline(ctx, leftEdge, true);
    strokePolyline(ctx, rightEdge, true);
    ctx.strokeStyle = C.kerbB;
    ctx.lineDashOffset = 26;
    strokePolyline(ctx, leftEdge, true);
    strokePolyline(ctx, rightEdge, true);
    ctx.setLineDash([]);

    // Dashed centre line.
    ctx.strokeStyle = C.centerLine;
    ctx.lineWidth = 3;
    ctx.setLineDash([20, 26]);
    strokePolyline(ctx, pts, true);
    ctx.setLineDash([]);

    drawStartLine(ctx);
    drawBoostPads(ctx, time);
  }

  function drawStartLine(ctx) {
    var C = CFG.colors;
    var s = TRACK.pointAt(0);
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.angle);
    var w = TRACK.halfWidth * 2;
    var cols = 8, rows = 2;
    var cw = w / cols, ch = 14;
    for (var r = 0; r < rows; r++) {
      for (var c = 0; c < cols; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? C.startLineA : C.startLineB;
        ctx.fillRect(-w / 2 + c * cw, -ch + r * ch, cw, ch);
      }
    }
    ctx.restore();
  }

  function drawBoostPads(ctx, time) {
    for (var i = 0; i < TRACK.boostPads.length; i++) {
      var pad = TRACK.boostPads[i];
      ctx.save();
      ctx.translate(pad.x, pad.y);
      // Keep the text upright whichever way the track runs here.
      var a = pad.angle;
      if (Math.cos(a) < 0) a += Math.PI;
      ctx.rotate(a);
      var pulse = 0.55 + Math.sin(time * 4 + i * 2) * 0.25;
      ctx.globalAlpha = pulse;
      ctx.fillStyle = '#22e6ff';
      ctx.beginPath();
      ctx.roundRect(-pad.halfLen, -TRACK.halfWidth + 12, pad.halfLen * 2, (TRACK.halfWidth - 12) * 2, 8);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#062a33';
      ctx.font = 'bold 22px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('» BOOST »', 0, 1);
      ctx.restore();
    }
  }

  function drawSkids(ctx, skids) {
    ctx.strokeStyle = 'rgba(20, 16, 20, 0.5)';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    for (var i = 0; i < skids.length; i++) {
      var s = skids[i];
      ctx.globalAlpha = Math.min(0.55, s.life * 0.4);
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function drawParticles(ctx, particles) {
    for (var i = 0; i < particles.length; i++) {
      var p = particles[i];
      if (p.kind === 'smoke') {
        ctx.globalAlpha = Math.max(0, p.life * 0.35);
        ctx.fillStyle = '#cfc8bd';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1.6 - p.life * 0.6), 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'confetti') {
        ctx.globalAlpha = Math.min(1, p.life);
        ctx.fillStyle = p.color;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillRect(-4, -2, 8, 4);
        ctx.restore();
      } else if (p.kind === 'spark') {
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = '#ffd76a';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawCars(ctx, cars) {
    // Back markers first, player last so the hero car is never hidden.
    var order = cars.slice().sort(function (a, b) {
      if (a.isPlayer) return 1;
      if (b.isPlayer) return -1;
      return a.position - b.position;
    });
    for (var i = 0; i < order.length; i++) {
      var car = order[i];
      ctx.save();
      ctx.translate(car.x, car.y);
      ctx.rotate(car.angle);
      G.drawCar(ctx, car);
      ctx.restore();
      // Player marker: small chevron above the hero car.
      if (car.isPlayer) {
        ctx.save();
        ctx.translate(car.x, car.y);
        ctx.rotate(car.angle);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(34, 0);
        ctx.lineTo(24, -7);
        ctx.lineTo(24, 7);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
  }

  // Full world frame. cam: {x, y, zoom}.
  function renderWorld(ctx, race, cam) {
    var vw = CFG.viewWidth, vh = CFG.viewHeight;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = CFG.colors.sandDark;
    ctx.fillRect(0, 0, vw, vh);
    ctx.setTransform(cam.zoom, 0, 0, cam.zoom, vw / 2 - cam.x * cam.zoom, vh / 2 - cam.y * cam.zoom);
    drawGround(ctx, cam);
    drawTrack(ctx, race.time);
    drawSkids(ctx, race.skids);
    drawParticles(ctx, race.particles);
    drawCars(ctx, race.cars);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  G.renderWorld = renderWorld;
})();
