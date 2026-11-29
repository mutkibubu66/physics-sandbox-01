// TUMBLEWORKS main loop — wires the world, renderer, input and sounds
// together, runs the fixed-step simulation, and keeps the DOM toolbar, HUD
// and status line in step with the game. ?shot=1..4 stages a screenshot
// scene instead of starting an empty sandbox.
import { FIELD, MODES, STEP, TOOLS } from './config.js';
import { World, MODE_SANDBOX } from './world.js';
import { drawWorld } from './render.js';
import { createInput } from './input.js';
import { SoundBank } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const scoreEl = document.getElementById('score');
const hintEl = document.getElementById('hint');
const toolbarEl = document.getElementById('toolbar');
const modeEl = document.getElementById('modes');

const world = new World();
world.loadBest();
const sounds = new SoundBank();

const input = createInput(canvas, world, sounds, (tool) => {
  for (const btn of toolbarEl.querySelectorAll('button')) {
    btn.classList.toggle('active', btn.dataset.tool === tool);
  }
  updateHint();
});

// Build the toolbar buttons from the tool list.
for (const t of TOOLS) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.dataset.tool = t.id;
  btn.textContent = `${t.label} ${t.key}`;
  btn.title = t.hint;
  btn.addEventListener('click', () => input.setTool(t.id));
  toolbarEl.appendChild(btn);
}
// Build the mode tabs.
for (const m of MODES) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.dataset.mode = m.id;
  btn.textContent = m.label;
  btn.addEventListener('click', () => {
    world.setMode(m.id);
    for (const b of modeEl.querySelectorAll('button')) b.classList.toggle('active', b.dataset.mode === m.id);
    sounds.click();
    updateHint();
  });
  modeEl.appendChild(btn);
}
modeEl.querySelector('[data-mode="sandbox"]').classList.add('active');
toolbarEl.querySelector('[data-tool="beam"]').classList.add('active');

// Simulation controls.
const playBtn = document.getElementById('play');
const resetBtn = document.getElementById('reset');
const gravityEl = document.getElementById('gravity');
const gravityVal = document.getElementById('gravity-val');
const windEl = document.getElementById('wind');
const windVal = document.getElementById('wind-val');
const slowBtn = document.getElementById('slowmo');
const muteBtn = document.getElementById('mute');

playBtn.addEventListener('click', () => {
  world.paused = !world.paused;
  sounds.click();
});
resetBtn.addEventListener('click', () => { world.reset(); sounds.click(); });
gravityEl.addEventListener('input', () => {
  world.engine.gravity = Number(gravityEl.value);
  gravityVal.textContent = `${(Number(gravityEl.value) / 980).toFixed(1)}×`;
});
windEl.addEventListener('input', () => {
  world.engine.wind = Number(windEl.value);
  windVal.textContent = Number(windEl.value) > 0 ? `→ ${windEl.value}` : Number(windEl.value) < 0 ? `← ${-Number(windEl.value)}` : 'calm';
});
slowBtn.addEventListener('click', () => {
  world.engine.timeScale = world.engine.timeScale === 1 ? 0.35 : 1;
  slowBtn.classList.toggle('active', world.engine.timeScale !== 1);
  sounds.click();
});
muteBtn.addEventListener('click', () => {
  sounds.muted = !sounds.muted;
  muteBtn.textContent = sounds.muted ? '🔇 Muted' : '🔊 Sound';
  if (!sounds.muted) sounds.click();
});
gravityEl.value = String(world.engine.gravity);

const HINTS = {
  beam: 'Beam: drag from one point to another to lay a plank. Q / E rotate the snap angle.',
  ball: 'Ball: click anywhere to drop a bouncy ball.',
  wheel: 'Wheel: click to place a rolling wheel.',
  motor: 'Motor: click to place a wheel that spins on its own — build a car!',
  rope: 'Rope: drag between two points; both ends pin in place.',
  spring: 'Spring: drag between two points for a bouncy link.',
  anchor: 'Anchor: click to pin a fixed golden point in the sky.',
  bomb: 'Bomb: click to plant a bomb — it blows in a moment!',
  grab: 'Grab: drag any part around while the world runs.',
  eraser: 'Eraser: click a part to remove it.',
};

function updateHint() {
  hintEl.textContent = HINTS[input.tool] || '';
}

function updateHud() {
  scoreEl.textContent = world.scoreLine;
  playBtn.textContent = world.paused ? '▶ Play' : '⏸ Pause';
  const modeName = MODES.find((m) => m.id === world.mode).label;
  statusEl.textContent = `${modeName}. ${world.scoreLine}${world.result ? ` ${world.result.title} Score ${world.result.score}.` : ''}`;
}

// Screenshot staging: ?shot=1..4 builds a fixed scene and pauses it.
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
let shotTitle = '';
if (shot) {
  const staged = stageShot(shot, world);
  shotTitle = staged.title;
  document.title = `TUMBLEWORKS — ${shotTitle}`;
  for (const b of modeEl.querySelectorAll('button')) b.classList.toggle('active', b.dataset.mode === world.mode);
}

// Size the canvas to the window while keeping the 1280x720 field.
function resize() {
  const wrap = document.getElementById('stage');
  const w = wrap.clientWidth;
  const h = wrap.clientHeight;
  const scale = Math.min(w / FIELD.width, h / FIELD.height);
  canvas.width = Math.round(FIELD.width * scale * (window.devicePixelRatio || 1));
  canvas.height = Math.round(FIELD.height * scale * (window.devicePixelRatio || 1));
  canvas.style.width = `${Math.round(FIELD.width * scale)}px`;
  canvas.style.height = `${Math.round(FIELD.height * scale)}px`;
}
window.addEventListener('resize', resize);
resize();

let last = performance.now();
let acc = 0;
let announcedResult = null;

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  acc += dt;
  let steps = 0;
  while (acc >= STEP && steps < 5) {
    world.step(STEP);
    acc -= STEP;
    steps++;
  }
  // Sounds for this frame's events.
  const frameEvents = world.frameEvents || [];
  world.frameEvents = [];
  for (const ev of frameEvents) {
    if (ev.type === 'thud') sounds.thud(ev.power);
    if (ev.type === 'explosion') sounds.explosion();
  }
  if (world.result && announcedResult !== world.result) {
    announcedResult = world.result;
    if (world.result.win) sounds.win();
    else sounds.lose();
  }
  if (!world.result) announcedResult = null;

  const dpr = window.devicePixelRatio || 1;
  const scale = canvas.width / FIELD.width;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, FIELD.width, FIELD.height);
  drawWorld(ctx, world, input.ghost(), { hint: '' });
  updateHud();
  requestAnimationFrame(frame);
}
updateHint();
requestAnimationFrame(frame);
