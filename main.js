'use strict';

const { app, BrowserWindow, Tray, Menu, ipcMain, screen, nativeImage } = require('electron');
const fs = require('fs');
const path = require('path');

// ---------- Config persistence ----------
const CONFIG_PATH = path.join(app.getPath('userData'), 'config.json');

const DEFAULT_CONFIG = {
  weatherMode: 'rain',  // 'rain' | 'snow'
  intensity: 100,
  speed: 1.0,
  angle: 8,
  color: '#a9c7ff',
  opacity: 0.45,
  fps: 30,
  thickness: 1.0,
  splashes: true,
  overDock: true,
  dim: 0.0,
  spriteMode: true,
  primaryOnly: true,
  paused: false
};

let config = { ...DEFAULT_CONFIG };

function loadConfig() {
  try {
    const raw = fs.readFileSync(CONFIG_PATH, 'utf8');
    const saved = JSON.parse(raw);
    // Drop removed features from older configs.
    delete saved.fireflies;
    delete saved.fireflyColor;
    delete saved.sound;
    delete saved.volume;
    delete saved.ecoMode;
    config = { ...DEFAULT_CONFIG, ...saved };
  } catch {
    config = { ...DEFAULT_CONFIG };
  }
}

function saveConfig() {
  try {
    fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2));
  } catch (e) {
    console.error('saveConfig failed', e);
  }
}

// ---------- Overlay windows (one per display) ----------
let overlayWindows = [];
let settingsWindow = null;
let tray = null;

function layoutForDisplay(display) {
  const b = display.bounds;
  const w = display.workArea;
  // Work-area bottom edge = top of the Dock (splashes align here)
  const groundY = (w.y + w.height) - b.y;
  const dockH = (b.y + b.height) - (w.y + w.height);
  return { groundY, dockH, screenH: b.height };
}

function createOverlayForDisplay(display) {
  // Use full bounds (not workArea) so rain can cover menu bar / dock area.
  const { x, y, width, height } = display.bounds;

  const win = new BrowserWindow({
    x, y, width, height,
    transparent: true,
    frame: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    closable: false,
    focusable: false,
    hasShadow: false,
    skipTaskbar: true,
    fullscreenable: false,
    enableLargerThanScreen: true,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: true
    }
  });

  // Float above normal windows but let interaction pass through.
  win.setIgnoreMouseEvents(true, { forward: true });
  win.setAlwaysOnTop(true, 'screen-saver');
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });

  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  win.webContents.on('did-finish-load', () => {
    win.webContents.send('layout', layoutForDisplay(display));
    win.webContents.send('config', config);
  });

  win.on('closed', () => {
    overlayWindows = overlayWindows.filter((w) => w !== win);
  });

  return win;
}

function displaysForOverlay() {
  const all = screen.getAllDisplays();
  if (!config.primaryOnly) return all;
  const primary = screen.getPrimaryDisplay();
  return all.filter((d) => d.id === primary.id);
}

function createAllOverlays() {
  destroyAllOverlays();
  for (const display of displaysForOverlay()) {
    overlayWindows.push(createOverlayForDisplay(display));
  }
}

function destroyAllOverlays() {
  for (const win of overlayWindows) {
    if (!win.isDestroyed()) win.destroy();
  }
  overlayWindows = [];
}

function applyOverlayVisibility() {
  // When paused, HIDE the overlay windows entirely. A transparent always-on-top
  // window — even drawing nothing — stays in the WindowServer compositing tree
  // and keeps the GPU busy recompositing the whole desktop. Hiding removes it
  // from compositing completely, so paused truly means zero GPU cost.
  for (const win of overlayWindows) {
    if (win.isDestroyed()) continue;
    if (config.paused) {
      if (win.isVisible()) win.hide();
    } else {
      if (!win.isVisible()) win.showInactive();
    }
  }
}

function broadcastConfig() {
  for (const win of overlayWindows) {
    if (!win.isDestroyed()) win.webContents.send('config', config);
  }
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.webContents.send('config', config);
  }
  applyOverlayVisibility();
}

function broadcastLayout() {
  const displays = displaysForOverlay();
  for (const win of overlayWindows) {
    if (win.isDestroyed()) continue;
    const b = win.getBounds();
    const display = screen.getDisplayMatching(b);
    win.webContents.send('layout', layoutForDisplay(display));
  }
}

// ---------- Settings window ----------
function openSettings() {
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.show();
    settingsWindow.focus();
    return;
  }
  settingsWindow = new BrowserWindow({
    width: 380,
    height: 540,
    resizable: false,
    title: 'lo-rain Settings',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  settingsWindow.loadFile(path.join(__dirname, 'renderer', 'settings.html'));
  settingsWindow.once('ready-to-show', () => {
    settingsWindow.show();
    settingsWindow.webContents.send('config', config);
  });
  settingsWindow.on('closed', () => {
    settingsWindow = null;
  });
}

// ---------- Tray ----------
function trayIconImage() {
  // 16x16 template-ish raindrop drawn as a base64 PNG fallback: use empty image,
  // rely on title text so it works even without an asset file.
  const img = nativeImage.createEmpty();
  return img;
}

function weatherLabel() {
  return config.weatherMode === 'snow' ? 'snow' : 'rain';
}

function buildTrayMenu() {
  const wx = weatherLabel();
  return Menu.buildFromTemplate([
    {
      label: config.paused ? `Resume ${wx}` : `Pause ${wx}`,
      click: () => {
        config.paused = !config.paused;
        saveConfig();
        broadcastConfig();
        refreshTray();
      }
    },
    {
      label: config.weatherMode === 'snow' ? 'Switch to rain ☔' : 'Switch to snow ❄️',
      click: () => {
        config.weatherMode = config.weatherMode === 'snow' ? 'rain' : 'snow';
        if (config.weatherMode === 'snow') config.color = '#e8f4ff';
        else config.color = '#a9c7ff';
        saveConfig();
        broadcastConfig();
        refreshTray();
      }
    },
    { label: 'Settings…', click: openSettings },
    { type: 'separator' },
    {
      label: 'Primary display only',
      type: 'checkbox',
      checked: !!config.primaryOnly,
      click: () => {
        config.primaryOnly = !config.primaryOnly;
        saveConfig();
        createAllOverlays();
        broadcastConfig();
        refreshTray();
      }
    },
    { type: 'separator' },
    { label: 'Quit lo-rain', click: () => app.quit() }
  ]);
}

function refreshTray() {
  if (!tray) return;
  const icon = config.weatherMode === 'snow' ? '❄️' : '🌧';
  tray.setTitle(icon);
  tray.setToolTip(`lo-rain desktop ${weatherLabel()}`);
  tray.setContextMenu(buildTrayMenu());
}

function createTray() {
  tray = new Tray(trayIconImage());
  refreshTray();
}

// ---------- IPC ----------
ipcMain.handle('get-config', () => config);

ipcMain.on('set-config', (_event, partial) => {
  const prevPrimary = config.primaryOnly;
  config = { ...config, ...partial };
  saveConfig();
  if (partial.primaryOnly !== undefined && partial.primaryOnly !== prevPrimary) {
    createAllOverlays();
  }
  broadcastConfig();
  refreshTray();
});

// ---------- App lifecycle ----------
app.whenReady().then(() => {
  loadConfig();

  // Hide from Dock — this is a background ambient utility.
  if (app.dock) app.dock.hide();

  createAllOverlays();
  createTray();

  // Recreate overlays when displays change.
  screen.on('display-added', () => { createAllOverlays(); });
  screen.on('display-removed', () => { createAllOverlays(); });
  screen.on('display-metrics-changed', () => { createAllOverlays(); broadcastLayout(); });
});

app.on('window-all-closed', (e) => {
  // Keep running in the tray even if settings window closes.
  e.preventDefault();
});

app.on('before-quit', () => {
  destroyAllOverlays();
});


