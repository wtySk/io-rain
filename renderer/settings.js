'use strict';

const RANGES = ['intensity', 'speed', 'angle', 'opacity', 'thickness', 'fps', 'dim'];
const COLORS = ['color'];
const CHECKS = ['spriteMode', 'primaryOnly', 'paused'];
const SELECTS = ['weatherMode'];

const els = {};
[...RANGES, ...COLORS, ...CHECKS, ...SELECTS].forEach((id) => {
  const el = document.getElementById(id);
  if (el) els[id] = el;
});

let applying = false;

function isSnow(cfg) {
  return cfg.weatherMode === 'snow';
}

function applyModeUi(cfg) {
  const snow = isSnow(cfg);
  document.body.className = snow ? 'mode-snow' : 'mode-rain';
  document.getElementById('app-title').textContent = snow ? '❄️ lo-rain' : '🌧 lo-rain';
  document.getElementById('lbl-intensity').textContent = snow ? 'Snow amount' : 'Rain amount';
  document.getElementById('lbl-thickness').textContent = snow ? 'Flake size' : 'Drop size';

  const splashesSnow = document.getElementById('splashes-snow');
  if (splashesSnow) splashesSnow.checked = !!cfg.splashes;
}

function fmt(id, v, cfg) {
  if (id === 'intensity' && cfg && isSnow(cfg)) {
    const actual = Math.min(Math.floor(Number(v) * 0.55), 130);
    return `${v}→${actual}`;
  }
  if (id === 'speed') return v.toFixed(1) + '×';
  if (id === 'opacity' || id === 'dim') return Math.round(v * 100) + '%';
  if (id === 'angle') return v + '°';
  if (id === 'thickness') return v.toFixed(1);
  return String(v);
}

function reflect(cfg) {
  applying = true;
  applyModeUi(cfg);
  for (const id of RANGES) {
    els[id].value = cfg[id];
    const out = document.getElementById(id + '-v');
    if (out) out.textContent = fmt(id, Number(cfg[id]), cfg);
  }
  for (const id of COLORS) els[id].value = cfg[id];
  for (const id of CHECKS) els[id].checked = !!cfg[id];
  for (const id of SELECTS) els[id].value = cfg[id] || 'rain';
  const splashesEl = document.getElementById('splashes');
  if (splashesEl) splashesEl.checked = !!cfg.splashes;
  const splashesSnow = document.getElementById('splashes-snow');
  if (splashesSnow) splashesSnow.checked = !!cfg.splashes;
  applying = false;
}

function readAndSend() {
  if (applying) return;
  const partial = {};
  for (const id of RANGES) partial[id] = Number(els[id].value);
  for (const id of COLORS) partial[id] = els[id].value;
  for (const id of CHECKS) partial[id] = els[id].checked;
  for (const id of SELECTS) partial[id] = els[id].value;

  const snow = partial.weatherMode === 'snow';
  const splashesRain = document.getElementById('splashes');
  const splashesSnow = document.getElementById('splashes-snow');
  if (snow && splashesSnow) partial.splashes = splashesSnow.checked;
  else if (splashesRain) partial.splashes = splashesRain.checked;

  if (partial.weatherMode === 'snow' && els.color.value === '#a9c7ff') {
    partial.color = '#e8f4ff';
  }
  if (partial.weatherMode === 'rain' && els.color.value === '#e8f4ff') {
    partial.color = '#a9c7ff';
  }

  applyModeUi(partial);
  for (const id of RANGES) {
    const out = document.getElementById(id + '-v');
    if (out) out.textContent = fmt(id, Number(els[id].value), partial);
  }
  window.loRain.setConfig(partial);
}

[...RANGES, ...COLORS, ...CHECKS, ...SELECTS].forEach((id) => {
  if (!els[id]) return;
  els[id].addEventListener('input', readAndSend);
  els[id].addEventListener('change', readAndSend);
});

const splashesSnow = document.getElementById('splashes-snow');
if (splashesSnow) splashesSnow.addEventListener('change', readAndSend);
const splashesRain = document.getElementById('splashes');
if (splashesRain) splashesRain.addEventListener('change', readAndSend);

window.loRain.onConfig(reflect);
window.loRain.getConfig().then((c) => c && reflect(c)).catch(() => {});
