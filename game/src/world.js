// Emberfall world: the player forge-sprite, scrap drones, ember shards, waves.
// One fixed-step update; every number comes from config.js. Events are returned
// as a bitmask so the renderer and the sound bank can react without the world
// knowing about either.
import { BULLET, COMBO, EMBER, ENEMY, FIELD, PLAYER, STEP, WAVES } from './config.js';
import { angleTo, clamp, dist2, makeRng, pick, range } from './rng.js';

export const EVENT_NONE = 0;
export const EVENT_SHOOT = 1 << 0;
export const EVENT_PICKUP = 1 << 1;
export const EVENT_KILL = 1 << 2;
export const EVENT_HURT = 1 << 3;
export const EVENT_OVER = 1 << 4;
export const EVENT_WAVE = 1 << 5;
export const EVENT_DASH = 1 << 6;
export const EVENT_CLEAR = 1 << 7;

const SPAWN_MARGIN = 40;
const WAVE_TYPES = ['drifter', 'drifter', 'drifter', 'spinner', 'spinner', 'splitter'];

export class World {
  constructor(seed) {
    this.rng = makeRng(seed >>> 0);
    this.reset();
  }

  reset() {
    this.state = {
      screen: 'title',
      score: 0,
      best: 0,
      lives: PLAYER.maxLives,
      wave: 1,
      combo: 0,
      comboTimer: 0,
      kills: 0,
      time: 0,
      shake: 0,
      banner: '',
      bannerTimer: 0,
      spawnQueue: [],
      spawnTimer: 0,
      betweenTimer: 0,
      flash: 0,
    };
    this.player = {
      x: FIELD.width / 2,
      y: FIELD.height / 2,
      vx: 0,
      vy: 0,
      aim: -Math.PI / 2,
      fireTimer: 0,
      dashTimer: 0,
      dashCooldown: 0,
      dashX: 0,
      dashY: 1,
      invulnerable: 0,
      trail: 0,
    };
    this.bullets = [];
    this.enemies = [];
    this.embers = [];
    this.particles = [];
    this.popups = [];
    this.stars = [];
    for (let i = 0; i < 90; i += 1) {
      this.stars.push({
        x: this.rng() * FIELD.width,
        y: this.rng() * FIELD.height,
        r: range(this.rng, 0.6, 2.2),
        tw: range(this.rng, 0, Math.PI * 2),
      });
    }
  }

  startGame() {
    this.reset();
    this.state.screen = 'play';
    this.state.banner = 'WAVE 1 — SCRAP DRONES INCOMING';
    this.state.bannerTimer = 2.0;
    this.queueWave(1);
  }

  queueWave(n) {
    const count = WAVES.baseCount + WAVES.perWave * n;
    const queue = [];
    for (let i = 0; i < count; i += 1) queue.push(pick(this.rng, WAVE_TYPES));
    if (n >= 3) queue.push('splitter');
    this.state.spawnQueue = queue;
    this.state.spawnTimer = 0.4;
  }

  spawnEnemy(kind) {
    const cfg = ENEMY[kind];
    const edge = Math.floor(this.rng() * 4);
    let x;
    let y;
    if (edge === 0) { x = range(this.rng, 0, FIELD.width); y = -SPAWN_MARGIN; }
    else if (edge === 1) { x = FIELD.width + SPAWN_MARGIN; y = range(this.rng, 0, FIELD.height); }
    else if (edge === 2) { x = range(this.rng, 0, FIELD.width); y = FIELD.height + SPAWN_MARGIN; }
    else { x = -SPAWN_MARGIN; y = range(this.rng, 0, FIELD.height); }
    this.enemies.push({
      kind, x, y,
      vx: 0, vy: 0,
      hp: cfg.hp,
      radius: cfg.radius,
      speed: cfg.speed * range(this.rng, 0.9, 1.15) * (1 + (this.state.wave - 1) * 0.06),
      spin: range(this.rng, 0, Math.PI * 2),
      orbitDir: this.rng() < 0.5 ? -1 : 1,
      hitFlash: 0,
    });
  }

  dropEmbers(x, y, count) {
    for (let i = 0; i < count; i += 1) {
      const a = this.rng() * Math.PI * 2;
      this.embers.push({
        x, y,
        vx: Math.cos(a) * range(this.rng, 40, 120),
        vy: Math.sin(a) * range(this.rng, 40, 120),
        life: EMBER.life,
        pulse: range(this.rng, 0, Math.PI * 2),
      });
    }
  }

  burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const a = this.rng() * Math.PI * 2;
      const s = range(this.rng, speed * 0.3, speed);
      this.particles.push({
        x, y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: range(this.rng, 0.3, 0.8),
        maxLife: 0.8,
        color,
        size: range(this.rng, 2, 5),
      });
    }
  }

  popup(x, y, text, color) {
    this.popups.push({ x, y, text, color, life: 0.9 });
  }

  hurtPlayer() {
    const s = this.state;
    if (this.player.invulnerable > 0 || s.screen !== 'play') return EVENT_NONE;
    s.lives -= 1;
    s.combo = 0;
    s.comboTimer = 0;
    s.shake = 14;
    s.flash = 0.35;
    this.player.invulnerable = PLAYER.invulnerableTime;
    this.burst(this.player.x, this.player.y, '#ff5d73', 26, 260);
    if (s.lives <= 0) {
      s.screen = 'over';
      s.best = Math.max(s.best, s.score);
      this.burst(this.player.x, this.player.y, '#ffb703', 60, 340);
      return EVENT_HURT | EVENT_OVER;
    }
    return EVENT_HURT;
  }

  killEnemy(index) {
    const e = this.enemies[index];
    const cfg = ENEMY[e.kind];
    const s = this.state;
    s.kills += 1;
    const gained = cfg.score * Math.max(1, s.combo);
    s.score += gained;
    this.popup(e.x, e.y - 18, `+${gained}`, '#ffd166');
    this.dropEmbers(e.x, e.y, cfg.embers);
    this.burst(e.x, e.y, cfg.color, e.kind === 'splitter' ? 30 : 16, 240);
    if (e.kind === 'splitter') {
      for (let i = 0; i < 2; i += 1) {
        this.enemies.push({
          kind: 'mini', x: e.x + (i === 0 ? -14 : 14), y: e.y,
          vx: 0, vy: 0,
          hp: ENEMY.mini.hp, radius: ENEMY.mini.radius,
          speed: ENEMY.mini.speed,
          spin: range(this.rng, 0, Math.PI * 2),
          orbitDir: i === 0 ? -1 : 1,
          hitFlash: 0,
        });
      }
    }
    this.enemies.splice(index, 1);
    return EVENT_KILL;
  }

  step(dt, move, firing, dash, aimX, aimY) {
    const s = this.state;
    const p = this.player;
    let events = EVENT_NONE;
    s.time += dt;
    if (s.shake > 0) s.shake = Math.max(0, s.shake - dt * 30);
    if (s.flash > 0) s.flash = Math.max(0, s.flash - dt);
    if (s.bannerTimer > 0) s.bannerTimer -= dt;
    if (s.comboTimer > 0) {
      s.comboTimer -= dt;
      if (s.comboTimer <= 0) s.combo = 0;
    }
    for (const star of this.stars) star.tw += dt * 1.5;

    if (s.screen !== 'play') {
      this.updateFx(dt);
      return events;
    }

    // --- player movement + dash ---
    p.aim = angleTo(p.x, p.y, aimX, aimY);
    if (p.dashCooldown > 0) p.dashCooldown -= dt;
    if (dash && p.dashCooldown <= 0 && p.dashTimer <= 0 && (move.x !== 0 || move.y !== 0)) {
      p.dashTimer = PLAYER.dashTime;
      p.dashCooldown = PLAYER.dashCooldown;
      p.dashX = move.x;
      p.dashY = move.y;
      events |= EVENT_DASH;
      this.burst(p.x, p.y, '#7bdff2', 10, 140);
    }
    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      p.vx = p.dashX * PLAYER.dashSpeed;
      p.vy = p.dashY * PLAYER.dashSpeed;
    } else {
      p.vx += move.x * PLAYER.accel * dt;
      p.vy += move.y * PLAYER.accel * dt;
      const damp = Math.exp(-6 * dt);
      p.vx *= damp;
      p.vy *= damp;
      const sp = Math.hypot(p.vx, p.vy);
      if (sp > PLAYER.speed) {
        p.vx = (p.vx / sp) * PLAYER.speed;
        p.vy = (p.vy / sp) * PLAYER.speed;
      }
    }
    p.x = clamp(p.x + p.vx * dt, PLAYER.radius, FIELD.width - PLAYER.radius);
    p.y = clamp(p.y + p.vy * dt, PLAYER.radius, FIELD.height - PLAYER.radius);
    if (p.invulnerable > 0) p.invulnerable -= dt;
    p.trail -= dt;
    if (Math.hypot(p.vx, p.vy) > 120 && p.trail <= 0) {
      p.trail = 0.03;
      this.particles.push({
        x: p.x - Math.cos(p.aim) * 12, y: p.y - Math.sin(p.aim) * 12,
        vx: -p.vx * 0.2 + range(this.rng, -20, 20),
        vy: -p.vy * 0.2 + range(this.rng, -20, 20),
        life: 0.35, maxLife: 0.35, color: '#ff9f1c', size: range(this.rng, 2, 4),
      });
    }

    // --- firing ---
    p.fireTimer -= dt;
    if (firing && p.fireTimer <= 0) {
      p.fireTimer = PLAYER.fireInterval;
      this.bullets.push({
        x: p.x + Math.cos(p.aim) * 18,
        y: p.y + Math.sin(p.aim) * 18,
        vx: Math.cos(p.aim) * PLAYER.bulletSpeed,
        vy: Math.sin(p.aim) * PLAYER.bulletSpeed,
        life: BULLET.life,
      });
      events |= EVENT_SHOOT;
    }

    // --- spawning + wave flow: later waves arrive in bursts, and the drones
    // get a little faster every wave, so the field stays busy ---
    if (s.spawnQueue.length > 0) {
      s.spawnTimer -= dt;
      if (s.spawnTimer <= 0) {
        s.spawnTimer = WAVES.spawnInterval;
        const burst = 1 + Math.floor(s.wave / 3);
        for (let n = 0; n < burst && s.spawnQueue.length > 0; n += 1) {
          this.spawnEnemy(s.spawnQueue.shift());
        }
      }
    } else if (this.enemies.length === 0 && s.screen === 'play') {
      if (s.betweenTimer <= 0) s.betweenTimer = WAVES.betweenWaves;
      s.betweenTimer -= dt;
      if (s.betweenTimer <= 0) {
        s.wave += 1;
        s.score += WAVES.clearBonus;
        this.popup(p.x, p.y - 40, `WAVE BONUS +${WAVES.clearBonus}`, '#7bdff2');
        s.banner = `WAVE ${s.wave}`;
        s.bannerTimer = 1.8;
        events |= EVENT_WAVE;
        this.queueWave(s.wave);
      }
    }

    // --- bullets ---
    for (let i = this.bullets.length - 1; i >= 0; i -= 1) {
      const b = this.bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0 || b.x < -20 || b.x > FIELD.width + 20 || b.y < -20 || b.y > FIELD.height + 20) {
        this.bullets.splice(i, 1);
        continue;
      }
      for (let j = this.enemies.length - 1; j >= 0; j -= 1) {
        const e = this.enemies[j];
        const rr = e.radius + BULLET.radius;
        if (dist2(b.x, b.y, e.x, e.y) < rr * rr) {
          this.bullets.splice(i, 1);
          e.hp -= BULLET.damage;
          e.hitFlash = 0.12;
          this.burst(b.x, b.y, '#ffd166', 4, 120);
          if (e.hp <= 0) events |= this.killEnemy(j);
          break;
        }
      }
    }

    // --- enemies ---
    for (let i = this.enemies.length - 1; i >= 0; i -= 1) {
      const e = this.enemies[i];
      const cfg = ENEMY[e.kind];
      const d = Math.hypot(p.x - e.x, p.y - e.y) || 1;
      const ux = (p.x - e.x) / d;
      const uy = (p.y - e.y) / d;
      if (e.kind === 'spinner') {
        const tang = Math.atan2(uy, ux) + (Math.PI / 2) * e.orbitDir;
        e.vx = Math.cos(tang) * e.speed * 0.8 + ux * e.speed * 0.35;
        e.vy = Math.sin(tang) * e.speed * 0.8 + uy * e.speed * 0.35;
      } else {
        e.vx = ux * e.speed;
        e.vy = uy * e.speed;
      }
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.spin += dt * (e.kind === 'spinner' ? 3 : 1);
      if (e.hitFlash > 0) e.hitFlash -= dt;
      const rr = e.radius + PLAYER.radius - 4;
      if (dist2(e.x, e.y, p.x, p.y) < rr * rr) {
        events |= this.hurtPlayer();
        // knock the enemy back so one touch is one hit
        e.x -= ux * 30;
        e.y -= uy * 30;
        if (s.screen !== 'play') break;
      }
    }

    // --- embers: magnet + collect ---
    for (let i = this.embers.length - 1; i >= 0; i -= 1) {
      const em = this.embers[i];
      em.life -= dt;
      em.pulse += dt * 6;
      const d2 = dist2(em.x, em.y, p.x, p.y);
      if (d2 < EMBER.magnet * EMBER.magnet) {
        const d = Math.sqrt(d2) || 1;
        const pull = 520 * (1 - d / EMBER.magnet) + 160;
        em.vx += ((p.x - em.x) / d) * pull * dt * 4;
        em.vy += ((p.y - em.y) / d) * pull * dt * 4;
      }
      em.vx *= Math.exp(-2.5 * dt);
      em.vy *= Math.exp(-2.5 * dt);
      em.x += em.vx * dt;
      em.y += em.vy * dt;
      if (em.life <= 0) {
        this.embers.splice(i, 1);
        continue;
      }
      if (d2 < EMBER.collect * EMBER.collect) {
        this.embers.splice(i, 1);
        s.combo = Math.min(COMBO.max, s.combo + 1);
        s.comboTimer = COMBO.window;
        const gained = EMBER.value * s.combo;
        s.score += gained;
        this.popup(em.x, em.y - 10, `+${gained}`, '#ff9f1c');
        this.burst(em.x, em.y, '#ffb703', 6, 120);
        events |= EVENT_PICKUP;
      }
    }

    this.updateFx(dt);
    return events;
  }

  updateFx(dt) {
    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const pt = this.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= Math.exp(-2 * dt);
      pt.vy *= Math.exp(-2 * dt);
      pt.life -= dt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.popups.length - 1; i >= 0; i -= 1) {
      const pp = this.popups[i];
      pp.y -= 42 * dt;
      pp.life -= dt;
      if (pp.life <= 0) this.popups.splice(i, 1);
    }
  }
}

export { STEP };
