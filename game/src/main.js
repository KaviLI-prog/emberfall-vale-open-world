// Emberfall Vale — browser shell: canvas, keyboard/mouse, tiny synth sounds.
// All rules live in state.js and all drawing in render.js; this file only
// feeds input in and pixels out. No network requests, no external assets.

import { createState, update, interact, makeShotState } from './state.js';
import { draw } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = 1280, H = 720;
canvas.width = W; canvas.height = H;

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
let state = shot ? makeShotState(shot) : createState();
if (shot) {
  // Screenshot mode: one deterministic frame, exactly as the headless
  // screenshot tool renders it. ?shot=title|village|road|map|castle
  draw(ctx, state, W, H);
} else {
  const keys = new Set();
  const input = { left: false, right: false, up: false, down: false, sprint: false, swing: false };
  let audio = null;

  function beep(freq, dur = 0.12, type = 'sine', gain = 0.05) {
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      const osc = audio.createOscillator();
      const g = audio.createGain();
      osc.type = type; osc.frequency.value = freq;
      g.gain.setValueAtTime(gain, audio.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + dur);
      osc.connect(g).connect(audio.destination);
      osc.start(); osc.stop(audio.currentTime + dur);
    } catch { /* sound is decoration; never break the game for it */ }
  }

  function refreshInput() {
    input.left = keys.has('a') || keys.has('arrowleft');
    input.right = keys.has('d') || keys.has('arrowright');
    input.up = keys.has('w') || keys.has('arrowup');
    input.down = keys.has('s') || keys.has('arrowdown');
    input.sprint = keys.has('shift');
  }

  addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    keys.add(k);
    refreshInput();
    if (state.mode === 'title' && (k === 'enter' || k === ' ')) {
      state.mode = 'play';
      beep(523, 0.16); setTimeout(() => beep(784, 0.2), 110);
      return;
    }
    if (state.mode === 'win' && k === 'r') { state = createState(); state.mode = 'play'; return; }
    if (k === 'm' || (k === 'escape' && state.mode === 'map')) {
      state.mode = state.mode === 'map' ? 'play' : 'map';
      return;
    }
    if (state.mode !== 'play') return;
    if (k === 'e' || k === 'enter') {
      const before = state.questIndex;
      const what = interact(state);
      if (what) beep(what === 'bell' ? 880 : 440, what === 'bell' ? 0.7 : 0.1, 'triangle');
      if (state.questIndex !== before) { beep(659, 0.14); setTimeout(() => beep(988, 0.22), 120); }
    }
    if (k === ' ' || k === 'j') { input.swing = true; beep(220, 0.07, 'sawtooth', 0.025); }
  });
  addEventListener('keyup', (e) => {
    keys.delete(e.key.toLowerCase());
    refreshInput();
  });
  canvas.addEventListener('pointerdown', () => {
    if (state.mode === 'title') { state.mode = 'play'; return; }
    if (state.mode === 'play') {
      if (state.dialogue) interact(state);
      else { input.swing = true; beep(220, 0.07, 'sawtooth', 0.025); }
    }
  });

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(state, input, dt);
    input.swing = false;
    draw(ctx, state, W, H);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
