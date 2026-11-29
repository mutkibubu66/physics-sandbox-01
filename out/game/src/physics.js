// TUMBLEWORKS physics — a small hand-rolled verlet engine: particles with
// previous positions, distance constraints (rigid beams, slack ropes, bouncy
// springs), circle collisions, ground and walls, motors that spin wheels,
// and bombs that shove everything nearby. No library, no network.
import { FIELD, ITERATIONS, SUBSTEPS } from './config.js';

export function makeParticle(x, y, radius, invMass, color, kind) {
  return {
    x, y, px: x, py: y, radius,
    invMass, // 0 = pinned (anchor / fixed point)
    color, kind: kind || 'part',
    group: -1, // which built part this belongs to
    vx: 0, vy: 0, cool: 0, // impact-event cooldown, in substeps
  };
}

export function makeConstraint(a, b, type, stiffness) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return {
    a, b, type: type || 'rigid', // rigid | rope | spring
    rest: Math.hypot(dx, dy),
    stiffness: stiffness === undefined ? 1 : stiffness,
  };
}

/** A built part: a group of particles + constraints, drawn as one thing. */
export function makePart(kind, particles, constraints, extra) {
  const part = {
    kind, particles, constraints,
    dead: false,
    ...(extra || {}),
  };
  for (const p of particles) p.group = part.id;
  return part;
}

let nextPartId = 1;
export function nextId() { return nextPartId++; }

export class Engine {
  constructor() {
    this.particles = [];
    this.constraints = [];
    this.parts = [];
    this.motors = []; // { part, cx, cy, speed, dir }
    this.bombs = []; // { part, timer }
    this.gravity = 980;
    this.wind = 0;
    this.timeScale = 1;
    this.trauma = 0; // screen shake, 0..1
    this.events = []; // { type, x, y, power } drained by the game each frame
    this.gap = null; // { x0, x1 } a hole in the ground, or null
  }

  addPart(part) {
    part.id = nextId();
    for (const p of part.particles) p.group = part.id;
    this.parts.push(part);
    for (const p of part.particles) this.particles.push(p);
    for (const c of part.constraints) this.constraints.push(c);
    return part;
  }

  removePart(part) {
    part.dead = true;
    this.parts = this.parts.filter((p) => p !== part);
    this.particles = this.particles.filter((p) => p.group !== part.id);
    this.constraints = this.constraints.filter((c) => c.a.group !== part.id && c.b.group !== part.id);
    this.motors = this.motors.filter((m) => m.part !== part);
    this.bombs = this.bombs.filter((b) => b.part !== part);
  }

  /** Radial blast: shove particles away, spark + shake events. */
  explode(x, y, power, radius) {
    this.trauma = Math.min(1, this.trauma + 0.7);
    this.events.push({ type: 'explosion', x, y, power });
    for (const p of this.particles) {
      if (p.invMass === 0) continue;
      const dx = p.x - x;
      const dy = p.y - y;
      const d = Math.hypot(dx, dy) || 1;
      if (d > radius) continue;
      const fall = 1 - d / radius;
      const kick = power * fall;
      p.px -= (dx / d) * kick * 0.016;
      p.py -= (dy / d) * kick * 0.016 - kick * 0.006;
    }
  }

  step(dt) {
    const h = (dt * this.timeScale) / SUBSTEPS;
    for (let s = 0; s < SUBSTEPS; s++) {
      this.integrate(h);
      for (let i = 0; i < ITERATIONS; i++) this.solveConstraints();
      this.collide();
    }
    // Motors spin their wheels; bombs tick down.
    for (const m of this.motors) this.spinMotor(m, dt * this.timeScale);
    for (const b of [...this.bombs]) {
      b.timer -= dt * this.timeScale;
      if (b.timer <= 0) {
        const c = b.part.particles[0];
        this.explode(c.x, c.y, 620, 190);
        this.removePart(b.part);
      }
    }
    this.trauma = Math.max(0, this.trauma - dt * 1.6);
  }

  integrate(h) {
    for (const p of this.particles) {
      if (p.invMass === 0) continue;
      if (p.cool > 0) p.cool--;
      const vx = (p.x - p.px) * 0.995;
      const vy = (p.y - p.py) * 0.995;
      p.vx = vx / h;
      p.vy = vy / h;
      p.px = p.x;
      p.py = p.y;
      p.x += vx + this.wind * h * h * p.invMass * 60;
      p.y += vy + this.gravity * h * h;
    }
  }

  solveConstraints() {
    for (const c of this.constraints) {
      const dx = c.b.x - c.a.x;
      const dy = c.b.y - c.a.y;
      const dist = Math.hypot(dx, dy) || 0.0001;
      let diff = (dist - c.rest) / dist;
      if (c.type === 'rope') {
        if (dist <= c.rest) continue; // slack rope only pulls
      } else if (c.type === 'spring') {
        diff *= 0.35; // springy give
      }
      const w1 = c.a.invMass;
      const w2 = c.b.invMass;
      const sum = w1 + w2;
      if (sum === 0) continue;
      const k = c.stiffness * diff;
      const ox = dx * k;
      const oy = dy * k;
      c.a.x += ox * (w1 / sum);
      c.a.y += oy * (w1 / sum);
      c.b.x -= ox * (w2 / sum);
      c.b.y -= oy * (w2 / sum);
    }
  }

  collide() {
    const ps = this.particles;
    // Particle vs particle (circles).
    for (let i = 0; i < ps.length; i++) {
      const a = ps[i];
      for (let j = i + 1; j < ps.length; j++) {
        const b = ps[j];
        if (a.group !== -1 && a.group === b.group) continue; // same part: constraints rule
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const min = a.radius + b.radius;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min || d2 === 0) continue;
        const d = Math.sqrt(d2);
        const push = (min - d) / d;
        const w1 = a.invMass;
        const w2 = b.invMass;
        const sum = w1 + w2;
        if (sum === 0) continue;
        const ox = dx * push * 0.5;
        const oy = dy * push * 0.5;
        a.x -= ox * (w1 / sum) * 2;
        a.y -= oy * (w1 / sum) * 2;
        b.x += ox * (w2 / sum) * 2;
        b.y += oy * (w2 / sum) * 2;
        const impact = Math.abs(a.vy - b.vy) + Math.abs(a.vx - b.vx);
        if (impact > 620 && a.cool <= 0 && b.cool <= 0) {
          a.cool = 25; b.cool = 25;
          this.events.push({ type: 'thud', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, power: Math.min(1, impact / 900) });
        }
        // Friction against pinned things (deck pegs, anchors): a spinning
        // wheel grips them instead of sliding, so the motor can drive.
        if (a.invMass === 0 && b.invMass > 0) {
          b.px = b.x - (b.x - b.px) * 0.6;
          b.py = b.y - (b.y - b.py) * 0.6;
        } else if (b.invMass === 0 && a.invMass > 0) {
          a.px = a.x - (a.x - a.px) * 0.6;
          a.py = a.y - (a.y - a.py) * 0.6;
        }
      }
    }
    // Ground (with an optional gap), walls, ceiling.
    for (const p of ps) {
      if (p.invMass === 0) continue;
      const inGap = this.gap && p.x > this.gap.x0 && p.x < this.gap.x1;
      const floor = inGap ? FIELD.height + 400 : FIELD.groundY;
      if (p.y + p.radius > floor) {
        const impact = p.vy;
        p.y = floor - p.radius;
        p.py = p.y + (p.y - p.py) * -0.25; // small bounce
        // Ground friction: a rolling wheel grips, a sliding ball slows.
        const hvx = p.x - p.px;
        p.px = p.x - hvx * 0.55;
        if (impact > 650 && floor < FIELD.height && p.cool <= 0) {
          p.cool = 25;
          this.events.push({ type: 'dust', x: p.x, y: floor, power: Math.min(1, impact / 1000) });
          if (impact > 900) this.trauma = Math.min(1, this.trauma + impact / 5000);
        }
      }
      if (p.x - p.radius < 0) { p.x = p.radius; }
      if (p.x + p.radius > FIELD.width) { p.x = FIELD.width - p.radius; }
      if (p.y - p.radius < 0) { p.y = p.radius; }
    }
  }

  spinMotor(m, dt) {
    // Impart tangential velocity to each rim particle around the hub: the
    // constraints carry that spin to the hub, and the ground turns it into
    // rolling. (Moving x without px would fight the constraint solver.)
    const c = m.part.particles[0];
    const speed = m.speed * m.dir;
    const kick = speed * dt * 0.55; // px of tangential velocity per step
    for (let i = 1; i < m.part.particles.length; i++) {
      const p = m.part.particles[i];
      const dx = p.x - c.x;
      const dy = p.y - c.y;
      const d = Math.hypot(dx, dy) || 1;
      // Clockwise tangential direction (-dy, dx) / d: top of the wheel moves
      // forward, so the wheel rolls to the right.
      p.px -= (-dy / d) * kick;
      p.py -= (dx / d) * kick;
    }
  }

  clear() {
    this.particles = [];
    this.constraints = [];
    this.parts = [];
    this.motors = [];
    this.bombs = [];
    this.trauma = 0;
    this.events = [];
    this.gap = null;
  }
}
