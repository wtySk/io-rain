'use strict';

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d', { alpha: true, desynchronized: true });

let W = 0, H = 0, DPR = 1;
let animT = 0;

let cfg = {
  weatherMode: 'rain',
  intensity: 100,
  speed: 1.0,
  angle: 12,
  color: '#a9c7ff',
  opacity: 0.45,
  fps: 30,
  thickness: 1.0,
  splashes: true,
  overDock: true,
  dim: 0.0,
  spriteMode: true,
  paused: false
};

let layout = { groundY: null };

function isSnow() { return cfg.weatherMode === 'snow'; }
function isRain() { return !isSnow(); }
function useSprites() { return isSnow() || cfg.spriteMode !== false; }

function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 1.0);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.floor(W * DPR);
  canvas.height = Math.floor(H * DPR);
  canvas.style.width = W + 'px';
  canvas.style.height = H + 'px';
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
window.addEventListener('resize', resize);
resize();

function hexToRgb(hex) {
  const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex || '');
  if (!m) return { r: 169, g: 199, b: 255 };
  return { r: parseInt(m[1], 16), g: parseInt(m[2], 16), b: parseInt(m[3], 16) };
}
function rand(a, b) { return a + Math.random() * (b - a); }

function angleVec() {
  const rad = (cfg.angle * Math.PI) / 180;
  return { vx: Math.sin(rad), vy: Math.cos(rad) };
}

// ---------- Rain drop sprite ----------
const dropSprite = document.createElement('canvas');
const dropCtx = dropSprite.getContext('2d');
const SPRITE_LEN = 32;
let dropSpriteKey = '';
let spriteTipX = 0;
let spriteTipY = 0;

function buildDropSprite() {
  const thick = Math.max(1.2, cfg.thickness * 1.6);
  const key = `${cfg.color}|${cfg.thickness}|${cfg.angle}|${thick}`;
  if (dropSpriteKey === key) return;
  dropSpriteKey = key;

  const { r, g, b } = hexToRgb(cfg.color);
  const { vx, vy } = angleVec();
  const L = SPRITE_LEN;
  const tailX = -vx * L;
  const tailY = -vy * L;
  const pad = 12;
  const minX = Math.min(0, tailX) - pad;
  const minY = Math.min(0, tailY) - pad;
  const maxX = Math.max(0, tailX) + pad;
  const maxY = Math.max(0, tailY) + pad;

  dropSprite.width = Math.ceil(maxX - minX);
  dropSprite.height = Math.ceil(maxY - minY);
  spriteTipX = -minX;
  spriteTipY = -minY;

  dropCtx.setTransform(1, 0, 0, 1, 0, 0);
  dropCtx.clearRect(0, 0, dropSprite.width, dropSprite.height);
  dropCtx.translate(spriteTipX, spriteTipY);

  const perpX = -vy;
  const perpY = vx;
  const headW = thick * 0.9;
  const midW = thick * 0.45;
  const tailW = thick * 0.08;

  const glow = dropCtx.createRadialGradient(0, 0, 0, 0, 0, headW * 2.8);
  glow.addColorStop(0, 'rgba(255,255,255,0.75)');
  glow.addColorStop(0.25, `rgba(${r},${g},${b},0.55)`);
  glow.addColorStop(1, `rgba(${r},${g},${b},0)`);
  dropCtx.fillStyle = glow;
  dropCtx.beginPath();
  dropCtx.arc(0, 0, headW * 2.8, 0, Math.PI * 2);
  dropCtx.fill();

  const mx = tailX * 0.45;
  const my = tailY * 0.45;
  dropCtx.beginPath();
  dropCtx.moveTo(perpX * headW, perpY * headW);
  dropCtx.lineTo(mx + perpX * midW, my + perpY * midW);
  dropCtx.lineTo(tailX + perpX * tailW, tailY + perpY * tailW);
  dropCtx.lineTo(tailX - perpX * tailW, tailY - perpY * tailW);
  dropCtx.lineTo(mx - perpX * midW, my - perpY * midW);
  dropCtx.lineTo(-perpX * headW, -perpY * headW);
  dropCtx.closePath();

  const body = dropCtx.createLinearGradient(0, 0, tailX, tailY);
  body.addColorStop(0, 'rgba(255,255,255,0.92)');
  body.addColorStop(0.06, `rgba(${Math.min(255, r + 30)},${Math.min(255, g + 30)},${b},0.95)`);
  body.addColorStop(0.35, `rgba(${r},${g},${b},0.65)`);
  body.addColorStop(0.75, `rgba(${r},${g},${b},0.25)`);
  body.addColorStop(1, `rgba(${r},${g},${b},0)`);
  dropCtx.fillStyle = body;
  dropCtx.fill();

  dropCtx.fillStyle = 'rgba(255,255,255,0.95)';
  dropCtx.beginPath();
  dropCtx.ellipse(0, 0, headW * 0.35, headW * 0.55, Math.atan2(vy, vx), 0, Math.PI * 2);
  dropCtx.fill();
  dropCtx.setTransform(1, 0, 0, 1, 0, 0);
}

// ---------- Snowflake atlas: 2 shapes × 6 pre-baked rotations (no per-frame rotate) ----------
const FLAKE_CELL = 28;
const SNOW_TYPES = 2;
const ROT_BUCKETS = 6;
const flakeSheet = document.createElement('canvas');
const flakeCtx = flakeSheet.getContext('2d');
let flakeSheetKey = '';

function strokeFlakeArm(c, len, w) {
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(0, -len);
  c.stroke();
  c.beginPath();
  c.moveTo(0, -len * 0.55);
  c.lineTo(-len * 0.2, -len * 0.7);
  c.moveTo(0, -len * 0.55);
  c.lineTo(len * 0.2, -len * 0.7);
  c.stroke();
}

function drawFlakeAtOrigin(c, type, r, rgb) {
  const { r: cr, g, b } = rgb;
  if (type === 0) {
    c.fillStyle = 'rgba(255,255,255,0.85)';
    c.beginPath();
    c.arc(0, 0, r * 0.25, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.95)';
    c.lineWidth = Math.max(0.7, r * 0.12);
    c.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      c.save();
      c.rotate((Math.PI / 3) * i);
      strokeFlakeArm(c, r, c.lineWidth);
      c.restore();
    }
  } else {
    const g1 = c.createRadialGradient(0, 0, 0, 0, 0, r);
    g1.addColorStop(0, 'rgba(255,255,255,1)');
    g1.addColorStop(0.55, `rgba(${cr},${g},${b},0.45)`);
    g1.addColorStop(1, `rgba(${cr},${g},${b},0)`);
    c.fillStyle = g1;
    c.beginPath();
    c.arc(0, 0, r, 0, Math.PI * 2);
    c.fill();
  }
}

function buildFlakeSheet() {
  const rgb = hexToRgb(cfg.color);
  const scale = cfg.thickness;
  const key = `${cfg.color}|${scale}`;
  if (flakeSheetKey === key) return;
  flakeSheetKey = key;

  flakeSheet.width = FLAKE_CELL * SNOW_TYPES * ROT_BUCKETS;
  flakeSheet.height = FLAKE_CELL;
  flakeCtx.clearRect(0, 0, flakeSheet.width, flakeSheet.height);

  for (let t = 0; t < SNOW_TYPES; t++) {
    for (let r = 0; r < ROT_BUCKETS; r++) {
      const idx = t * ROT_BUCKETS + r;
      flakeCtx.save();
      flakeCtx.translate(idx * FLAKE_CELL + FLAKE_CELL / 2, FLAKE_CELL / 2);
      flakeCtx.rotate((Math.PI * 2 / ROT_BUCKETS) * r);
      drawFlakeAtOrigin(flakeCtx, t, 8 * scale, rgb);
      flakeCtx.restore();
    }
  }
}

let particles = [];
let groundFx = [];

function spawnParticle(initial) {
  const { vx } = angleVec();
  const margin = Math.abs(vx) * H + 50;
  const x = rand(-margin, W + margin);
  const y = initial ? rand(-H * 0.35, H) : rand(-H * 0.2, -10);

  if (isSnow()) {
    const size = rand(7, 14) * cfg.thickness;
    return {
      x, y, len: size,
      speed: rand(35, 85) * cfg.speed,
      drift: rand(0.85, 1.1),
      alpha: rand(0.55, 0.95),
      rot: rand(0, Math.PI * 2),
      rotSpeed: rand(-0.6, 0.6),
      rotBucket: 0,
      flakeType: Math.random() < 0.55 ? 0 : 1,
      swayPhase: rand(0, Math.PI * 2),
      swayAmp: rand(12, 28)
    };
  }

  return {
    x, y,
    len: useSprites() ? rand(14, SPRITE_LEN) : rand(8, 20),
    speed: rand(620, 1100) * cfg.speed,
    drift: rand(0.88, 1.12),
    alpha: rand(0.65, 1.0),
    rot: 0,
    rotSpeed: 0,
    flakeType: 0,
    swayPhase: 0,
    swayAmp: 0
  };
}

function groundY() {
  if (layout.groundY != null && layout.groundY > 0 && layout.groundY < H) {
    return layout.groundY;
  }
  return H - 1;
}

function effectiveIntensity() {
  const n = Math.max(0, cfg.intensity | 0);
  if (isSnow()) {
    // Snow costs more per flake; soft cap to avoid maxing the slider
    return Math.min(Math.floor(n * 0.55), 130);
  }
  return n;
}

function ensureParticles() {
  const target = effectiveIntensity();
  while (particles.length < target) particles.push(spawnParticle(true));
  if (particles.length > target) particles.length = target;
}

function groundFxEnabled() { return !!cfg.splashes; }

const MAX_GROUND_FX = 55;
const MAX_SNOW_GROUND_FX = 24;

function addGroundFx(x, y) {
  if (!groundFxEnabled()) return;
  if (groundFx.length >= MAX_GROUND_FX) groundFx.shift();
  const gy = y != null ? y : groundY();

  if (isSnow()) {
    if (groundFx.length >= MAX_SNOW_GROUND_FX) groundFx.shift();
    groundFx.push({
      x: x + rand(-8, 8),
      y: gy - rand(0, 2),
      vx: rand(-8, 8),
      vy: rand(-10, -2),
      life: 1,
      decay: rand(1.0, 1.8),
      size: rand(2, 4),
      snow: true
    });
    return;
  }

  const n = 3 + (Math.random() * 3 | 0);
  for (let i = 0; i < n; i++) {
    const spread = rand(-14, 14);
    groundFx.push({
      x: x + spread,
      y: gy - rand(0, 3),
      vx: spread * rand(2.5, 5),
      vy: rand(-130, -50),
      life: 1,
      decay: rand(1.6, 2.8),
      size: rand(3, 7),
      ring: rand(4, 10),
      snow: false
    });
  }
}

function updateParticles(dt) {
  const { vx, vy } = angleVec();
  const gy = groundY();

  for (const p of particles) {
    if (isSnow()) {
      const sway = Math.sin(animT * 1.2 + p.swayPhase) * p.swayAmp;
      p.x += (vx * p.speed * 0.3 + sway) * dt;
      p.y += vy * p.speed * dt;
      p.rot += p.rotSpeed * dt;
      p.rotBucket = ((p.rot / (Math.PI * 2)) % 1 + 1) % 1 * ROT_BUCKETS | 0;
    } else {
      p.x += vx * p.speed * p.drift * dt;
      p.y += vy * p.speed * dt;
    }

    if (p.y > gy) {
      if (Math.random() < (isSnow() ? 0.28 : 0.42)) addGroundFx(p.x, gy);
      Object.assign(p, spawnParticle(false));
    } else if (p.y < -50) {
      Object.assign(p, spawnParticle(false));
    }
  }

  if (!groundFxEnabled()) {
    groundFx.length = 0;
    return;
  }
  for (let i = groundFx.length - 1; i >= 0; i--) {
    const s = groundFx[i];
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (!s.snow) s.vy += 260 * dt;
    s.life -= s.decay * dt;
    if (s.life <= 0) groundFx.splice(i, 1);
  }
}

function drawGroundFx() {
  if (!groundFx.length && !groundFxEnabled()) return;
  const { r, g, b } = hexToRgb(cfg.color);
  const gy = groundY();

  ctx.save();

  for (const s of groundFx) {
    const a = Math.max(0, s.life) * cfg.opacity;
    if (s.snow) {
      const sz = s.size * (0.4 + s.life * 0.6);
      ctx.globalAlpha = a * 0.65;
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.fillRect(s.x - sz * 0.5, s.y - sz * 0.5, sz, sz);
    } else {
      const sz = s.size * (0.5 + s.life * 0.5);
      ctx.globalAlpha = a * 0.85;
      ctx.fillStyle = `rgba(${Math.min(255, r + 40)},${Math.min(255, g + 40)},${b},0.9)`;
      ctx.beginPath();
      ctx.ellipse(s.x, s.y - sz * 0.3, sz * 0.7, sz * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = a * 0.45;
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.ring * (1.1 - s.life * 0.5), Math.PI, 0);
      ctx.stroke();
    }
  }

  if (groundFxEnabled() && gy < H) {
    ctx.globalAlpha = cfg.opacity * (isSnow() ? 0.14 : 0.22);
    if (isSnow()) {
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(0, gy - 1, W, 3);
    } else {
      ctx.fillStyle = `rgba(${r},${g},${b},0.5)`;
      ctx.fillRect(0, gy - 2, W, 4);
    }
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawSnowflakes() {
  buildFlakeSheet();
  const baseA = cfg.opacity;
  for (const p of particles) {
    const scale = p.len / FLAKE_CELL;
    const dw = FLAKE_CELL * scale;
    const dh = FLAKE_CELL * scale;
    const sx = (p.flakeType * ROT_BUCKETS + p.rotBucket) * FLAKE_CELL;
    ctx.globalAlpha = baseA * p.alpha;
    ctx.drawImage(flakeSheet, sx, 0, FLAKE_CELL, FLAKE_CELL, p.x - dw / 2, p.y - dh / 2, dw, dh);
  }
  ctx.globalAlpha = 1;
  drawGroundFx();
}

function drawRainSprites() {
  buildDropSprite();
  for (const p of particles) {
    const scale = p.len / SPRITE_LEN;
    const dw = dropSprite.width * scale;
    const dh = dropSprite.height * scale;
    ctx.globalAlpha = cfg.opacity * p.alpha;
    ctx.drawImage(
      dropSprite,
      p.x - spriteTipX * scale,
      p.y - spriteTipY * scale,
      dw,
      dh
    );
  }
  ctx.globalAlpha = 1;
  drawGroundFx();
}

function drawRainLines() {
  const { r, g, b } = hexToRgb(cfg.color);
  const { vx, vy } = angleVec();
  ctx.lineCap = 'round';
  ctx.lineWidth = cfg.thickness;
  ctx.strokeStyle = `rgba(${r},${g},${b},${cfg.opacity})`;
  ctx.beginPath();
  for (const p of particles) {
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x - vx * p.len, p.y - vy * p.len);
  }
  ctx.stroke();
  drawGroundFx();
}

function drawScene() {
  if (isSnow()) drawSnowflakes();
  else if (useSprites()) drawRainSprites();
  else drawRainLines();
}

let last = performance.now();
let acc = 0;
let rafId = null;
let running = false;

function fpsCap() {
  return cfg.fps || 24;
}

function frame(now) {
  rafId = requestAnimationFrame(frame);

  const frameMin = 1000 / Math.max(12, Math.min(60, fpsCap()));
  acc += now - last;
  last = now;
  if (acc < frameMin) return;

  let dt = acc / 1000;
  if (dt > 0.05) dt = 0.05;
  acc = 0;
  animT += dt;

  ctx.clearRect(0, 0, W, H);

  if (cfg.dim > 0.001) {
    ctx.fillStyle = `rgba(0,0,0,${Math.min(0.85, cfg.dim)})`;
    ctx.fillRect(0, 0, W, H);
  }

  ensureParticles();
  updateParticles(dt);
  drawScene();
}

function applyLayout(next) {
  layout = { ...layout, ...next };
}

function startLoop() {
  if (running) return;
  running = true;
  last = performance.now();
  acc = 0;
  animT = 0;
  rafId = requestAnimationFrame(frame);
}

function stopLoop() {
  running = false;
  if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
  ctx.clearRect(0, 0, W, H);
}

function syncLoop() {
  if (cfg.paused) stopLoop();
  else startLoop();
}

function applyConfig(next) {
  const prevMode = cfg.weatherMode;
  const prevSprite = cfg.spriteMode;
  const prevStyle = `${cfg.color}|${cfg.thickness}|${cfg.angle}`;
  cfg = { ...cfg, ...next };
  delete cfg.ecoMode;

  if (cfg.weatherMode !== prevMode) {
    particles = [];
    groundFx = [];
    dropSpriteKey = '';
    flakeSheetKey = '';
    if (isSnow() && cfg.color === '#a9c7ff') cfg.color = '#e8f4ff';
    if (isRain() && cfg.color === '#e8f4ff') cfg.color = '#a9c7ff';
  }
  if (!groundFxEnabled()) groundFx = [];
  if (cfg.spriteMode !== prevSprite) particles = [];
  if (`${cfg.color}|${cfg.thickness}|${cfg.angle}` !== prevStyle) {
    dropSpriteKey = '';
    flakeSheetKey = '';
  }
  ensureParticles();
  syncLoop();
}

if (window.loRain) {
  window.loRain.onLayout((l) => l && applyLayout(l));
  window.loRain.onConfig(applyConfig);
  window.loRain.getConfig().then((c) => c && applyConfig(c)).catch(() => {});
}
