/* Ember Loop — hud.js
 * One job: everything drawn in screen space on top of the world. The race
 * HUD (lap, position, speed, nitro, time), the minimap with the full
 * circuit shape, centre messages (countdown, GO!, FINAL LAP, FINISH),
 * and the menu / pause / podium screens. Nothing here covers the road.
 */
(function () {
  'use strict';

  var G = window.EMBER;
  var CFG = G.CONFIG;
  var TRACK = G.TRACK;

  var W = CFG.viewWidth, H = CFG.viewHeight;
  var C = CFG.colors;

  function panel(ctx, x, y, w, h) {
    ctx.fillStyle = C.hudPanel;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill();
  }

  function fmtTime(t) {
    if (!t || t <= 0) return '--:--.---';
    var m = Math.floor(t / 60);
    var s = t - m * 60;
    return m + ':' + (s < 10 ? '0' : '') + s.toFixed(3);
  }

  function ordinal(n) {
    return n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : n + 'th';
  }

  // Race HUD: lap top-left, position top-centre, speed + nitro top-right,
  // race time bottom-left, minimap bottom-right.
  function drawHud(ctx, race) {
    var player = race.player;
    ctx.textBaseline = 'alphabetic';

    // Lap counter.
    panel(ctx, 16, 14, 168, 62);
    ctx.fillStyle = C.hudAccent;
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('LAP', 30, 36);
    ctx.fillStyle = C.hudText;
    ctx.font = 'bold 30px sans-serif';
    var lapText = Math.min(player.lap, CFG.lapsToWin) + '/' + CFG.lapsToWin;
    ctx.fillText(lapText, 30, 66);
    if (player.lap > CFG.lapsToWin) {
      ctx.fillStyle = '#7ee83a';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText('FINISH', 104, 36);
    }

    // Position, big and centred.
    var pos = ordinal(player.position);
    panel(ctx, W / 2 - 72, 14, 144, 62);
    ctx.textAlign = 'center';
    ctx.fillStyle = C.hudAccent;
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('POSITION', W / 2, 36);
    ctx.fillStyle = C.hudText;
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(pos + ' / ' + CFG.carCount, W / 2, 66);

    // Speed + nitro.
    panel(ctx, W - 196, 14, 180, 62);
    ctx.textAlign = 'right';
    var kmh = Math.round(Math.abs(player.speed) * 0.55);
    ctx.fillStyle = C.hudText;
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(String(kmh), W - 66, 50);
    ctx.fillStyle = C.hudAccent;
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('km/h', W - 30, 50);
    ctx.textAlign = 'left';
    ctx.fillText('NITRO', W - 180, 68);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.roundRect(W - 126, 58, 96, 10, 5);
    ctx.fill();
    ctx.fillStyle = player.nitroActive > 0 ? '#22e6ff' : '#ffb347';
    ctx.beginPath();
    ctx.roundRect(W - 126, 58, 96 * G.clamp(player.nitro, 0, 1), 10, 5);
    ctx.fill();

    // Race time + best lap, bottom-left.
    panel(ctx, 16, H - 62, 220, 48);
    ctx.fillStyle = C.hudAccent;
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('TIME  ' + fmtTime(race.time), 30, H - 38);
    ctx.fillStyle = C.hudText;
    ctx.fillText('BEST  ' + fmtTime(player.bestLap), 30, H - 20);

    // Wrong-way warning.
    if (player.wrongWay && !player.finished) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ff5a2a';
      ctx.font = 'bold 34px sans-serif';
      ctx.fillText('!! WRONG WAY !!', W / 2, 140);
    }

    drawMinimap(ctx, race);
  }

  // Minimap: the whole circuit shape, dots for every car, player ringed.
  function drawMinimap(ctx, race) {
    var mw = 210, mh = 138;
    var x0 = W - mw - 16, y0 = H - mh - 16;
    panel(ctx, x0, y0, mw, mh);
    var sx = (mw - 24) / CFG.worldWidth;
    var sy = (mh - 24) / CFG.worldHeight;
    var s = Math.min(sx, sy);
    var ox = x0 + (mw - CFG.worldWidth * s) / 2;
    var oy = y0 + (mh - CFG.worldHeight * s) / 2;

    ctx.strokeStyle = C.minimapTrack;
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    var pts = TRACK.points;
    ctx.moveTo(ox + pts[0].x * s, oy + pts[0].y * s);
    for (var i = 1; i < pts.length; i++) ctx.lineTo(ox + pts[i].x * s, oy + pts[i].y * s);
    ctx.closePath();
    ctx.stroke();

    for (var j = 0; j < race.cars.length; j++) {
      var car = race.cars[j];
      var dx = ox + car.x * s, dy = oy + car.y * s;
      ctx.fillStyle = car.def.color;
      ctx.beginPath();
      ctx.arc(dx, dy, car.isPlayer ? 6 : 4.5, 0, Math.PI * 2);
      ctx.fill();
      if (car.isPlayer) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(dx, dy, 8.5, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  function centreMessage(ctx, text, sub, color, dy) {
    var yOff = dy || 0;
    ctx.textAlign = 'center';
    ctx.fillStyle = color || C.hudText;
    ctx.font = 'bold 72px sans-serif';
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 12;
    ctx.fillText(text, W / 2, H / 2 - 10 + yOff);
    ctx.shadowBlur = 0;
    if (sub) {
      ctx.font = 'bold 24px sans-serif';
      ctx.fillStyle = C.hudAccent;
      ctx.fillText(sub, W / 2, H / 2 + 34 + yOff);
    }
  }

  // Title / menu screen over the track.
  function drawMenu(ctx, race, selectedCar) {
    ctx.fillStyle = 'rgba(20, 12, 8, 0.55)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 84px sans-serif';
    ctx.shadowColor = 'rgba(0,0,0,0.7)';
    ctx.shadowBlur = 16;
    ctx.fillText('EMBER LOOP', W / 2, 170);
    ctx.shadowBlur = 0;
    ctx.fillStyle = C.hudText;
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('S U N S E T   G R A N D   P R I X', W / 2, 212);
    ctx.font = '20px sans-serif';
    ctx.fillStyle = '#ffe9c4';
    ctx.fillText('3 laps  •  5 cars  •  drift the hairpin, hit the boost pads', W / 2, 258);

    // Car picker: the five silhouettes in a row, selected one highlighted.
    var defs = CFG.cars;
    var startX = W / 2 - (defs.length * 110) / 2;
    for (var i = 0; i < defs.length; i++) {
      var cx = startX + i * 110 + 55;
      var cy = 360;
      if (i === selectedCar) {
        ctx.fillStyle = 'rgba(255, 179, 71, 0.25)';
        ctx.beginPath();
        ctx.roundRect(cx - 48, cy - 48, 96, 96, 12);
        ctx.fill();
        ctx.strokeStyle = '#ffb347';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(cx - 48, cy - 48, 96, 96, 12);
        ctx.stroke();
      }
      var fake = G.makeCar(i, false);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-Math.PI / 2);
      G.drawCar(ctx, fake);
      ctx.restore();
      ctx.fillStyle = i === selectedCar ? '#ffb347' : '#fff6e0';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText(defs[i].name, cx, cy + 68);
    }

    ctx.fillStyle = C.hudText;
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('← → pick your car    •    ENTER or CLICK to race', W / 2, 500);
    ctx.font = '19px sans-serif';
    ctx.fillStyle = '#ffe9c4';
    ctx.fillText('↑ / W accelerate   •   ↓ / S brake & reverse   •   ← → / A D steer', W / 2, 536);
    ctx.fillText('SPACE nitro   •   R respawn   •   M mute', W / 2, 564);
  }

  // Pause overlay.
  function drawPause(ctx) {
    ctx.fillStyle = 'rgba(10, 8, 16, 0.6)';
    ctx.fillRect(0, 0, W, H);
    centreMessage(ctx, 'PAUSED', 'ESC to resume  •  ENTER to restart', '#fff6e0');
  }

  // Podium / results table after the race.
  function drawResults(ctx, race) {
    ctx.fillStyle = 'rgba(20, 12, 8, 0.62)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 56px sans-serif';
    ctx.fillText(race.player.position === 1 ? 'YOU WIN!' : 'RACE COMPLETE', W / 2, 120);
    ctx.fillStyle = C.hudText;
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('Ember Loop — Sunset Grand Prix  •  3 laps', W / 2, 156);

    var rows = race.results;
    var y = 210;
    ctx.font = 'bold 22px sans-serif';
    for (var i = 0; i < rows.length; i++) {
      var car = rows[i];
      var isPlayer = car.isPlayer;
      var rowY = y + i * 52;
      if (isPlayer) {
        ctx.fillStyle = 'rgba(255, 179, 71, 0.22)';
        ctx.beginPath();
        ctx.roundRect(W / 2 - 330, rowY - 26, 660, 42, 10);
        ctx.fill();
      }
      ctx.textAlign = 'left';
      ctx.fillStyle = isPlayer ? '#ffb347' : '#fff6e0';
      ctx.fillText(ordinal(i + 1), W / 2 - 310, rowY);
      ctx.fillStyle = car.def.color;
      ctx.beginPath();
      ctx.arc(W / 2 - 250, rowY - 7, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff6e0';
      ctx.fillText(car.def.name + (isPlayer ? '  (YOU)' : ''), W / 2 - 228, rowY);
      ctx.textAlign = 'right';
      ctx.fillText(car.finished ? fmtTime(car.finishTime) : 'DNF', W / 2 + 310, rowY);
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe9c4';
    ctx.font = '20px sans-serif';
    ctx.fillText('ENTER — race again    •    best lap ' + fmtTime(race.player.bestLap), W / 2, y + rows.length * 52 + 30);
  }

  G.HUD = {
    drawHud: drawHud,
    drawMinimap: drawMinimap,
    centreMessage: centreMessage,
    drawMenu: drawMenu,
    drawPause: drawPause,
    drawResults: drawResults,
    fmtTime: fmtTime,
    ordinal: ordinal
  };
})();
