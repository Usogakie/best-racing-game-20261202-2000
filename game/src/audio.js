/* Ember Loop — audio.js
 * One job: every sound, synthesised live with WebAudio — no audio files.
 * Engine hum follows speed, drifting hisses, countdown beeps, a finish
 * jingle, and a soft thump on boost pads. Starts only after a user gesture.
 */
(function () {
  'use strict';

  var G = window.EMBER;

  var ctx = null;
  var master = null;
  var engineOsc = null;
  var engineGain = null;
  var engineFilter = null;
  var skidSource = null;
  var skidGain = null;
  var muted = false;
  var started = false;

  function ensure() {
    if (started) return true;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);

      // Engine: two detuned saws through a lowpass.
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 60;
      var engineOsc2 = ctx.createOscillator();
      engineOsc2.type = 'square';
      engineOsc2.frequency.value = 30;
      engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 700;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(engineFilter);
      engineOsc2.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(master);
      engineOsc.start();
      engineOsc2.start();
      G._engineOsc2 = engineOsc2;

      // Skid: looped noise buffer through a bandpass.
      var len = ctx.sampleRate * 1;
      var buf = ctx.createBuffer(1, len, ctx.sampleRate);
      var data = buf.getChannelData(0);
      for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      skidSource = ctx.createBufferSource();
      skidSource.buffer = buf;
      skidSource.loop = true;
      var skidFilter = ctx.createBiquadFilter();
      skidFilter.type = 'bandpass';
      skidFilter.frequency.value = 900;
      skidFilter.Q.value = 0.8;
      skidGain = ctx.createGain();
      skidGain.gain.value = 0;
      skidSource.connect(skidFilter);
      skidFilter.connect(skidGain);
      skidGain.connect(master);
      skidSource.start();

      started = true;
      return true;
    } catch (err) {
      return false;
    }
  }

  function resume() {
    if (ensure() && ctx.state === 'suspended') ctx.resume();
  }

  function setEngine(speedFrac, boosting, offTrack) {
    if (!started || muted) return;
    var t = ctx.currentTime;
    var freq = 55 + speedFrac * 165 + (boosting ? 40 : 0);
    engineOsc.frequency.setTargetAtTime(freq, t, 0.05);
    if (G._engineOsc2) G._engineOsc2.frequency.setTargetAtTime(freq * 0.5, t, 0.05);
    engineFilter.frequency.setTargetAtTime(500 + speedFrac * 1400, t, 0.08);
    engineGain.gain.setTargetAtTime(0.05 + speedFrac * 0.075, t, 0.1);
  }

  function setSkid(amount) {
    if (!started) return;
    skidGain.gain.setTargetAtTime(muted ? 0 : G.clamp(amount, 0, 0.16), ctx.currentTime, 0.06);
  }

  function beep(freq, dur, when, type) {
    if (!started || muted) return;
    var t = ctx.currentTime + (when || 0);
    var o = ctx.createOscillator();
    var g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.25, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(master);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  function countdownBeep(final) {
    beep(final ? 880 : 440, final ? 0.5 : 0.18, 0, final ? 'triangle' : 'square');
  }

  function thump() {
    beep(120, 0.16, 0, 'sine');
    beep(240, 0.1, 0.02, 'triangle');
  }

  function jingle() {
    var notes = [523, 659, 784, 1047, 784, 1047];
    for (var i = 0; i < notes.length; i++) beep(notes[i], 0.22, i * 0.13, 'triangle');
  }

  function toggleMute() {
    muted = !muted;
    if (master) master.gain.value = muted ? 0 : 0.5;
    return muted;
  }

  G.AUDIO = {
    resume: resume,
    setEngine: setEngine,
    setSkid: setSkid,
    countdownBeep: countdownBeep,
    thump: thump,
    jingle: jingle,
    toggleMute: toggleMute,
    isMuted: function () { return muted; }
  };
})();
