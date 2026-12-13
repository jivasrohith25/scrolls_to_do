const { app, BrowserWindow, screen, ipcMain, Tray, Menu, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');

if (!app.requestSingleInstanceLock()) {
  app.quit();
}

const WIDTH = 380;
let win = null;
let tray = null;
let settings = {};

const settingsFile = () => path.join(app.getPath('userData'), 'settings.json');
function loadSettings() {
  try { return JSON.parse(fs.readFileSync(settingsFile(), 'utf8')); } catch { return {}; }
}
function saveSettings() {
  try { fs.writeFileSync(settingsFile(), JSON.stringify(settings, null, 2)); } catch {}
}

const SIZES = { Small: 0.48, Medium: 0.6, Large: 0.8 };
const zoom = () => SIZES[settings.size] || SIZES.Medium;

function windowBounds() {
  const wa = screen.getPrimaryDisplay().workArea;
  const w = Math.round(WIDTH * zoom());
  return { x: wa.x + wa.width - w, y: wa.y, width: w, height: wa.height };
}

function applySize() {
  win.setBounds(windowBounds());
  win.webContents.setZoomFactor(zoom());
}

// ---- start with Windows ----
function loginOpts() {
  // Unpackaged: run electron.exe with this folder as the app argument.
  return app.isPackaged ? {} : { path: process.execPath, args: [app.getAppPath()] };
}
function setAutoStart(on) {
  app.setLoginItemSettings({ openAtLogin: on, ...loginOpts() });
  settings.autoStart = on;
  saveSettings();
}
function isAutoStart() {
  return app.getLoginItemSettings(loginOpts()).openAtLogin;
}

// ---- tiny scroll icon for the tray, drawn pixel by pixel ----
function makeTrayIcon() {
  const S = 32;
  const buf = Buffer.alloc(S * S * 4);
  const put = (x, y, [r, g, b, a = 255]) => {
    if (x < 0 || y < 0 || x >= S || y >= S) return;
    const i = (y * S + x) * 4;
    buf[i] = b; buf[i + 1] = g; buf[i + 2] = r; buf[i + 3] = a;
  };
  const rect = (x0, y0, x1, y1, c) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(x, y, c); };
  const dark = [59, 29, 12], paper = [242, 228, 187], wood = [140, 90, 45], ink = [150, 90, 50];
  rect(7, 7, 24, 25, dark);          // paper outline
  rect(8, 8, 23, 24, paper);         // paper
  rect(4, 3, 27, 8, dark);           // top roller outline
  rect(5, 4, 26, 7, wood);
  rect(4, 23, 27, 28, dark);         // bottom roller outline
  rect(5, 24, 26, 27, wood);
  for (const y of [12, 15, 18]) rect(10, y, 21, y, ink); // writing lines
  return nativeImage.createFromBitmap(buf, { width: S, height: S }).resize({ width: 16, height: 16 });
}

function buildTrayMenu() {
  const menu = Menu.buildFromTemplate([
    { label: 'Unroll / Roll up', click: () => { showWin(); win.webContents.send('toggle'); } },
    { label: 'Show scroll', type: 'checkbox', checked: win.isVisible(), click: (i) => { i.checked ? showWin() : win.hide(); buildTrayMenu(); } },
    {
      label: 'Size',
      submenu: Object.keys(SIZES).map((name) => ({
        label: name, type: 'radio', checked: zoom() === SIZES[name],
        click: () => { settings.size = name; saveSettings(); applySize(); }
      }))
    },
    { type: 'separator' },
    {
      label: 'Always on top', type: 'checkbox', checked: win.isAlwaysOnTop(),
      click: (i) => { win.setAlwaysOnTop(i.checked, 'floating'); settings.onTop = i.checked; saveSettings(); }
    },
    { label: 'Start with Windows', type: 'checkbox', checked: isAutoStart(), click: (i) => setAutoStart(i.checked) },
    { type: 'separator' },
    { label: 'Quit', click: () => app.quit() }
  ]);
  tray.setContextMenu(menu);
}

function showWin() {
  win.showInactive();
  buildTrayMenu();
}

function createWindow() {
  win = new BrowserWindow({
    ...windowBounds(),
    frame: false,
    transparent: true,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    skipTaskbar: true,
    hasShadow: false,
    alwaysOnTop: settings.onTop !== false,
    backgroundColor: '#00000000',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      backgroundThrottling: true
    }
  });
  if (settings.onTop !== false) win.setAlwaysOnTop(true, 'floating');

  // Transparent areas let clicks fall through to whatever is behind.
  win.setIgnoreMouseEvents(true, { forward: true });
  win.loadFile('index.html');
  win.webContents.on('did-finish-load', () => win.webContents.setZoomFactor(zoom()));
  win.once('ready-to-show', () => win.showInactive());

  const reposition = () => win && applySize();
  screen.on('display-metrics-changed', reposition);
  screen.on('display-added', reposition);
  screen.on('display-removed', reposition);
}

ipcMain.on('ignore-mouse', (_e, ignore) => {
  if (win) win.setIgnoreMouseEvents(ignore, { forward: true });
});

app.on('second-instance', () => { if (win) { showWin(); win.webContents.send('toggle'); } });

app.whenReady().then(() => {
  settings = loadSettings();
  if (settings.autoStart === undefined) setAutoStart(true); // on by default, first run only

  createWindow();
  tray = new Tray(makeTrayIcon());
  tray.setToolTip('Scroll To-Do');
  tray.on('click', () => { showWin(); win.webContents.send('toggle'); });
  buildTrayMenu();
});

app.on('window-all-closed', () => app.quit());
