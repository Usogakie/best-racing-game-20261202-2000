/* Ember Loop — input.js
 * One job: turn keyboard and mouse into game controls. Arrows/WASD drive,
 * Space is nitro, R respawns, Enter starts / advances menus, Esc pauses,
 * mouse click does the same as Enter on menu screens. Also tracks which
 * keys are held so the player car reads a clean control object.
 */
(function () {
  'use strict';

  var G = window.EMBER;

  var keys = {};

  var KEYMAP = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    Space: 'nitro',
    Enter: 'confirm',
    KeyR: 'respawn',
    Escape: 'pause',
    KeyP: 'pause',
    KeyM: 'mute'
  };

  var pressed = {}; // edge-triggered: true only on the frame the key went down

  function onKeyDown(e) {
    var action = KEYMAP[e.code];
    if (!action) return;
    if (e.code === 'Space' || e.code.indexOf('Arrow') === 0) e.preventDefault();
    if (!keys[action]) pressed[action] = true;
    keys[action] = true;
  }

  function onKeyUp(e) {
    var action = KEYMAP[e.code];
    if (action) keys[action] = false;
  }

  // The driving control object the player car consumes each frame.
  function playerControl() {
    return {
      throttle: !!(keys.up),
      brake: !!(keys.down),
      steer: (keys.right ? 1 : 0) - (keys.left ? 1 : 0),
      nitro: !!(keys.nitro)
    };
  }

  // True once after the key went down; callers consume it per frame.
  function wasPressed(action) {
    if (pressed[action]) { pressed[action] = false; return true; }
    return false;
  }

  function endFrame() {
    for (var k in pressed) pressed[k] = false;
  }

  function bind(canvas, onClick) {
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('mousedown', function (e) {
      e.preventDefault();
      if (onClick) onClick(e.offsetX, e.offsetY);
    });
    window.addEventListener('blur', function () {
      for (var k in keys) keys[k] = false;
    });
  }

  G.INPUT = {
    bind: bind,
    playerControl: playerControl,
    wasPressed: wasPressed,
    endFrame: endFrame,
    held: keys
  };
})();
