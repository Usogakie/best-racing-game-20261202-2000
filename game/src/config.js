/* Ember Loop — config.js
 * One job: every tunable number of the game in one place.
 * Track shape, cars, race rules, physics constants, palette.
 */
(function () {
  'use strict';

  var G = window.EMBER = window.EMBER || {};

  G.CONFIG = {
    // Canvas the game draws into (screenshots are 1280x720).
    viewWidth: 1280,
    viewHeight: 720,

    // Race rules.
    lapsToWin: 3,
    carCount: 5,
    countdownSeconds: 3,

    // World size (track lives inside this box).
    worldWidth: 2600,
    worldHeight: 1700,

    // Track: half-width of the asphalt in world px.
    trackHalfWidth: 62,
    // Kerb stripes drawn along the edges.
    kerbWidth: 10,

    // Centerline control points (Catmull-Rom). A paperclip loop with an
    // inner dip: long bottom straight, right sweeper, top S, left hairpin.
    trackPoints: [
      [320, 1290], [760, 1420], [1240, 1430], [1760, 1380],
      [2160, 1240], [2360, 950], [2290, 620], [1980, 380],
      [1560, 300], [1240, 350], [1010, 500], [800, 330],
      [520, 380], [300, 700], [260, 1010]
    ],

    // Nitro pads sit on the straights (fractions of lap length).
    boostPads: [0.06, 0.52],
    boostPadLength: 90,

    // Physics (world px, seconds).
    engineAccel: 430,
    brakeDecel: 720,
    reverseAccel: 260,
    maxSpeed: 540,
    maxReverseSpeed: 160,
    offTrackMaxSpeed: 215,
    grip: 7.5,
    steerRate: 2.9,
    driftSteerBonus: 1.35,
    nitroTopSpeed: 800,
    nitroAccel: 700,
    nitroSeconds: 1.4,
    nitroRefillSeconds: 6,
    carRadius: 20,
    respawnSeconds: 0.9,

    // AI: per-driver skill spread keeps the field close.
    aiLookaheadBase: 150,
    aiLookaheadPerSpeed: 0.55,
    aiRubberBand: 26,

    // Camera.
    cameraZoom: 0.92,
    cameraLerp: 6.5,

    // Palette — sunset desert, high contrast for small screenshots.
    colors: {
      sand: '#e8a34d',
      sandDark: '#d98f36',
      scrub: '#b97e2e',
      asphalt: '#3d3a44',
      asphaltEdge: '#2c2933',
      centerLine: '#f5d76e',
      kerbA: '#f2ede4',
      kerbB: '#c0392b',
      startLineA: '#f5f5f5',
      startLineB: '#1c1c22',
      grassTuft: '#a06a1f',
      hudPanel: 'rgba(16, 14, 24, 0.72)',
      hudText: '#fff6e0',
      hudAccent: '#ffb347',
      minimapTrack: '#f5d76e',
      minimapBg: 'rgba(16, 14, 24, 0.72)'
    },

    // The five cars: name, body colour, silhouette, top-speed tweak.
    cars: [
      { name: 'EMBER', color: '#ff5a2a', dark: '#a32e10', shape: 'wedge', topSpeed: 545, accel: 440 },
      { name: 'TEAL', color: '#19c2b8', dark: '#0b6e68', shape: 'gt', topSpeed: 538, accel: 432 },
      { name: 'VOLT', color: '#ffd21f', dark: '#a37f00', shape: 'muscle', topSpeed: 532, accel: 448 },
      { name: 'ORCHID', color: '#b06cff', dark: '#5f2ea6', shape: 'hatch', topSpeed: 542, accel: 430 },
      { name: 'LIME', color: '#7ee83a', dark: '#3f8f12', shape: 'kart', topSpeed: 530, accel: 452 }
    ],

    // Player picks car 0 (Ember) by default; menu arrows cycle it.
    playerCarIndex: 0
  };

  // Seeded RNG (mulberry32) so ?shot=...&seed=N stages deterministically.
  G.makeRng = function (seed) {
    var s = (seed >>> 0) || 1;
    return function () {
      s |= 0; s = (s + 0x6D2B79F5) | 0;
      var t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  G.clamp = function (v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); };
  G.lerp = function (a, b, t) { return a + (b - a) * t; };
  G.wrapAngle = function (a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  };
})();
