# lo-rain

Lightweight **rain & snow overlay** for macOS — click-through, menu-bar controlled, inspired by [lo-rain](https://lo.cafe/lo-rain).

**Languages:** [English](#english) · [中文](#中文)

---

## English

### Features

- Transparent always-on-top overlay (mouse clicks pass through)
- **Rain** — sprite drops with bright head + tail streak
- **Snow** — hex / soft-circle flakes with drift and rotation
- Dock-edge splashes (rain) or ground snow puff (snow), aligned to the work area
- Switch rain ↔ snow anytime (Settings or tray menu)
- Primary display only (saves CPU on multi-monitor setups)
- Pause hides the overlay completely (zero GPU cost)

### Requirements

- macOS (tested on Intel & Apple Silicon via Electron)
- Node.js 18+

### Quick start

```bash
git clone <your-repo-url>
cd lo-rain
npm install
npm start
```

**China mirror** (optional, faster Electron download):

```bash
export ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/
npm install
```

Look for **🌧** or **❄️** in the menu bar → **Settings…**

### Tray menu

| Item | Action |
|------|--------|
| Pause / Resume rain or snow | Stops animation; hides overlay when paused |
| Switch to rain / snow | Toggles weather mode |
| Primary display only | Rain/snow on main monitor only |
| Settings… | Opens the control panel |
| Quit lo-rain | Exit the app |

### Settings overview

| Control | Description |
|---------|-------------|
| Mode | Rain or Snow |
| Rain amount / Snow amount | 0–500 (snow uses a soft render cap: `slider × 0.55`, max 130 flakes) |
| Speed | Fall speed multiplier |
| Wind angle | Tilt left/right |
| Opacity | Particle transparency |
| Drop size / Flake size | Thickness scale |
| FPS cap | Default 30; lower if the fan spins up |
| Dock splashes / Ground snow | Landing effects on the Dock edge |
| Sprite rain | Baked drop sprites (rain only) |
| Primary only | Single-display mode |
| Dim screen | Darken the desktop behind particles |
| Paused | Freeze and hide |

### Performance tips

- **Rain:** intensity 80–200, FPS 24–30 usually fine on Intel Macs
- **Snow:** heavier than rain — try intensity **80–130**, FPS **24–30**
- Use **Pause** when not needed (true zero overhead)
- **Primary only** on dual monitors cuts load ~50%

### Project layout

```
lo-rain/
├── main.js              # Electron main: windows, tray, config
├── preload.js           # IPC bridge
├── package.json
├── renderer/
│   ├── index.html       # Overlay page
│   ├── rain.js          # Rain & snow animation
│   ├── settings.html
│   └── settings.js
└── README.md
```

Config is saved to Electron `userData/config.json`.

### Scripts

```bash
npm start       # run from source (dev; keeps a terminal)
npm run dev     # same as start
npm run build   # package .app + .dmg → dist/
npm run build:app  # .app only (faster)
```

### Build a standalone `.app`

No terminal needed after packaging — double-click like any Mac app.

```bash
npm install
npm run build        # dist/lo-rain.app + dist/lo-rain-0.1.0.dmg
# or faster (no DMG):
npm run build:app    # dist/mac*/lo-rain.app
```

Then drag **`dist/mac-*/lo-rain.app`** (or the universal build) into **Applications**.

First launch: if macOS blocks the app, open **System Settings → Privacy & Security** and click **Open Anyway** (unsigned local build).

Optional login item: **System Settings → General → Login Items** → add `lo-rain.app`.

---

## 中文

### 功能

- 透明置顶 overlay，鼠标点击可穿透
- **下雨** — 贴图雨点（亮头 + 尾迹）
- **下雪** — 六角 / 柔光雪花，带飘摆与旋转
- Dock 上沿溅水（雨）或落地细雪（雪），自动对齐工作区
- 随时切换雨 / 雪（设置或托盘菜单）
- 仅主屏显示（双屏省资源）
- 暂停时完全隐藏窗口（GPU 零占用）

### 环境要求

- macOS
- Node.js 18+

### 快速开始

```bash
git clone <你的仓库地址>
cd lo-rain
npm install
npm start
```

**国内镜像**（可选，加速 Electron 下载）：

```bash
export ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/
npm install
```

菜单栏找 **🌧** 或 **❄️** → **Settings…**

### 托盘菜单

| 选项 | 说明 |
|------|------|
| Pause / Resume | 暂停/继续；暂停时隐藏 overlay |
| Switch to rain / snow | 切换天气模式 |
| Primary display only | 只在主显示器显示 |
| Settings… | 打开设置 |
| Quit lo-rain | 退出 |

### 设置说明

| 选项 | 说明 |
|------|------|
| Mode | 下雨 / 下雪 |
| Rain amount / Snow amount | 0–500（下雪有软上限：滑块 ×0.55，最多 130 片） |
| Speed | 下落速度倍率 |
| Wind angle | 左右倾斜 |
| Opacity | 透明度 |
| Drop size / Flake size | 粗细/大小 |
| FPS cap | 默认 30；风扇响可降到 24 |
| Dock splashes / Ground snow | Dock 边缘落地效果 |
| Sprite rain | 贴图雨点（仅下雨） |
| Primary only | 仅主屏 |
| Dim screen | 背景变暗 |
| Paused | 暂停 |

### 性能建议

- **下雨：** 雨量 80–200，帧率 24–30，Intel Mac 一般可接受
- **下雪：** 比雨更耗 CPU — 建议雪量 **80–130**，帧率 **24–30**
- 不用时 **Pause**
- 双屏开 **Primary only** 约省一半负载

### 目录结构

```
lo-rain/
├── main.js              # 主进程：窗口、托盘、配置
├── preload.js           # IPC 桥接
├── package.json
├── renderer/
│   ├── index.html
│   ├── rain.js          # 雨雪动画
│   ├── settings.html
│   └── settings.js
└── README.md
```

配置保存在 Electron `userData/config.json`。

### 命令

```bash
npm start          # 源码启动（开发用，会占终端）
npm run dev        # 同 start
npm run build      # 打包 .app + .dmg → dist/
npm run build:app  # 只打 .app（更快）
```

### 打包成 `.app`（推荐日常使用）

打包后不用终端，像普通软件一样双击打开。

```bash
npm install
npm run build        # 产出 dist/lo-rain.app 和 .dmg
# 或更快（不要 DMG）：
npm run build:app    # dist/mac*/lo-rain.app
```

把 **`dist/mac-*/lo-rain.app`** 拖进 **应用程序** 文件夹即可。

首次打开若被拦截：**系统设置 → 隐私与安全性** → **仍要打开**（本地未签名构建常见）。

开机自启：**系统设置 → 通用 → 登录项** → 添加 `lo-rain.app`。

---

## License

MIT — use and modify freely.
