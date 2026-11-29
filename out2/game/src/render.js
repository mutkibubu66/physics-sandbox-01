// TUMBLEWORKS renderer — draws the whole scene on one canvas: a textured
// day sky (gradient, sun, drifting clouds, rolling hills), the ground with
// grass, every part with wood/metal/rope texture, impact sparkles, screen
// shake, the challenge flag and the result banner. The DOM toolbar and HUD
// (index.html) carry the buttons and sliders; this file draws the world.
import { FIELD, PALETTE, FONT } from './config.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCloud(ctx, x, y, s) {
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.ellipse(x, y, 46 * s, 20 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(x - 30 * s, y + 6 * s, 28 * s, 15 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(x + 32 * s, y + 7 * s, 30 * s, 16 * s, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawHills(ctx, color, baseY, amp, phase, freq) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, FIELD.height);
  for (let x = 0; x <= FIELD.width; x += 16) {
    ctx.lineTo(x, baseY + Math.sin(x * freq + phase) * amp);
  }
  ctx.lineTo(FIELD.width, FIELD.height);
  ctx.closePath();
  ctx.fill();
}

function drawGround(ctx, world) {
  const g = world.engine.gap;
  ctx.fillStyle = PALETTE.ground;
  if (!g) {
    ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
  } else {
    ctx.fillRect(0, FIELD.groundY, g.x0, FIELD.height - FIELD.groundY);
    ctx.fillRect(g.x1, FIELD.groundY, FIELD.width - g.x1, FIELD.height - FIELD.groundY);
    // Rocky gap walls.
    ctx.fillStyle = PALETTE.groundDark;
    ctx.fillRect(g.x0 - 6, FIELD.groundY, 6, FIELD.height - FIELD.groundY);
    ctx.fillRect(g.x1, FIELD.groundY, 6, FIELD.height - FIELD.groundY);
  }
  // Grass strip with tufts.
  ctx.fillStyle = PALETTE.groundTop;
  if (!g) ctx.fillRect(0, FIELD.groundY, FIELD.width, 12);
  else {
    ctx.fillRect(0, FIELD.groundY, g.x0, 12);
    ctx.fillRect(g.x1, FIELD.groundY, FIELD.width - g.x1, 12);
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.lineWidth = 2;
  for (let x = 14; x < FIELD.width; x += 34) {
    if (g && x > g.x0 - 10 && x < g.x1 + 10) continue;
    ctx.beginPath();
    ctx.moveTo(x, FIELD.groundY + 12);
    ctx.lineTo(x + 4, FIELD.groundY + 2);
    ctx.lineTo(x + 9, FIELD.groundY + 12);
    ctx.stroke();
  }
  // Pebbles.
  ctx.fillStyle = 'rgba(0,0,0,0.15)';
  for (let i = 0; i < 40; i++) {
    const x = (i * 173) % FIELD.width;
    if (g && x > g.x0 && x < g.x1) continue;
    ctx.beginPath();
    ctx.ellipse(x, FIELD.groundY + 34 + (i % 5) * 12, 7, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFlag(ctx, x, y, label) {
  ctx.strokeStyle = '#5a6678';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - 92);
  ctx.stroke();
  ctx.fillStyle = PALETTE.flag;
  ctx.beginPath();
  ctx.moveTo(x, y - 92);
  ctx.lineTo(x + 52, y - 76);
  ctx.lineTo(x, y - 60);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 15px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(label, x + 24, y + 22);
}

function drawPart(ctx, part) {
  const ps = part.particles;
  if (part.kind === 'truss') {
    // Draw every constraint as a wooden member, with bolts at the joints.
    ctx.lineCap = 'round';
    for (const c of part.constraints) {
      ctx.strokeStyle = PALETTE.woodDark;
      ctx.lineWidth = 13;
      ctx.beginPath();
      ctx.moveTo(c.a.x, c.a.y);
      ctx.lineTo(c.b.x, c.b.y);
      ctx.stroke();
      ctx.strokeStyle = PALETTE.wood;
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(c.a.x, c.a.y);
      ctx.lineTo(c.b.x, c.b.y);
      ctx.stroke();
    }
    ctx.fillStyle = PALETTE.woodDark;
    for (const p of ps) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (part.kind === 'beam') {
    // Wooden plank: thick line with grain.
    ctx.lineCap = 'round';
    ctx.strokeStyle = PALETTE.woodDark;
    ctx.lineWidth = 17;
    ctx.beginPath();
    ctx.moveTo(ps[0].x, ps[0].y);
    for (let i = 1; i < ps.length; i++) ctx.lineTo(ps[i].x, ps[i].y);
    ctx.stroke();
    ctx.strokeStyle = PALETTE.wood;
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(ps[0].x, ps[0].y);
    for (let i = 1; i < ps.length; i++) ctx.lineTo(ps[i].x, ps[i].y);
    ctx.stroke();
    ctx.fillStyle = PALETTE.woodDark;
    for (const p of ps) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (part.kind === 'rope') {
    ctx.strokeStyle = PALETTE.rope;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ps[0].x, ps[0].y);
    for (let i = 1; i < ps.length; i++) ctx.lineTo(ps[i].x, ps[i].y);
    ctx.stroke();
    ctx.fillStyle = '#8a6f3a';
    ctx.beginPath(); ctx.arc(ps[0].x, ps[0].y, 5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(ps[ps.length - 1].x, ps[ps.length - 1].y, 5, 0, Math.PI * 2); ctx.fill();
  } else if (part.kind === 'spring') {
    const a = ps[0];
    const b = ps[1];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const coils = 7;
    ctx.strokeStyle = PALETTE.spring;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    for (let i = 1; i < coils; i++) {
      const t = i / coils;
      const off = (i % 2 === 0 ? 1 : -1) * 9;
      ctx.lineTo(a.x + dx * t + nx * off, a.y + dy * t + ny * off);
    }
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.fillStyle = PALETTE.spring;
    for (const p of ps) { ctx.beginPath(); ctx.arc(p.x, p.y, 6, 0, Math.PI * 2); ctx.fill(); }
  } else if (part.kind === 'wheel' || part.kind === 'motor') {
    const hub = ps[0];
    ctx.fillStyle = PALETTE.rubber;
    ctx.beginPath();
    ctx.arc(hub.x, hub.y, part.radius || 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#565e6e';
    ctx.beginPath();
    ctx.arc(hub.x, hub.y, (part.radius || 34) - 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 3;
    for (let i = 1; i < ps.length; i++) {
      ctx.beginPath();
      ctx.moveTo(hub.x, hub.y);
      ctx.lineTo(ps[i].x, ps[i].y);
      ctx.stroke();
    }
    ctx.fillStyle = part.kind === 'motor' ? '#ff7a1a' : PALETTE.metal;
    ctx.beginPath();
    ctx.arc(hub.x, hub.y, 9, 0, Math.PI * 2);
    ctx.fill();
    if (part.kind === 'motor') {
      ctx.fillStyle = '#fff';
      ctx.font = `bold 11px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('M', hub.x, hub.y + 0.5);
    }
  } else if (part.kind === 'bomb') {
    const p = ps[0];
    ctx.fillStyle = PALETTE.bomb;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x + 6, p.y - 11);
    ctx.quadraticCurveTo(p.x + 14, p.y - 20, p.x + 20, p.y - 14);
    ctx.stroke();
    ctx.fillStyle = '#ffdf3d';
    ctx.beginPath();
    ctx.arc(p.x + 20, p.y - 14, 3.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (part.kind === 'anchor') {
    const p = ps[0];
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8a6f00';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#8a6f00';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (part.kind === 'cart') {
    const p = ps[0];
    ctx.fillStyle = PALETTE.cart;
    roundRect(ctx, p.x - 16, p.y - 12, 32, 24, 6);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('★', p.x, p.y + 1);
  } else {
    // Ball or crate: a filled circle with a shine.
    const p = ps[0];
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fill();
    if (part.kind === 'crate') {
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(p.x - p.radius + 3, p.y - p.radius + 3, (p.radius - 3) * 2, (p.radius - 3) * 2);
      ctx.beginPath();
      ctx.moveTo(p.x - p.radius + 3, p.y - p.radius + 3);
      ctx.lineTo(p.x + p.radius - 3, p.y + p.radius - 3);
      ctx.moveTo(p.x + p.radius - 3, p.y - p.radius + 3);
      ctx.lineTo(p.x - p.radius + 3, p.y + p.radius - 3);
      ctx.stroke();
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.arc(p.x - p.radius * 0.35, p.y - p.radius * 0.4, p.radius * 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawGhost(ctx, ghost) {
  if (!ghost) return;
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.setLineDash([8, 6]);
  if (ghost.tool === 'beam' || ghost.tool === 'rope' || ghost.tool === 'spring') {
    ctx.strokeStyle = '#1d2733';
    ctx.lineWidth = ghost.tool === 'beam' ? 12 : 3;
    ctx.beginPath();
    ctx.moveTo(ghost.x0, ghost.y0);
    ctx.lineTo(ghost.x1, ghost.y1);
    ctx.stroke();
    const len = Math.hypot(ghost.x1 - ghost.x0, ghost.y1 - ghost.y0);
    ctx.setLineDash([]);
    ctx.fillStyle = '#1d2733';
    ctx.font = `bold 14px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(`${Math.round(len)} px`, ghost.x1 + 10, ghost.y1 - 8);
  } else {
    ctx.strokeStyle = '#1d2733';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(ghost.x1, ghost.y1, ghost.tool === 'ball' ? 18 : ghost.tool === 'bomb' ? 13 : 34, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawResultBanner(ctx, result, mode) {
  const w = 560;
  const h = 168;
  const x = (FIELD.width - w) / 2;
  const y = 120;
  ctx.save();
  ctx.fillStyle = 'rgba(20,28,38,0.82)';
  roundRect(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = result.win ? '#ffd94d' : '#e5534b';
  ctx.lineWidth = 4;
  roundRect(ctx, x, y, w, h, 18);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = result.win ? '#ffd94d' : '#ff9d97';
  ctx.font = `bold 34px ${FONT}`;
  ctx.fillText(result.win ? '★ ' + result.title : result.title, FIELD.width / 2, y + 52);
  ctx.fillStyle = '#fff';
  ctx.font = `16px ${FONT}`;
  ctx.fillText(result.detail, FIELD.width / 2, y + 92);
  if (result.score > 0) {
    ctx.fillStyle = '#ffd94d';
    ctx.font = `bold 26px ${FONT}`;
    ctx.fillText(`SCORE  ${result.score}`, FIELD.width / 2, y + 132);
  }
  ctx.fillStyle = '#c8d2de';
  ctx.font = `14px ${FONT}`;
  ctx.fillText('Press R to reset and try again', FIELD.width / 2, y + 156);
  ctx.restore();
}

export function drawWorld(ctx, world, ghost, ui) {
  const engine = world.engine;
  ctx.save();
  // Screen shake.
  const sh = engine.trauma * engine.trauma * 14;
  if (sh > 0.2) ctx.translate((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh);

  // Sky.
  const sky = ctx.createLinearGradient(0, 0, 0, FIELD.groundY);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(0.55, PALETTE.skyMid);
  sky.addColorStop(1, PALETTE.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(-20, -20, FIELD.width + 40, FIELD.groundY + 20);
  // Sun.
  ctx.fillStyle = PALETTE.sun;
  ctx.beginPath();
  ctx.arc(1080, 96, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,217,77,0.25)';
  ctx.beginPath();
  ctx.arc(1080, 96, 62, 0, Math.PI * 2);
  ctx.fill();
  for (const c of world.clouds) drawCloud(ctx, c.x, c.y, c.s);
  drawHills(ctx, PALETTE.hillFar, 560, 26, 1.2, 0.004);
  drawHills(ctx, PALETTE.hillNear, 592, 20, 4.0, 0.006);
  drawGround(ctx, world);

  // Challenge markers.
  if (world.mode === 'bridge') drawFlag(ctx, 1010, FIELD.groundY, 'FINISH');
  if (world.mode === 'tower') {
    ctx.fillStyle = 'rgba(29,39,51,0.75)';
    roundRect(ctx, 880, 96, 300, 44, 10);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = `bold 16px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Knock the tower off its platform!', 1030, 118);
  }

  for (const part of engine.parts) drawPart(ctx, part);

  // Sparkles.
  for (const s of world.sparkles) {
    ctx.globalAlpha = Math.max(0, s.life * 2);
    ctx.fillStyle = s.color;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  drawGhost(ctx, ghost);

  // Mode hint line at the bottom of the field.
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `15px ${FONT}`;
  ctx.fillStyle = 'rgba(29,39,51,0.85)';
  const hint = ui && ui.hint ? ui.hint : '';
  if (hint) ctx.fillText(hint, 16, FIELD.height - 12);

  if (world.result) drawResultBanner(ctx, world.result, world.mode);
  ctx.restore();
}
