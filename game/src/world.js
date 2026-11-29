// TUMBLEWORKS world — part factories (beams, balls, wheels, motors, ropes,
// springs, anchors, bombs), the three modes and their challenges, scoring and
// the result banner. The physics engine does the moving; this file decides
// what exists and what counts as winning.
import { FIELD, PALETTE } from './config.js';
import { Engine, makeConstraint, makePart, makeParticle } from './physics.js';

export const MODE_SANDBOX = 'sandbox';
export const MODE_BRIDGE = 'bridge';
export const MODE_TOWER = 'tower';

/** How many beam segments fit along a plank of this length. */
function beamSegments(length) {
  return Math.max(2, Math.min(9, Math.round(length / 42)));
}

export function buildBeam(engine, x0, y0, x1, y1) {
  const length = Math.hypot(x1 - x0, y1 - y0);
  if (length < 24) return null;
  const n = beamSegments(length);
  const particles = [];
  const constraints = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    particles.push(makeParticle(
      x0 + (x1 - x0) * t, y0 + (y1 - y0) * t,
      7, 1, PALETTE.wood, 'beam',
    ));
  }
  for (let i = 0; i < n; i++) constraints.push(makeConstraint(particles[i], particles[i + 1], 'rigid', 1));
  // Cross-bracing so a long plank bends instead of snapping apart.
  for (let i = 0; i + 2 <= n; i++) constraints.push(makeConstraint(particles[i], particles[i + 2], 'rigid', 0.6));
  return engine.addPart(makePart('beam', particles, constraints, { length }));
}

export function buildBall(engine, x, y, radius) {
  const r = radius || 16 + Math.random() * 10;
  const colors = ['#e5534b', '#4fc3f7', '#f2c94c', '#9b7ede', '#2f9e44'];
  const p = makeParticle(x, y, r, 1, colors[Math.floor(Math.random() * colors.length)], 'ball');
  return engine.addPart(makePart('ball', [p], []));
}

export function buildWheel(engine, x, y, radius, motor) {
  const r = radius || 34;
  const hub = makeParticle(x, y, 8, 1, PALETTE.metalDark, 'wheel');
  const rim = [];
  const constraints = [];
  const spokes = 8;
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2;
    const p = makeParticle(x + Math.cos(a) * r, y + Math.sin(a) * r, 9, 1, PALETTE.rubber, 'wheel');
    rim.push(p);
    constraints.push(makeConstraint(hub, p, 'rigid', 1));
  }
  for (let i = 0; i < spokes; i++) {
    constraints.push(makeConstraint(rim[i], rim[(i + 1) % spokes], 'rigid', 1));
    constraints.push(makeConstraint(rim[i], rim[(i + 2) % spokes], 'rigid', 0.5));
  }
  const part = engine.addPart(makePart(motor ? 'motor' : 'wheel', [hub, ...rim], constraints, { radius: r }));
  if (motor) engine.motors.push({ part, speed: 185, dir: 1 });
  return part;
}

export function buildRope(engine, x0, y0, x1, y1) {
  const length = Math.hypot(x1 - x0, y1 - y0);
  if (length < 20) return null;
  const n = Math.max(3, Math.min(14, Math.round(length / 26)));
  const particles = [];
  const constraints = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const p = makeParticle(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, 4, 1, PALETTE.rope, 'rope');
    particles.push(p);
  }
  // Pin both ends to whatever they were dragged from.
  particles[0].invMass = 0;
  particles[n].invMass = 0;
  for (let i = 0; i < n; i++) constraints.push(makeConstraint(particles[i], particles[i + 1], 'rope', 1));
  return engine.addPart(makePart('rope', particles, constraints, { length }));
}

export function buildSpring(engine, x0, y0, x1, y1) {
  const length = Math.hypot(x1 - x0, y1 - y0);
  if (length < 24) return null;
  const a = makeParticle(x0, y0, 7, 1, PALETTE.spring, 'spring');
  const b = makeParticle(x1, y1, 7, 1, PALETTE.spring, 'spring');
  const c = makeConstraint(a, b, 'spring', 1);
  return engine.addPart(makePart('spring', [a, b], [c], { length }));
}

export function buildAnchor(engine, x, y) {
  const p = makeParticle(x, y, 9, 0, '#ffd94d', 'anchor');
  return engine.addPart(makePart('anchor', [p], []));
}

export function buildBomb(engine, x, y) {
  const p = makeParticle(x, y, 13, 1, PALETTE.bomb, 'bomb');
  const part = engine.addPart(makePart('bomb', [p], []));
  engine.bombs.push({ part, timer: 0.7 });
  return part;
}

/** A little cart: two wheels joined by a body, with a motor on the rear wheel. */
export function buildCart(engine, x, y) {
  const rear = buildWheel(engine, x, y, 30, true);
  const front = buildWheel(engine, x + 86, y, 30, false);
  const body = makeParticle(x + 43, y - 46, 12, 1, PALETTE.cart, 'cart');
  const cartPart = engine.addPart(makePart('cart', [body], []));
  // A light chassis: body to each hub, and hub to hub, so the cart holds its
  // shape without dragging a plank along the ground.
  const link = (a, b) => engine.constraints.push(makeConstraint(a, b, 'rigid', 0.9));
  link(body, rear.particles[0]);
  link(body, front.particles[0]);
  link(rear.particles[0], front.particles[0]);
  return { rear, front, body, cartPart };
}

/**
 * A triangulated truss bridge across the gap, built as one part so its joints
 * hold: bottom and top chords, verticals and diagonals. Strong enough for the cart.
 */
export function buildTrussBridge(engine) {
  const yB = FIELD.groundY + 7; // bottom chord buried so the deck is flush with the banks
  const yT = FIELD.groundY - 120; // top chord, high enough to clear the cart
  const xs = [500, 710, 920]; // ends well onto each bank, middle over the gap
  const pts = [];
  for (const x of xs) {
    pts.push(makeParticle(x, yB, 7, 1, PALETTE.wood, 'beam'));
    pts.push(makeParticle(x, yT, 7, 1, PALETTE.wood, 'beam'));
  }
  const constraints = [];
  const at = (i, top) => pts[i * 2 + (top ? 1 : 0)];
  for (let i = 0; i < 2; i++) {
    constraints.push(makeConstraint(at(i, false), at(i + 1, false), 'rigid', 1)); // bottom chord
    constraints.push(makeConstraint(at(i, true), at(i + 1, true), 'rigid', 1)); // top chord
    constraints.push(makeConstraint(at(i, false), at(i, true), 'rigid', 1)); // vertical
    constraints.push(makeConstraint(at(i, false), at(i + 1, true), 'rigid', 1)); // one diagonal
  }
  constraints.push(makeConstraint(at(2, false), at(2, true), 'rigid', 1));
  // Deck rail: pinned pegs every ~52 px along the bottom chord, so the
  // cart's wheels have a continuous surface to roll on between the joints.
  for (let x = 544; x < 920; x += 44) {
    const peg = makeParticle(x, yB, 5, 0, PALETTE.wood, 'beam');
    pts.push(peg);
  }
  // Pin the whole bottom chord to the banks so the cart drives over it
  // instead of shoving it (pinned joints skip ground collision).
  pts[0].invMass = 0;
  pts[2].invMass = 0;
  pts[4].invMass = 0;
  return engine.addPart(makePart('truss', pts, constraints, { length: 420 }));
}

/** The tower challenge's stack of wooden crates on a platform. */
export function buildTower(engine, baseX, baseY) {
  const crates = [];
  const rows = 5;
  const cols = 3;
  for (let row = 0; row < rows; row++) {
    const count = cols - (row >= 3 ? 1 : 0);
    for (let col = 0; col < count; col++) {
      const x = baseX + (col - (count - 1) / 2) * 46;
      const y = baseY - row * 44 - 22;
      const p = makeParticle(x, y, 20, 1, row % 2 ? PALETTE.wood : PALETTE.woodDark, 'crate');
      crates.push(engine.addPart(makePart('crate', [p], [])));
    }
  }
  return crates;
}

export class World {
  constructor() {
    this.engine = new Engine();
    this.mode = MODE_SANDBOX;
    this.paused = false;
    this.partsUsed = 0;
    this.shotsLeft = 0; // tower mode budget
    this.startTime = 0;
    this.elapsed = 0;
    this.result = null; // { title, detail, score, win }
    this.best = 0;
    this.cart = null;
    this.towerCrates = [];
    this.towerStart = 0;
    this.sparkles = []; // impact particles {x,y,vx,vy,life,color,size}
    this.clouds = [
      { x: 120, y: 90, s: 1.0, v: 6 },
      { x: 520, y: 60, s: 1.4, v: 4 },
      { x: 900, y: 120, s: 0.8, v: 8 },
      { x: 1120, y: 70, s: 1.2, v: 5 },
    ];
    this.time = 0;
    this.frameEvents = []; // engine events drained this step, for sounds
    this.setMode(MODE_SANDBOX);
  }

  setMode(mode) {
    this.mode = mode;
    this.engine.clear();
    this.sparkles = [];
    this.result = null;
    this.partsUsed = 0;
    this.elapsed = 0;
    this.startTime = this.time;
    this.cart = null;
    this.towerCrates = [];
    this.shotsLeft = 0;
    if (mode === MODE_BRIDGE) {
      this.engine.gap = { x0: 560, x1: 860 };
      this.cart = buildCart(this.engine, 300, FIELD.groundY - 30);
      // An anchor post on the near bank to tie ropes to.
      buildAnchor(this.engine, 520, FIELD.groundY - 130);
    } else if (mode === MODE_TOWER) {
      this.shotsLeft = 5;
      this.towerCrates = buildTower(this.engine, 1010, FIELD.groundY);
      this.towerStart = this.towerCrates.length;
      buildAnchor(this.engine, 180, 180);
    }
  }

  reset() {
    this.setMode(this.mode);
  }

  /** Place a part with the active tool. Returns true when something was built. */
  place(tool, x0, y0, x1, y1) {
    let part = null;
    if (tool === 'beam') part = buildBeam(this.engine, x0, y0, x1, y1);
    else if (tool === 'ball') part = buildBall(this.engine, x1, y1);
    else if (tool === 'wheel') part = buildWheel(this.engine, x1, y1, 34, false);
    else if (tool === 'motor') part = buildWheel(this.engine, x1, y1, 34, true);
    else if (tool === 'rope') part = buildRope(this.engine, x0, y0, x1, y1);
    else if (tool === 'spring') part = buildSpring(this.engine, x0, y0, x1, y1);
    else if (tool === 'anchor') part = buildAnchor(this.engine, x1, y1);
    else if (tool === 'bomb') part = buildBomb(this.engine, x1, y1);
    if (part) {
      this.partsUsed++;
      if (this.mode === MODE_TOWER && (tool === 'ball' || tool === 'bomb')) {
        this.shotsLeft = Math.max(0, this.shotsLeft - 1);
      }
      return true;
    }
    return false;
  }

  eraseAt(x, y) {
    let best = null;
    let bestD = 46;
    for (const part of this.engine.parts) {
      if (part.kind === 'cart') continue;
      for (const p of part.particles) {
        const d = Math.hypot(p.x - x, p.y - y);
        if (d < bestD) { bestD = d; best = part; }
      }
    }
    if (best) {
      // The cart's body part is not its wheels; protect the whole vehicle.
      if (this.cart && (best === this.cart.rear || best === this.cart.front)) return false;
      this.engine.removePart(best);
      return true;
    }
    return false;
  }

  nearestParticle(x, y, maxD) {
    let best = null;
    let bestD = maxD || 60;
    for (const p of this.engine.particles) {
      if (p.invMass === 0) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }

  step(dt) {
    if (this.paused || this.result) {
      // Keep clouds drifting even when paused.
      this.time += dt * 0.2;
      this.updateClouds(dt);
      return;
    }
    this.time += dt;
    this.elapsed = this.time - this.startTime;
    this.engine.step(dt);
    this.updateClouds(dt);
    this.updateSparkles(dt);
    // Drain engine events into sparkles / sounds.
    const events = this.engine.events;
    for (const ev of events) {
      if (ev.type === 'dust' || ev.type === 'thud') this.burst(ev.x, ev.y, ev.type === 'dust' ? 6 : 10, ev.type === 'dust' ? '#c9b18a' : '#ffd94d', ev.power);
      if (ev.type === 'explosion') this.burst(ev.x, ev.y, 34, '#ff7a1a', 1);
    }
    this.engine.events = [];
    this.frameEvents = events;
    this.checkWin();
  }

  updateClouds(dt) {
    for (const c of this.clouds) {
      c.x += c.v * dt + this.engine.wind * dt * 0.02;
      if (c.x > FIELD.width + 140) c.x = -140;
      if (c.x < -160) c.x = FIELD.width + 120;
    }
  }

  updateSparkles(dt) {
    for (const s of this.sparkles) {
      s.life -= dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 500 * dt;
    }
    this.sparkles = this.sparkles.filter((s) => s.life > 0);
  }

  burst(x, y, count, color, power) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (60 + Math.random() * 220) * (0.4 + power);
      this.sparkles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 80,
        life: 0.35 + Math.random() * 0.4,
        color, size: 2 + Math.random() * 3,
      });
    }
  }

  checkWin() {
    if (this.result) return;
    if (this.mode === MODE_BRIDGE && this.cart) {
      const body = this.cart.body;
      if (body.x > 980 && body.y < FIELD.groundY - 10) {
        const score = Math.max(100, Math.round(1000 - this.partsUsed * 25 - this.elapsed * 4));
        this.finish(true, 'Bridge crossed!', `The cart reached the flag in ${this.elapsed.toFixed(1)}s using ${this.partsUsed} parts.`, score);
      } else if (body.y > FIELD.groundY + 30 && body.x > 560 && body.x < 860) {
        this.finish(false, 'The cart fell in the gap!', 'Add more beams or a rope — then press Reset and try again.', 0);
      }
    }
    if (this.mode === MODE_TOWER) {
      const fallen = this.towerCrates.filter((c) => {
        const p = c.particles[0];
        return p.y > FIELD.groundY - 5 || Math.abs(p.x - 1010) > 130;
      }).length;
      const pct = Math.round((fallen / this.towerStart) * 100);
      if (pct >= 70) {
        const score = Math.max(100, Math.round(500 + pct * 5 - (5 - this.shotsLeft) * 20));
        this.finish(true, `Tower down — ${pct}% toppled!`, `${fallen} of ${this.towerStart} crates knocked off with ${this.shotsLeft} shots left.`, score);
      } else if (this.shotsLeft <= 0 && this.engine.bombs.length === 0 && this.elapsed > 6) {
        // Out of shots: judge what fell.
        if (pct >= 40) this.finish(true, `Tower shaken — ${pct}% down!`, `${fallen} of ${this.towerStart} crates fell. Not a full topple, but a solid hit.`, Math.round(200 + pct * 3));
        else this.finish(false, `Out of shots — ${pct}% down.`, 'The tower still stands. Press Reset and aim better.', Math.round(pct * 2));
      }
    }
  }

  finish(win, title, detail, score) {
    this.result = { title, detail, score, win };
    if (score > this.best) {
      this.best = score;
      try { localStorage.setItem('tumbleworks.best', String(score)); } catch { /* offline play */ }
    }
    this.engine.events.push({ type: 'win', x: FIELD.width / 2, y: 300, power: 1 });
  }

  loadBest() {
    try {
      const v = Number(localStorage.getItem('tumbleworks.best'));
      if (Number.isFinite(v)) this.best = v;
    } catch { /* ignore */ }
  }

  get scoreLine() {
    if (this.mode === MODE_BRIDGE) return `Parts: ${this.partsUsed}   Time: ${this.elapsed.toFixed(1)}s   Best: ${this.best}`;
    if (this.mode === MODE_TOWER) return `Shots left: ${this.shotsLeft}   Crates down: ${this.towerCrates.filter((c) => c.particles[0].y > FIELD.groundY - 5).length}/${this.towerStart}   Best: ${this.best}`;
    return `Parts built: ${this.partsUsed}   Best score: ${this.best}`;
  }
}
