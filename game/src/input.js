// TUMBLEWORKS input — mouse and keyboard. Drag tools (beam, rope, spring)
// draw from press to release; click tools place on release; Grab drags a
// particle; Eraser deletes a part. Number keys pick tools, Space pauses,
// R resets, Q/E rotate the beam snap angle, M mutes.
import { FIELD, TOOLS } from './config.js';

export function createInput(canvas, world, sounds, onToolChange) {
  let tool = 'beam';
  let dragging = false;
  let startX = 0;
  let startY = 0;
  let curX = 0;
  let curY = 0;
  let grabbed = null;
  let beamAngle = 0; // degrees, snapped with Q / E
  let angleSnap = false;

  const ghost = () => {
    if (!dragging) return null;
    return { tool, x0: startX, y0: startY, x1: curX, y1: curY };
  };

  function toField(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = FIELD.width / rect.width;
    const scaleY = FIELD.height / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  function setTool(next) {
    tool = next;
    if (onToolChange) onToolChange(tool);
    sounds.click();
  }

  function snapPoint(x, y) {
    if (!angleSnap) return { x, y };
    const dx = x - startX;
    const dy = y - startY;
    const len = Math.hypot(dx, dy);
    const a = (beamAngle * Math.PI) / 180;
    return { x: startX + Math.cos(a) * len, y: startY + Math.sin(a) * len };
  }

  canvas.addEventListener('pointerdown', (event) => {
    sounds.unlock();
    const p = toField(event);
    dragging = true;
    startX = p.x;
    startY = p.y;
    curX = p.x;
    curY = p.y;
    if (tool === 'grab') {
      grabbed = world.nearestParticle(p.x, p.y, 70);
    }
    canvas.setPointerCapture(event.pointerId);
  });

  canvas.addEventListener('pointermove', (event) => {
    const p = toField(event);
    if (tool === 'grab' && grabbed) {
      grabbed.x = p.x;
      grabbed.y = p.y;
      grabbed.px = p.x;
      grabbed.py = p.y;
      return;
    }
    if (dragging) {
      const s = snapPoint(p.x, p.y);
      curX = s.x;
      curY = s.y;
    } else {
      curX = p.x;
      curY = p.y;
    }
  });

  canvas.addEventListener('pointerup', (event) => {
    const p = toField(event);
    if (tool === 'grab') {
      grabbed = null;
      dragging = false;
      return;
    }
    if (tool === 'eraser') {
      if (world.eraseAt(p.x, p.y)) sounds.erase();
      dragging = false;
      return;
    }
    const s = snapPoint(p.x, p.y);
    const placed = world.place(tool, startX, startY, s.x, s.y);
    if (placed) sounds.place();
    dragging = false;
  });

  canvas.addEventListener('pointerleave', () => {
    grabbed = null;
    dragging = false;
  });

  window.addEventListener('keydown', (event) => {
    if (event.target && (event.target.tagName === 'INPUT' || event.target.tagName === 'SELECT')) return;
    const found = TOOLS.find((t) => t.key === event.key);
    if (found) { setTool(found.id); return; }
    if (event.code === 'Space') { event.preventDefault(); world.paused = !world.paused; sounds.click(); }
    else if (event.code === 'KeyR') { world.reset(); sounds.click(); }
    else if (event.code === 'KeyM') { sounds.muted = !sounds.muted; }
    else if (event.code === 'KeyQ') { beamAngle = (beamAngle - 15 + 360) % 360; angleSnap = true; }
    else if (event.code === 'KeyE') { beamAngle = (beamAngle + 15) % 360; angleSnap = true; }
    else if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') { angleSnap = !angleSnap; }
  });

  return {
    get tool() { return tool; },
    setTool,
    ghost,
    get beamAngle() { return beamAngle; },
    get angleSnap() { return angleSnap; },
  };
}
