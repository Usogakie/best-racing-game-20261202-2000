/* Ember Loop — main.js
 * One job: run the game. Owns the state machine (menu → countdown → race
 * → results), the frame loop, the camera, skid marks and particles, the
 * deterministic ?shot=start|play|end staging for screenshots, and the
 * wiring between input, physics, AI, audio and rendering.
 */
(function () {
  'use strict';

  var G = window.EMBER;
  var CFG = G.CONFIG;
  var TRACK = G.TRACK;

  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');

  // Query params: ?shot=start|play|end&seed=N stages a frozen frame.
  var params = new URLSearchParams(window.location.search);
  var shot = params.get('shot');
  var seed = parseInt(params.get('seed') || '1', 10) || 1;
  // Optional staging override: ?shot=play&t=11 runs 11 sim seconds.
  var shotSeconds = parseFloat(params.get('t') || '');
  var rng = G.makeRng(shot ? seed : (Date.now() % 2147483647));

  var race = null;

  function newRace(playerCarIndex) {
    var cars = [];
    var gridOrder = [];
    // Grid: player starts at the back of a shuffled grid (more to fight
    // for, and the field ahead reads well in the start screenshot).
    for (var i = 0; i < CFG.carCount; i++) gridOrder.push(i);
    for (var s = gridOrder.length - 1; s > 0; s--) {
      var t = Math.floor(rng() * (s + 1));
      var tmp = gridOrder[s]; gridOrder[s] = gridOrder[t]; gridOrder[t] = tmp;
    }
    // Player always starts last so the race opens with cars to chase.
    var pPos = gridOrder.indexOf(playerCarIndex);
    gridOrder.splice(pPos, 1);
    gridOrder.push(playerCarIndex);

    for (var k = 0; k < CFG.carCount; k++) {
      var idx = gridOrder[k];
      var car = G.makeCar(idx, idx === playerCarIndex);
      var pose = TRACK.startPose(k, CFG.carCount);
      car.x = pose.x; car.y = pose.y; car.angle = pose.angle;
      car.lastDist = 0;
      car.skill = 0.84 + (idx % CFG.carCount) * 0.035;
      // The player car is human-driven in real play; its skill only sets
      // how it drives itself in the staged screenshots, so it runs
      // mid-pack pace there instead of trailing the field.
      if (car.isPlayer) car.skill = 0.94;
      cars.push(car);
    }

    // Rank by grid slot so the HUD shows the real starting position.
    G.rankCars(cars);

    return {
      state: 'menu',           // menu | countdown | racing | paused | results
      time: 0,                 // race clock (runs once the lights go out)
      countdown: CFG.countdownSeconds,
      lastBeep: -1,
      cars: cars,
      player: cars.filter(function (c) { return c.isPlayer; })[0],
      playerCarIndex: playerCarIndex,
      skids: [],
      particles: [],
      results: null,
      leaderProgress: 0,
      message: null,
      messageTimer: 0,
      finishJinglePlayed: false,
      camera: { x: cars[0].x, y: cars[0].y, zoom: CFG.cameraZoom },
      onFinish: function (car) {
        if (car.isPlayer) {
          race.message = car.position === 1 ? 'FINISH!' : 'FINISH — P' + car.position;
          race.messageTimer = 3;
          G.AUDIO.jingle();
          burstConfetti(car);
        }
        if (race.cars.every(function (c) { return c.finished; })) {
          finishRace();
        }
      }
    };
  }

  function burstConfetti(car) {
    var colors = ['#ff5a2a', '#ffd21f', '#19c2b8', '#b06cff', '#ffffff'];
    for (var i = 0; i < 90; i++) {
      race.particles.push({
        kind: 'confetti',
        x: car.x + (rng() - 0.5) * 260,
        y: car.y + (rng() - 0.5) * 180 - 60,
        vx: (rng() - 0.5) * 40,
        vy: 30 + rng() * 50,
        rot: rng() * Math.PI * 2,
        life: 1,
        color: colors[i % colors.length]
      });
    }
  }

  function finishRace() {
    race.results = G.rankCars(race.cars).slice();
    race.state = 'results';
    G.AUDIO.setEngine(0, false, false);
    G.AUDIO.setSkid(0);
  }

  function startCountdown() {
    race.state = 'countdown';
    race.countdown = CFG.countdownSeconds;
    race.lastBeep = -1;
    G.AUDIO.resume();
  }

  function startRace() {
    race.state = 'racing';
    race.time = 0;
    for (var i = 0; i < race.cars.length; i++) {
      race.cars[i].lapStartTime = 0;
      race.cars[i].lastDist = 0;
      race.cars[i].progress = 0;
    }
    G.AUDIO.countdownBeep(true);
  }

  function restart() {
    var keep = race.playerCarIndex;
    race = newRace(keep);
    startCountdown();
  }

  // One fixed simulation step (dt seconds).
  function step(dt) {
    if (race.state === 'countdown') {
      race.countdown -= dt;
      var n = Math.ceil(race.countdown);
      if (n !== race.lastBeep && n > 0) {
        race.lastBeep = n;
        G.AUDIO.countdownBeep(false);
      }
      if (race.countdown <= 0) startRace();
      return;
    }
    if (race.state !== 'racing') return;

    race.time += dt;

    // Leader progress for the AI rubber band.
    var leader = race.cars[0];
    for (var i = 1; i < race.cars.length; i++) {
      if (race.cars[i].progress > leader.progress) leader = race.cars[i];
    }
    race.leaderProgress = leader.progress;

    for (var j = 0; j < race.cars.length; j++) {
      var car = race.cars[j];
      if (car.respawnTimer > 0) { car.respawnTimer -= dt; continue; }
      var ctrl;
      if (car.isPlayer) {
        ctrl = G.INPUT.playerControl();
        // Autopilot for the staged play/end screenshots: the player car
        // drives itself so the shot shows a real mid-race fight.
        if (shot) ctrl = G.driveAi(car, dt, race, rng);
      } else {
        ctrl = G.driveAi(car, dt, race, rng);
      }
      var prevX = car.x, prevY = car.y;
      G.stepCar(car, ctrl, dt, race.time, race);
      if (car.drifting) {
        race.skids.push({ x1: prevX, y1: prevY, x2: car.x, y2: car.y, life: 1 });
        if (race.skids.length > 400) race.skids.splice(0, race.skids.length - 400);
        car.smokeTimer -= dt;
        if (car.smokeTimer <= 0) {
          car.smokeTimer = 0.05;
          race.particles.push({
            kind: 'smoke',
            x: car.x - Math.cos(car.angle) * 18 + (rng() - 0.5) * 10,
            y: car.y - Math.sin(car.angle) * 18 + (rng() - 0.5) * 10,
            vx: 0, vy: -12, life: 1, size: 8 + rng() * 6
          });
        }
      }
      // Sparks + shove feedback when cars touch.
      if (car.padGlow > 0 && !car.padGlowPlayed) {
        car.padGlowPlayed = true;
        if (car.isPlayer) G.AUDIO.thump();
      }
      if (car.padGlow <= 0) car.padGlowPlayed = false;
    }

    G.resolveCollisions(race.cars);
    G.rankCars(race.cars);

    // Respawn key (player only, when stuck or flipped around).
    if (!shot && G.INPUT.wasPressed('respawn')) G.respawnCar(race.player);

    // Skid fade + particle motion.
    for (var s = race.skids.length - 1; s >= 0; s--) {
      race.skids[s].life -= dt * 0.25;
      if (race.skids[s].life <= 0) race.skids.splice(s, 1);
    }
    for (var p = race.particles.length - 1; p >= 0; p--) {
      var pt = race.particles[p];
      pt.life -= dt * 0.5;
      pt.x += (pt.vx || 0) * dt;
      pt.y += (pt.vy || 0) * dt;
      pt.rot = (pt.rot || 0) + dt * 3;
      if (pt.life <= 0) race.particles.splice(p, 1);
    }

    // Final-lap callout.
    if (race.player.lap === CFG.lapsToWin && !race.player.finished && !race.finalLapShown) {
      race.finalLapShown = true;
      race.message = 'FINAL LAP';
      race.messageTimer = 2.5;
    }
    if (race.messageTimer > 0) race.messageTimer -= dt;

    // Audio follows the player.
    var speedFrac = Math.abs(race.player.speed) / CFG.maxSpeed;
    G.AUDIO.setEngine(G.clamp(speedFrac, 0, 1), race.player.nitroActive > 0, race.player.offTrack);
    G.AUDIO.setSkid(race.player.drifting ? 1 : 0);

    // If everyone finished while we were racing, results show (onFinish
    // already switches state when the last car crosses).
    if (race.state === 'racing' && race.cars.every(function (c) { return c.finished; })) {
      finishRace();
    }
  }

  function updateCamera(dt) {
    var target = race.player;
    var cam = race.camera;
    var k = Math.min(1, CFG.cameraLerp * dt);
    cam.x = G.lerp(cam.x, target.x + Math.cos(target.angle) * 40, k);
    cam.y = G.lerp(cam.y, target.y + Math.sin(target.angle) * 40, k);
    cam.zoom = CFG.cameraZoom;
  }

  function draw() {
    G.renderWorld(ctx, race, race.camera);
    if (race.state === 'menu') {
      G.HUD.drawMenu(ctx, race, race.playerCarIndex);
    } else if (race.state === 'countdown') {
      G.HUD.drawHud(ctx, race);
      var n = Math.ceil(race.countdown);
      // Lift the number above the player's car (camera centres on it).
      G.HUD.centreMessage(ctx, n > 0 ? String(n) : 'GO!', n > 0 ? 'get ready' : null,
        n > 0 ? '#fff6e0' : '#7ee83a', -180);
    } else if (race.state === 'racing') {
      G.HUD.drawHud(ctx, race);
      if (race.messageTimer > 0 && race.message) {
        G.HUD.centreMessage(ctx, race.message, null, '#ffb347');
      }
    } else if (race.state === 'paused') {
      G.HUD.drawHud(ctx, race);
      G.HUD.drawPause(ctx);
    } else if (race.state === 'results') {
      G.HUD.drawResults(ctx, race);
    }
  }

  // Menu keys: pick a car, start, resume, restart.
  function handleMenus() {
    if (race.state === 'menu') {
      var dir = 0;
      if (G.INPUT.wasPressed('left')) dir = -1;
      if (G.INPUT.wasPressed('right')) dir = 1;
      if (dir !== 0) {
        race.playerCarIndex = (race.playerCarIndex + dir + CFG.cars.length) % CFG.cars.length;
        race = newRace(race.playerCarIndex);
      }
      if (G.INPUT.wasPressed('confirm')) startCountdown();
    } else if (race.state === 'racing') {
      if (G.INPUT.wasPressed('pause')) {
        race.state = 'paused';
        G.AUDIO.setEngine(0, false, false);
        G.AUDIO.setSkid(0);
      }
    } else if (race.state === 'paused') {
      if (G.INPUT.wasPressed('pause')) race.state = 'racing';
      if (G.INPUT.wasPressed('confirm')) restart();
    } else if (race.state === 'results') {
      if (G.INPUT.wasPressed('confirm')) restart();
    }
    if (G.INPUT.wasPressed('mute')) G.AUDIO.toggleMute();
  }

  // Deterministic staging for screenshots: run the sim from the seed with
  // no input, then freeze on a frame that shows the game at its best.
  function stageShot() {
    if (shot === 'start') {
      race.state = 'countdown';
      race.countdown = 2.4; // shows a big "3" over the grid
      race.lastBeep = 3;
      race.camera.x = race.player.x;
      race.camera.y = race.player.y;
      return;
    }
    if (shot === 'play' || shot === 'end') {
      race.state = 'racing';
      race.time = 0;
      // Drive the whole field with AI for a fixed, seeded stretch.
      var seconds = shot === 'play' ? (shotSeconds || 8) : 95;
      var dt = 1 / 60;
      var steps = Math.floor(seconds / dt);
      for (var i = 0; i < steps; i++) {
        if (race.state !== 'racing') break;
        step(dt);
      }
      if (shot === 'end') {
        // Force the podium: the field finished in race order, player wins.
        var order = G.rankCars(race.cars);
        var p = race.player;
        p.finished = true;
        p.finishTime = 147.5;
        p.lap = CFG.lapsToWin + 1;
        var t = 150.2;
        for (var j = 0; j < order.length; j++) {
          var c = order[j];
          if (c === p) continue;
          c.finished = true;
          c.finishTime = t;
          c.lap = CFG.lapsToWin + 1;
          t += 2.1 + j * 0.7;
        }
        order.sort(function (a, b) { return a.finishTime - b.finishTime; });
        for (var k = 0; k < order.length; k++) order[k].position = k + 1;
        race.results = order;
        race.state = 'results';
        burstConfetti(race.player);
        // Let confetti fall a little so it reads in the shot.
        for (var m = 0; m < 40; m++) {
          for (var q = race.particles.length - 1; q >= 0; q--) {
            var pt = race.particles[q];
            pt.y += (pt.vy || 0) * dt;
            pt.x += (pt.vx || 0) * dt;
            pt.rot = (pt.rot || 0) + dt * 3;
          }
        }
      }
      race.camera.x = race.player.x;
      race.camera.y = race.player.y;
      return;
    }
  }

  // Frame loop.
  var last = performance.now();
  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!shot) {
      handleMenus();
      step(dt);
      updateCamera(dt);
    }
    draw();
    G.INPUT.endFrame();
    if (!shot) requestAnimationFrame(frame);
  }

  // Boot.
  race = newRace(CFG.playerCarIndex);
  G.INPUT.bind(canvas, function () {
    G.AUDIO.resume();
    if (race.state === 'menu') startCountdown();
    else if (race.state === 'results') restart();
    else if (race.state === 'paused') race.state = 'racing';
  });
  if (shot) {
    stageShot();
    updateCamera(1);
    draw();
  } else {
    requestAnimationFrame(frame);
  }

  // Expose a little for debugging in the console.
  window.EMBER_RACE = function () { return race; };
})();
