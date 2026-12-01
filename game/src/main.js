// Emberfall entry point: the game loop, the screens, and the ?shot= scenes
// the screenshots are taken from. No network request, no assets: the page is
// its own canvas, its own sounds, its own art.
import { STEP } from './config.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { Renderer } from './render.js';
import { EVENT_DASH, EVENT_HURT, EVENT_KILL, EVENT_OVER, EVENT_PICKUP, EVENT_SHOOT, EVENT_WAVE, World } from './world.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const params = new URLSearchParams(window.location.search);
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isFinite(seedParam) ? seedParam : (Date.now() % 2147483647);
const shot = params.get('shot');

const world = new World(seed);
const input = new Input(canvas);
const sounds = new SoundBank();
const renderer = new Renderer(canvas);

let paused = false;
let shotScreen = null;

if (shot) {
  const staged = stageShot(shot, world);
  shotScreen = staged.screen;
  world.state.best = staged.best;
  world.state.screen = shotScreen;
  renderer.draw(world);
} else {
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (paused) {
      input.endFrame();
      return;
    }
    acc += dt;
    let events = 0;
    while (acc >= STEP) {
      acc -= STEP;
      const s = world.state;
      if (s.screen === 'title') {
        if (input.mouseDown || input.wasPressed('enter') || input.wasPressed(' ')) {
          sounds.ensure();
          world.startGame();
        }
        events |= world.step(STEP, { x: 0, y: 0 }, false, false, world.player.x, world.player.y - 100);
      } else if (s.screen === 'play') {
        const move = input.axis();
        const dash = input.wasPressed(' ');
        events |= world.step(STEP, move, input.mouseDown, dash, input.mouseX, input.mouseY);
      } else if (s.screen === 'over') {
        if (input.wasPressed('r') || input.wasPressed('enter')) {
          sounds.ensure();
          world.startGame();
        }
        events |= world.step(STEP, { x: 0, y: 0 }, false, false, world.player.x, world.player.y - 100);
      }
    }
    if (events & EVENT_SHOOT) sounds.shoot();
    if (events & EVENT_PICKUP) sounds.pickup(world.state.combo);
    if (events & EVENT_KILL) sounds.explode();
    if (events & EVENT_HURT) sounds.hurt();
    if (events & EVENT_DASH) sounds.dash();
    if (events & EVENT_WAVE) sounds.wave();
    if (events & EVENT_OVER) sounds.gameOver();
    if (input.wasPressed('m')) sounds.toggleMute();
    if (input.wasPressed('p') && world.state.screen === 'play') paused = true;
    renderer.draw(world);
    input.endFrame();
  }
  window.addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() === 'p' && paused && world.state.screen === 'play') {
      paused = false;
    }
  });
  canvas.addEventListener('mousedown', () => sounds.ensure());
  requestAnimationFrame(frame);
}
