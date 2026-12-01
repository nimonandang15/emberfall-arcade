// Emberfall tuning: one place for every number the game balances on.
// The arena is a fixed 960x640 logical field; the page scales it with CSS.
export const FIELD = { width: 960, height: 640 };

export const PLAYER = {
  radius: 14,
  speed: 300,
  accel: 2400,
  fireInterval: 0.14,
  bulletSpeed: 620,
  dashSpeed: 780,
  dashTime: 0.16,
  dashCooldown: 1.4,
  invulnerableTime: 1.6,
  maxLives: 3,
};

export const BULLET = { radius: 4, damage: 1, life: 0.9 };

export const ENEMY = {
  drifter: { radius: 20, speed: 70, hp: 2, score: 50, embers: 2, color: '#ff5d73' },
  spinner: { radius: 15, speed: 150, hp: 1, score: 80, embers: 2, color: '#c77dff' },
  splitter: { radius: 30, speed: 48, hp: 5, score: 150, embers: 4, color: '#ffb703' },
  mini: { radius: 10, speed: 190, hp: 1, score: 30, embers: 1, color: '#ff8fa3' },
};

export const EMBER = { radius: 7, value: 25, life: 9, magnet: 130, collect: 22 };

export const COMBO = { window: 3.0, max: 8 };

export const WAVES = {
  baseCount: 5,
  perWave: 2,
  spawnInterval: 0.9,
  clearBonus: 250,
  betweenWaves: 2.2,
};

export const STEP = 1 / 60;
