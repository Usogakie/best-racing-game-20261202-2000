/* Ember Loop — track.js
 * One job: the circuit itself. Builds a smooth closed centerline from the
 * config control points (Catmull-Rom), and answers every geometric question
 * the race needs: nearest point on the line, lap progress, off-track test,
 * start/finish line, boost pads, checkpoints and the minimap shape.
 */
(function () {
  'use strict';

  var G = window.EMBER;
  var CFG = G.CONFIG;

  function catmullRom(p0, p1, p2, p3, t) {
    var t2 = t * t, t3 = t2 * t;
    return 0.5 * ((2 * p1) + (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
  }

  function buildCenterline() {
    var pts = CFG.trackPoints;
    var n = pts.length;
    var samples = [];
    var perSegment = 28;
    var i, j, t;
    for (i = 0; i < n; i++) {
      var p0 = pts[(i - 1 + n) % n];
      var p1 = pts[i];
      var p2 = pts[(i + 1) % n];
      var p3 = pts[(i + 2) % n];
      for (j = 0; j < perSegment; j++) {
        t = j / perSegment;
        samples.push({
          x: catmullRom(p0[0], p1[0], p2[0], p3[0], t),
          y: catmullRom(p0[1], p1[1], p2[1], p3[1], t)
        });
      }
    }
    // Cumulative length + tangent per sample.
    var total = 0;
    var m = samples.length;
    for (i = 0; i < m; i++) {
      var a = samples[i];
      var b = samples[(i + 1) % m];
      var dx = b.x - a.x, dy = b.y - a.y;
      var len = Math.sqrt(dx * dx + dy * dy) || 1;
      a.dist = total;
      a.tx = dx / len;
      a.ty = dy / len;
      a.angle = Math.atan2(dy, dx);
      total += len;
    }
    return { points: samples, length: total };
  }

  var line = buildCenterline();

  var TRACK = {
    points: line.points,
    length: line.length,
    halfWidth: CFG.trackHalfWidth,

    pointAt: function (distance) {
      var d = ((distance % line.length) + line.length) % line.length;
      var pts = line.points;
      var lo = 0, hi = pts.length - 1;
      while (lo < hi) {
        var mid = (lo + hi + 1) >> 1;
        if (pts[mid].dist <= d) lo = mid; else hi = mid - 1;
      }
      var a = pts[lo];
      var b = pts[(lo + 1) % pts.length];
      var seg = (b.dist - a.dist + line.length) % line.length || 1;
      var f = (d - a.dist) / seg;
      return {
        x: a.x + (b.x - a.x) * f,
        y: a.y + (b.y - a.y) * f,
        angle: a.angle,
        tx: a.tx, ty: a.ty,
        index: lo
      };
    },

    // Nearest centerline sample to (x, y): returns {dist, lateral, index}.
    // Coarse scan is fine: ~420 samples, called a few times per frame.
    nearest: function (x, y) {
      var pts = line.points;
      var best = -1, bestD2 = Infinity;
      var i, dx, dy, d2;
      for (i = 0; i < pts.length; i += 2) {
        dx = pts[i].x - x; dy = pts[i].y - y;
        d2 = dx * dx + dy * dy;
        if (d2 < bestD2) { bestD2 = d2; best = i; }
      }
      // Refine around the coarse winner.
      for (i = -2; i <= 2; i++) {
        var j = (best + i + pts.length) % pts.length;
        dx = pts[j].x - x; dy = pts[j].y - y;
        d2 = dx * dx + dy * dy;
        if (d2 < bestD2) { bestD2 = d2; best = j; }
      }
      var p = pts[best];
      var rx = x - p.x, ry = y - p.y;
      // Lateral offset: cross product of tangent and radius vector.
      var lateral = rx * -p.ty + ry * p.tx;
      return { dist: p.dist, lateral: lateral, index: best, gap: Math.sqrt(bestD2) };
    },

    // True when the point is on asphalt (inside the half width).
    onTrack: function (x, y) {
      return this.nearest(x, y).gap <= this.halfWidth;
    },

    // Grid: two columns, staggered rows, player slot set by caller.
    startPose: function (slot, slotCount) {
      var base = this.pointAt(0);
      var col = slot % 2;
      var row = Math.floor(slot / 2);
      var across = (col === 0 ? -26 : 26);
      var back = row * 56;
      var nx = -base.ty, ny = base.tx;
      return {
        x: base.x + nx * across - base.tx * back,
        y: base.y + ny * across - base.ty * back,
        angle: base.angle
      };
    },

    // Boost pads: world rects centered on the centerline.
    boostPads: CFG.boostPads.map(function (frac) {
      var c = TRACK_POINT_AT(frac);
      return { x: c.x, y: c.y, angle: c.angle, halfLen: CFG.boostPadLength / 2 };
    }),

    // Checkpoint fractions of a lap (finish line itself is 0/1).
    checkpoints: [0.25, 0.5, 0.75]
  };

  function TRACK_POINT_AT(frac) {
    var pts = line.points;
    var d = frac * line.length;
    var lo = 0, hi = pts.length - 1;
    while (lo < hi) {
      var mid = (lo + hi + 1) >> 1;
      if (pts[mid].dist <= d) lo = mid; else hi = mid - 1;
    }
    var a = pts[lo];
    var b = pts[(lo + 1) % pts.length];
    var seg = (b.dist - a.dist + line.length) % line.length || 1;
    var f = (d - a.dist) / seg;
    return {
      x: a.x + (b.x - a.x) * f,
      y: a.y + (b.y - a.y) * f,
      angle: a.angle, tx: a.tx, ty: a.ty
    };
  }

  // Fix boost pads now that the helper exists (built above the helper's
  // definition for readability; pads are plain data, resolved here).
  TRACK.boostPads = CFG.boostPads.map(function (frac) {
    var c = TRACK_POINT_AT(frac);
    return { x: c.x, y: c.y, angle: c.angle, halfLen: CFG.boostPadLength / 2 };
  });

  G.TRACK = TRACK;
})();
