// Emberfall renderer: one canvas, glow via shadowBlur kept small for speed,
// a neon foundry palette (molten orange on deep indigo) so the screenshots read
// at a glance: score top-centre, hearts top-left, wave top-right.
import { COMBO, EMBER, FIELD, PLAYER } from './config.js';
import { ENEMY } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

function hexA(hex, alpha) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

function poly(ctx, x, y, radius, sides, rot) {
  ctx.beginPath();
  for (let i = 0; i < sides; i += 1) {
    const a = rot + (i / sides) * Math.PI * 2;
    const px = x + Math.cos(a) * radius;
    const py = y + Math.sin(a) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function heart(ctx, x, y, s, fill) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s / 16, s / 16);
  ctx.beginPath();
  ctx.moveTo(0, 5);
  ctx.bezierCurveTo(-9, -3, -6, -11, 0, -6);
  ctx.bezierCurveTo(6, -11, 9, -3, 0, 5);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();
}

export class Renderer {
  constructor(canvas) {
    this.ctx = canvas.getContext('2d');
  }

  draw(world) {
    const ctx = this.ctx;
    const s = world.state;
    const p = world.player;
    ctx.save();
    if (s.shake > 0) {
      ctx.translate((Math.random() - 0.5) * s.shake, (Math.random() - 0.5) * s.shake);
    }
    this.drawBackground(ctx, world, s);
    if (s.screen === 'title') {
      this.drawTitle(ctx, world);
    } else {
      this.drawEmbers(ctx, world);
      this.drawEnemies(ctx, world);
      this.drawBullets(ctx, world);
      this.drawPlayer(ctx, world);
      this.drawParticles(ctx, world);
      this.drawPopups(ctx, world);
      this.drawHud(ctx, world);
      if (s.screen === 'over') this.drawGameOver(ctx, world);
      else if (s.bannerTimer > 0) this.drawBanner(ctx, s.banner, s.bannerTimer);
    }
    if (s.flash > 0) {
      ctx.fillStyle = `rgba(255,60,60,${(s.flash * 0.6).toFixed(3)})`;
      ctx.fillRect(-20, -20, FIELD.width + 40, FIELD.height + 40);
    }
    ctx.restore();
  }

  drawBackground(ctx, world, s) {
    const g = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    g.addColorStop(0, '#0d0a24');
    g.addColorStop(0.55, '#0a0918');
    g.addColorStop(1, '#140a1e');
    ctx.fillStyle = g;
    ctx.fillRect(-20, -20, FIELD.width + 40, FIELD.height + 40);

    this.drawStars(ctx, world);
    // faint foundry grid
    ctx.save();
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = 'rgba(120,90,255,0.07)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= FIELD.width; x += 80) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, FIELD.height);
    }
    for (let y = 0; y <= FIELD.height; y += 80) {
      ctx.moveTo(0, y);
      ctx.lineTo(FIELD.width, y);
    }
    ctx.stroke();
    ctx.restore();
    // molten glow at the bottom, like a furnace mouth
    const fg = ctx.createRadialGradient(
      FIELD.width / 2, FIELD.height + 60, 40,
      FIELD.width / 2, FIELD.height + 60, 420,
    );
    fg.addColorStop(0, 'rgba(255,110,40,0.20)');
    fg.addColorStop(1, 'rgba(255,110,40,0)');
    ctx.fillStyle = fg;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  }

  drawStars(ctx, world) {
    for (const star of world.stars) {
      const a = 0.25 + 0.45 * (0.5 + 0.5 * Math.sin(star.tw));
      ctx.globalAlpha = a;
      ctx.fillStyle = '#cfd8ff';
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  drawEmbers(ctx, world) {
    for (const em of world.embers) {
      const flicker = 0.75 + 0.25 * Math.sin(em.pulse);
      const r = EMBER.radius * (em.life < 2 ? 0.6 + 0.4 * (em.life / 2) : 1);
      ctx.save();
      ctx.shadowColor = '#ffb703';
      ctx.shadowBlur = 14;
      ctx.fillStyle = `rgba(255,183,3,${(0.95 * flicker).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(em.x, em.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#fff3d6';
      ctx.beginPath();
      ctx.arc(em.x, em.y, r * 0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  drawEnemies(ctx, world) {
    for (const e of world.enemies) {
      const cfg = ENEMY[e.kind];
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.shadowColor = cfg.color;
      ctx.shadowBlur = 12;
      ctx.fillStyle = e.hitFlash > 0 ? '#ffffff' : hexA(cfg.color, 0.9);
      ctx.strokeStyle = hexA(cfg.color, 1);
      ctx.lineWidth = 2;
      if (e.kind === 'drifter') {
        poly(ctx, 0, 0, e.radius, 6, e.spin * 0.4);
        ctx.fill();
        ctx.fillStyle = '#0a0918';
        poly(ctx, 0, 0, e.radius * 0.45, 6, -e.spin * 0.4);
        ctx.fill();
      } else if (e.kind === 'spinner') {
        ctx.rotate(e.spin);
        ctx.fillRect(-e.radius, -3, e.radius * 2, 6);
        ctx.fillRect(-3, -e.radius, 6, e.radius * 2);
        ctx.beginPath();
        ctx.arc(0, 0, e.radius * 0.4, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.kind === 'splitter') {
        poly(ctx, 0, 0, e.radius, 8, e.spin * 0.3);
        ctx.fill();
        ctx.strokeStyle = '#fff3d6';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, e.radius * 0.55, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#0a0918';
        ctx.beginPath();
        ctx.arc(0, 0, e.radius * 0.3, 0, Math.PI * 2);
        ctx.fill();
      } else {
        poly(ctx, 0, 0, e.radius, 5, e.spin);
        ctx.fill();
      }
      ctx.restore();
      // hp pips for tough enemies
      if (cfg.hp > 2) {
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.font = 'bold 11px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(String(Math.max(0, e.hp)), e.x, e.y - e.radius - 8);
      }
    }
  }

  drawBullets(ctx, world) {
    ctx.save();
    ctx.shadowColor = '#7bdff2';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#b8f3ff';
    for (const b of world.bullets) {
      ctx.beginPath();
      ctx.arc(b.x, b.y, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawPlayer(ctx, world) {
    const p = world.player;
    const s = world.state;
    if (s.screen === 'over') return;
    if (p.invulnerable > 0 && Math.floor(s.time * 12) % 2 === 0) return;
    ctx.save();
    ctx.translate(p.x, p.y);
    // dash cooldown ring
    if (p.dashCooldown > 0) {
      ctx.strokeStyle = 'rgba(123,223,242,0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 24, -Math.PI / 2, -Math.PI / 2 + (1 - p.dashCooldown / 1.4) * Math.PI * 2);
      ctx.stroke();
    }
    ctx.rotate(p.aim);
    ctx.shadowColor = '#ff9f1c';
    ctx.shadowBlur = 16;
    const grad = ctx.createLinearGradient(-14, 0, 16, 0);
    grad.addColorStop(0, '#ff6e28');
    grad.addColorStop(1, '#ffd166');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-10, -11);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-10, 11);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#0a0918';
    ctx.beginPath();
    ctx.arc(2, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawParticles(ctx, world) {
    for (const pt of world.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  drawPopups(ctx, world) {
    ctx.save();
    ctx.font = 'bold 15px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    for (const pp of world.popups) {
      ctx.globalAlpha = Math.min(1, pp.life / 0.4);
      ctx.fillStyle = pp.color;
      ctx.fillText(pp.text, pp.x, pp.y);
    }
    ctx.restore();
  }

  drawHud(ctx, world) {
    const s = world.state;
    ctx.save();
    // top bar backdrop
    ctx.fillStyle = 'rgba(5,4,16,0.55)';
    ctx.fillRect(0, 0, FIELD.width, 64);
    ctx.fillStyle = 'rgba(255,159,28,0.35)';
    ctx.fillRect(0, 64, FIELD.width, 2);
    // hearts, top-left
    for (let i = 0; i < PLAYER.maxLives; i += 1) {
      heart(ctx, 34 + i * 34, 32, 22, i < s.lives ? '#ff5d73' : 'rgba(255,255,255,0.18)');
    }
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = 'bold 11px "Segoe UI", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('HULL', 20, 56);
    // score, top-centre
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = 'bold 12px "Segoe UI", sans-serif';
    ctx.fillText('S C O R E', FIELD.width / 2, 20);
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 34px "Segoe UI", sans-serif';
    ctx.shadowColor = '#ff9f1c';
    ctx.shadowBlur = 12;
    ctx.fillText(String(s.score).padStart(6, '0'), FIELD.width / 2, 52);
    ctx.shadowBlur = 0;
    // combo meter under the score
    if (s.combo > 0) {
      const w = 120;
      const frac = s.comboTimer / COMBO.window;
      ctx.fillStyle = 'rgba(255,255,255,0.15)';
      ctx.fillRect(FIELD.width / 2 - w / 2, 58, w, 4);
      ctx.fillStyle = '#ff9f1c';
      ctx.fillRect(FIELD.width / 2 - w / 2, 58, w * frac, 4);
      ctx.fillStyle = '#ff9f1c';
      ctx.font = 'bold 12px "Segoe UI", sans-serif';
      ctx.fillText(`COMBO x${s.combo}`, FIELD.width / 2, 78);
    }
    // wave, top-right
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = 'bold 12px "Segoe UI", sans-serif';
    ctx.fillText('W A V E', FIELD.width - 20, 20);
    ctx.fillStyle = '#c77dff';
    ctx.font = 'bold 30px "Segoe UI", sans-serif';
    ctx.fillText(String(s.wave), FIELD.width - 20, 50);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = '11px "Segoe UI", sans-serif';
    ctx.fillText(`${s.kills} scrapped`, FIELD.width - 20, 68);
    ctx.restore();
  }

  drawBanner(ctx, text, timer) {
    const alpha = Math.min(1, timer / 0.5);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 40px "Segoe UI", sans-serif';
    ctx.shadowColor = '#ff6e28';
    ctx.shadowBlur = 22;
    ctx.fillText(text, FIELD.width / 2, FIELD.height / 2 - 40);
    ctx.restore();
  }

  drawTitle(ctx, world) {
    const s = world.state;
    // decorative embers drifting behind the title
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff9f1c';
    ctx.font = 'bold 20px "Segoe UI", sans-serif';
    ctx.fillText('T H E   N E O N   F O U N D R Y', FIELD.width / 2, 150);
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 92px "Segoe UI", sans-serif';
    ctx.shadowColor = '#ff6e28';
    ctx.shadowBlur = 30;
    ctx.fillText('EMBERFALL', FIELD.width / 2, 250);
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '18px "Segoe UI", sans-serif';
    ctx.fillText('Blast the scrap drones. Catch every ember. Chain the combo.', FIELD.width / 2, 300);
    ctx.fillText('Survive the waves — three hulls, no second chances.', FIELD.width / 2, 328);
    const blink = 0.6 + 0.4 * Math.sin(s.time * 4);
    ctx.globalAlpha = blink;
    ctx.fillStyle = '#7bdff2';
    ctx.font = 'bold 24px "Segoe UI", sans-serif';
    ctx.fillText('CLICK TO START', FIELD.width / 2, 400);
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '15px "Segoe UI", sans-serif';
    ctx.fillText('WASD / arrows — move      Mouse — aim & hold to fire      SPACE — dash', FIELD.width / 2, 460);
    ctx.fillText('M — mute      P — pause      R — restart after game over', FIELD.width / 2, 486);
    if (s.best > 0) {
      ctx.fillStyle = '#ffd166';
      ctx.font = 'bold 16px "Segoe UI", sans-serif';
      ctx.fillText(`BEST  ${s.best}`, FIELD.width / 2, 540);
    }
    ctx.restore();
  }

  drawGameOver(ctx, world) {
    const s = world.state;
    ctx.save();
    ctx.fillStyle = 'rgba(5,4,16,0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff5d73';
    ctx.font = 'bold 64px "Segoe UI", sans-serif';
    ctx.shadowColor = '#ff5d73';
    ctx.shadowBlur = 24;
    ctx.fillText('GAME OVER', FIELD.width / 2, 250);
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = 'bold 14px "Segoe UI", sans-serif';
    ctx.fillText('F I N A L   S C O R E', FIELD.width / 2, 300);
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 56px "Segoe UI", sans-serif';
    ctx.fillText(String(s.score), FIELD.width / 2, 360);
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.font = '18px "Segoe UI", sans-serif';
    ctx.fillText(`Wave ${s.wave}  ·  ${s.kills} drones scrapped  ·  Best ${Math.max(s.best, s.score)}`, FIELD.width / 2, 400);
    const blink = 0.6 + 0.4 * Math.sin(s.time * 4);
    ctx.globalAlpha = blink;
    ctx.fillStyle = '#7bdff2';
    ctx.font = 'bold 22px "Segoe UI", sans-serif';
    ctx.fillText('PRESS R TO PLAY AGAIN', FIELD.width / 2, 470);
    ctx.restore();
  }
}
