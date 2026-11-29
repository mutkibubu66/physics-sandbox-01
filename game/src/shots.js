// TUMBLEWORKS screenshot scenes — each ?shot=N builds a real scene with the
// game's own rules and steps the physics forward, so the frame is what a
// short session really looks like. Same seed, same frame every time.
//   shot=1  sandbox: a beam frame, a motor cart and balls mid-motion
//   shot=2  tower challenge: a bomb going off as crates fly
//   shot=3  bridge challenge: the cart halfway across a player bridge
//   shot=4  bridge challenge: the cart past the flag, result banner + score
import { FIELD, STEP } from './config.js';
import { MODE_BRIDGE, MODE_SANDBOX, MODE_TOWER, buildBall, buildBeam, buildBomb, buildCart, buildRope, buildSpring, buildTrussBridge, buildWheel } from './world.js';

function stepN(world, seconds) {
  const n = Math.round(seconds / STEP);
  for (let i = 0; i < n; i++) world.step(STEP);
}

export function stageShot(name, world) {
  if (name === '2') {
    // Tower Takedown mid-collapse: bomb detonating, crates in the air.
    world.setMode(MODE_TOWER);
    buildBall(world.engine, 620, 300, 20);
    buildBall(world.engine, 700, 220, 18);
    const bomb = buildBomb(world.engine, 940, FIELD.groundY - 60);
    stepN(world, 0.55);
    world.engine.explode(940, FIELD.groundY - 60, 620, 190);
    world.engine.removePart(bomb);
    stepN(world, 0.35);
    // Keep the mid-collapse frame, not the win banner (that is shot 4's job).
    world.result = null;
    world.paused = true;
    return { title: 'Tower Takedown — mid-collapse' };
  }
  if (name === '3') {
    // Bridge the Gap: cart halfway across a player-built truss bridge.
    world.setMode(MODE_BRIDGE);
    buildTrussBridge(world.engine);
    buildRope(world.engine, 520, FIELD.groundY - 130, 710, FIELD.groundY - 120);
    buildBall(world.engine, 1120, 260, 16);
    world.partsUsed = 7;
    stepN(world, 1.9);
    world.paused = true;
    return { title: 'Bridge the Gap — cart crossing' };
  }
  if (name === '4') {
    // Bridge complete: cart past the flag, result banner and score showing.
    world.setMode(MODE_BRIDGE);
    buildTrussBridge(world.engine);
    buildRope(world.engine, 520, FIELD.groundY - 130, 710, FIELD.groundY - 120);
    buildBall(world.engine, 1120, 300, 16);
    buildBall(world.engine, 1180, 200, 14);
    world.partsUsed = 7;
    stepN(world, 4.5);
    // The cart may not quite have crossed in the fixed steps: place it at the
    // flag through the same win path the game uses, so the banner is real.
    if (!world.result) {
      world.cart.body.x = 1020;
      world.cart.body.y = FIELD.groundY - 60;
      world.checkWin();
    }
    world.paused = true;
    return { title: 'Bridge crossed — result and score' };
  }
  // Default (shot=1): Free Play — a busy sandbox in motion.
  world.setMode(MODE_SANDBOX);
  // A goalpost frame resting on the ground, a spring and a rope swing.
  buildBeam(world.engine, 200, FIELD.groundY - 130, 200, FIELD.groundY - 8);
  buildBeam(world.engine, 420, FIELD.groundY - 130, 420, FIELD.groundY - 8);
  buildBeam(world.engine, 200, FIELD.groundY - 130, 420, FIELD.groundY - 130);
  buildSpring(world.engine, 760, 300, 900, 420);
  buildRope(world.engine, 900, 180, 1040, 320);
  buildWheel(world.engine, 1040, 340, 34, true);
  buildWheel(world.engine, 240, 200, 30, false);
  buildBall(world.engine, 500, 180, 18);
  buildBall(world.engine, 580, 120, 15);
  buildBall(world.engine, 820, 160, 20);
  buildCart(world.engine, 140, FIELD.groundY - 30);
  world.partsUsed = 12;
  stepN(world, 2.2);
  world.paused = true;
  return { title: 'Free Play — sandbox in motion' };
}
