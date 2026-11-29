// TUMBLEWORKS — tuning numbers, colours and sizes in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720, groundY: 620 };

export const STEP = 1 / 60;
export const SUBSTEPS = 3;
export const ITERATIONS = 5;

export const GRAVITY_DEFAULT = 980; // px / s^2
export const GRAVITY_MIN = 0;
export const GRAVITY_MAX = 2200;

export const PALETTE = {
  skyTop: '#7ec8f2',
  skyMid: '#bfe6f7',
  skyLow: '#ffe9b8',
  sun: '#ffd94d',
  hillFar: '#8fc3a0',
  hillNear: '#6aa877',
  ground: '#7a5a38',
  groundTop: '#5da24a',
  groundDark: '#5d4226',
  wood: '#b07a3f',
  woodDark: '#8a5c2b',
  metal: '#7d8aa0',
  metalDark: '#5a6678',
  rope: '#d9c08a',
  spring: '#e5534b',
  rubber: '#3a3f4a',
  bomb: '#22242c',
  cart: '#e5534b',
  flag: '#2f9e44',
  text: '#1d2733',
  panel: '#ffffff',
  accent: '#ff7a1a',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

export const TOOLS = [
  { id: 'beam', label: 'Beam', key: '1', hint: 'Drag to lay a plank' },
  { id: 'ball', label: 'Ball', key: '2', hint: 'Click to drop a ball' },
  { id: 'wheel', label: 'Wheel', key: '3', hint: 'Click to place a wheel' },
  { id: 'motor', label: 'Motor', key: '4', hint: 'Click: a wheel that spins' },
  { id: 'rope', label: 'Rope', key: '5', hint: 'Drag between two points' },
  { id: 'spring', label: 'Spring', key: '6', hint: 'Drag between two points' },
  { id: 'anchor', label: 'Anchor', key: '7', hint: 'Click: a fixed pin' },
  { id: 'bomb', label: 'Bomb', key: '8', hint: 'Click: explodes in a moment' },
  { id: 'grab', label: 'Grab', key: '9', hint: 'Drag parts around' },
  { id: 'eraser', label: 'Eraser', key: '0', hint: 'Click a part to remove it' },
];

export const MODES = [
  { id: 'sandbox', label: 'Free Play' },
  { id: 'bridge', label: 'Bridge the Gap' },
  { id: 'tower', label: 'Tower Takedown' },
];

export const BEST_KEY = 'tumbleworks.best';
