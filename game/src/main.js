// Browser entry point: resize, controls, audio and animation loop.
import { newRace, startRace, update, useItem } from './race.js';
import { render } from './render.js';

const canvas = document.querySelector('#game');
const context = canvas.getContext('2d');
const keys = new Set();
const query = new URLSearchParams(location.search);
const screenshotScene = query.get('shot');

let state = newRace();
let audioContext = null;
let engineOscillator = null;
let engineGain = null;
let muted = false;
let previousTime = performance.now();

function resizeCanvas() {
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  const width = window.innerWidth;
  const height = window.innerHeight;
  canvas.width = Math.round(width * pixelRatio);
  canvas.height = Math.round(height * pixelRatio);
  canvas.style.width = '100vw';
  canvas.style.height = '100vh';
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
}

function playTone(frequency = 440, duration = 0.12, type = 'sine', volume = 0.045, slide = 0) {
  if (!audioContext || muted) return;
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, audioContext.currentTime);
  if (slide) {
    oscillator.frequency.exponentialRampToValueAtTime(
      Math.max(30, frequency + slide),
      audioContext.currentTime + duration,
    );
  }
  gain.gain.setValueAtTime(volume, audioContext.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + duration);
  oscillator.connect(gain).connect(audioContext.destination);
  oscillator.start();
  oscillator.stop(audioContext.currentTime + duration);
}

function enableAudio() {
  if (!audioContext) {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    audioContext = new AudioContext();
    engineOscillator = audioContext.createOscillator();
    engineGain = audioContext.createGain();
    engineOscillator.type = 'sawtooth';
    engineOscillator.frequency.value = 74;
    engineGain.gain.value = 0;
    engineOscillator.connect(engineGain).connect(audioContext.destination);
    engineOscillator.start();
  }
  if (audioContext.state === 'suspended') audioContext.resume();
}

function beginRace(scene = '') {
  if (!scene) enableAudio();
  state = newRace(4237);
  startRace(state, scene);
  if (!scene) playTone(520, 0.18, 'triangle', 0.05, 180);
}

function onKeyDown(event) {
  const handledKeys = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Enter'];
  if (handledKeys.includes(event.key)) event.preventDefault();
  enableAudio();

  const key = event.key.toLowerCase();
  if (key === 'm') {
    muted = !muted;
    state.muted = muted;
    return;
  }
  if ((key === 'p' || key === 'escape') && state.phase !== 'title' && state.phase !== 'results') {
    state.paused = !state.paused;
    return;
  }
  if (key === 'r' && state.phase === 'results') {
    beginRace();
    return;
  }
  if ((key === 'enter' || key === ' ') && state.phase === 'title') {
    beginRace();
    return;
  }
  if ((key === 'e' || key === 'enter') && state.playerItem) {
    useItem(state);
    playTone(280, 0.2, 'sawtooth', 0.05, 520);
    return;
  }
  keys.add(key);
}

function onKeyUp(event) {
  keys.delete(event.key.toLowerCase());
}

function onPointerDown() {
  enableAudio();
  if (state.phase === 'title' || state.phase === 'results') {
    beginRace();
  } else if (state.playerItem) {
    useItem(state);
    playTone(290, 0.2, 'triangle', 0.05, 430);
  }
}

function updateEngineAudio() {
  if (!engineOscillator || !engineGain || !audioContext) return;
  const speed = Math.hypot(state.karts[0].vx, state.karts[0].vy);
  engineOscillator.frequency.setTargetAtTime(65 + speed * 0.72, audioContext.currentTime, 0.06);
  const volume = state.phase === 'race' ? 0.012 + Math.min(0.035, speed / 7000) : 0;
  engineGain.gain.setTargetAtTime(muted ? 0 : volume, audioContext.currentTime, 0.08);
}

function frame(now) {
  const deltaTime = Math.min(0.04, (now - previousTime) / 1000);
  previousTime = now;
  const input = {
    up: keys.has('arrowup') || keys.has('w'),
    down: keys.has('arrowdown') || keys.has('s'),
    left: keys.has('arrowleft') || keys.has('a'),
    right: keys.has('arrowright') || keys.has('d'),
    drift: keys.has(' ') || keys.has('shift'),
  };
  const previousPhase = state.phase;
  update(state, deltaTime, input);

  if (previousPhase === 'countdown' && state.phase === 'race') {
    playTone(660, 0.35, 'triangle', 0.06, 320);
  } else if (state.phase === 'countdown' && Math.ceil(state.countdown) !== Math.ceil(state.countdown + deltaTime)) {
    playTone(state.countdown < 0.2 ? 720 : 430, 0.09, 'sine', 0.04);
  }

  updateEngineAudio();
  render(context, state, window.innerWidth, window.innerHeight);
  requestAnimationFrame(frame);
}

resizeCanvas();
window.addEventListener('resize', resizeCanvas);
window.addEventListener('keydown', onKeyDown);
window.addEventListener('keyup', onKeyUp);
canvas.addEventListener('pointerdown', onPointerDown);
if (screenshotScene) beginRace(screenshotScene);
requestAnimationFrame(frame);
