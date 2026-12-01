// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a
// simple autopilot (chase the nearest ember, keep clear of the nearest drone,
// fire at the nearest drone), so the frame is what a short game really looks
// like and the same seed always gives the same frame.
import { FIELD, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { dist2 } from './rng.js';

const START_SECONDS = 4;
const PLAY_SECONDS = 32;
const END_LIMIT_SECONDS = 600;

/**
 * How far ahead, in seconds, the autopilot looks before it decides to dodge:
 * the play scene's pilot looks well ahead and keeps all its hulls; the end
 * scene's looks only a moment ahead, so it is caught out once the drones
 * speed up, as a hurried player is.
 */
const HORIZON_PLAY = 0.8;
const HORIZON_END = 0.25;

function nearest(list, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const item of list) {
    const d = dist2(x, y, item.x, item.y);
    if (d < bestD) {
      bestD = d;
      best = item;
    }
  }
  return best;
}

/** Steer toward the nearest ember, away from a drone that is too close. */
function autopilot(world, horizon) {
  const p = world.player;
  const enemy = nearest(world.enemies, p.x, p.y);
  let tx = p.x;
  let ty = p.y;
  const ember = nearest(world.embers, p.x, p.y);
  if (ember) {
    tx = ember.x;
    ty = ember.y;
  }
  if (enemy) {
    const d = Math.sqrt(dist2(p.x, p.y, enemy.x, enemy.y));
    const danger = 90 + horizon * 120;
    if (d < danger) {
      // run perpendicular to the threat, toward open space
      const away = Math.atan2(p.y - enemy.y, p.x - enemy.x);
      const side = Math.PI / 2;
      tx = p.x + Math.cos(away + side) * 200;
      ty = p.y + Math.sin(away + side) * 200;
    }
  }
  if (!ember && !enemy) {
    // nothing to chase: drift back to the middle so the frame stays composed
    tx = FIELD.width / 2;
    ty = FIELD.height / 2;
  }
  // keep the pilot inside the frame: a screenshot with the ship half-clipped
  // on an edge reads as a bug, not as action
  tx = Math.max(100, Math.min(FIELD.width - 100, tx));
  ty = Math.max(110, Math.min(FIELD.height - 100, ty));
  const dx = tx - p.x;
  const dy = ty - p.y;
  const len = Math.hypot(dx, dy) || 1;
  const dead = 12;
  const move = {
    x: Math.abs(dx) > dead ? dx / len : 0,
    y: Math.abs(dy) > dead ? dy / len : 0,
  };
  const target = enemy ?? ember;
  // lead the target: aim where it will be when the bullet arrives
  let aimX = p.x;
  let aimY = p.y - 100;
  if (target) {
    const d = Math.sqrt(dist2(p.x, p.y, target.x, target.y)) || 1;
    const flight = d / 620;
    const tvx = target.vx ?? 0;
    const tvy = target.vy ?? 0;
    aimX = target.x + tvx * flight;
    aimY = target.y + tvy * flight;
  }
  const dash = !!enemy && Math.sqrt(dist2(p.x, p.y, enemy.x, enemy.y)) < 70;
  return { move, aimX, aimY, dash };
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start)
 * and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) {
      world.step(STEP, { x: 0, y: 0 }, false, false, world.player.x, world.player.y - 100);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  world.startGame();
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  const horizon = name === 'end' ? HORIZON_END : HORIZON_PLAY;
  for (let i = 0; i < limit / STEP; i += 1) {
    // the end scene's pilot tires after 50 s: it stops firing and stands still,
    // so the drones catch it the way they catch a hurried player
    const tired = name === 'end' && i * STEP > 50;
    const pilot = tired
      ? { move: { x: 0, y: 0 }, aimX: world.player.x, aimY: world.player.y - 100, dash: false }
      : autopilot(world, horizon);
    const events = world.step(STEP, pilot.move, !tired, pilot.dash, pilot.aimX, pilot.aimY);
    if (events & EVENT_OVER) break;
  }
  const over = world.state.lives === 0;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}

export { FIELD };
