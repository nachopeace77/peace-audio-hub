'use strict';
// Peace Audio Hub · proceso principal (Electron).

const path = require('path');
const { app, BrowserWindow, ipcMain, shell, nativeTheme } = require('electron');
const { autoUpdater } = require('electron-updater');

const auth = require('./auth');
const catalog = require('./catalog');
const detect = require('./detect');
const installer = require('./installer');
const store = require('./store');

const PREFS_FILE = 'prefs.json';
const DEFAULT_PREFS = { checkEveryMinutes: 30 };

let win = null;
const busy = new Set(); // productos en descarga/instalación

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (win) { if (win.isMinimized()) win.restore(); win.focus(); }
  });
}

app.setAppUserModelId('com.peaceaudiolabs.hub');
nativeTheme.themeSource = 'dark';

function send(channel, payload) {
  if (win && !win.isDestroyed()) win.webContents.send(channel, payload);
}

function createWindow() {
  win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1120,
    minHeight: 720,
    show: false,
    backgroundColor: '#08080a',
    title: 'Peace Audio Hub',
    icon: path.join(__dirname, '..', 'assets', 'brand', 'app-icon.png'),
    titleBarStyle: 'hidden',
    titleBarOverlay: process.platform === 'win32'
      ? { color: '#08080a', symbolColor: '#cfcabf', height: 36 }
      : undefined,
    trafficLightPosition: { x: 16, y: 12 },
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });
  win.removeMenu();
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  win.once('ready-to-show', () => win.show());
  // Ningún enlace se abre dentro del hub: van al navegador del sistema.
  win.webContents.setWindowOpenHandler(({ url }) => {
    openSafe(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.on('closed', () => { win = null; });
}

function openSafe(url) {
  try {
    const u = new URL(url);
    if (u.protocol === 'https:' && /(^|\.)github\.com$|(^|\.)peaceaudiolabspro\.com$/.test(u.hostname)) {
      shell.openExternal(u.toString());
    }
  } catch { /* enlace no válido */ }
}

// ---------------------------------------------------------------- IPC
ipcMain.handle('hub:getState', () => ({
  authorized: auth.isAuthorized(),
  version: app.getVersion(),
  platform: process.platform,
  arch: process.arch,
  osLabel: process.platform === 'darwin' ? 'macOS' : 'Windows',
}));

ipcMain.handle('hub:login', async (_e, password) => auth.login(password));

ipcMain.handle('hub:refresh', async () => {
  if (!auth.isAuthorized()) return { error: 'unauthorized' };
  const data = await catalog.refresh();
  const installed = await detect.detect(data.products);
  data.products = data.products.map((p) => ({ ...p, local: installed[p.id], busy: busy.has(p.id) }));
  return data;
});

ipcMain.handle('hub:install', async (_e, id, asset, version) => {
  if (!auth.isAuthorized()) return { ok: false, error: 'unauthorized' };
  if (busy.has(id)) return { ok: false, error: 'busy' };
  if (!asset || !/^https:\/\/github\.com\/nachopeace77\//.test(asset.url || '')) {
    return { ok: false, error: 'invalid_asset' };
  }
  busy.add(id);
  try {
    send('hub:progress', { id, phase: 'download', received: 0, total: asset.size || 0 });
    const file = await installer.download(id, asset, (p) => send('hub:progress', { id, phase: 'download', ...p }));
    send('hub:progress', { id, phase: 'install' });
    await installer.runInstaller(file);
    if (version) detect.remember(id, version);
    send('hub:progress', { id, phase: 'done' });
    return { ok: true };
  } catch (e) {
    const msg = String(e && e.message || e);
    send('hub:progress', { id, phase: msg === 'cancelled' ? 'cancelled' : 'error', error: msg });
    return { ok: false, error: msg };
  } finally {
    busy.delete(id);
  }
});

ipcMain.handle('hub:cancel', (_e, id) => { installer.cancel(id); return true; });
ipcMain.handle('hub:open', (_e, url) => { openSafe(url); return true; });
ipcMain.handle('hub:openDownloads', () => shell.openPath(installer.downloadsDir()));

ipcMain.handle('hub:getPrefs', () => ({ ...DEFAULT_PREFS, ...store.readJson(PREFS_FILE, {}) }));
ipcMain.handle('hub:setPrefs', (_e, prefs) => {
  const next = { ...DEFAULT_PREFS, ...store.readJson(PREFS_FILE, {}), ...prefs };
  next.checkEveryMinutes = Math.min(240, Math.max(10, Number(next.checkEveryMinutes) || 30));
  store.writeJson(PREFS_FILE, next);
  return next;
});

// ---------------------------------------------------------------- autoactualización del hub
autoUpdater.autoDownload = true;
autoUpdater.autoInstallOnAppQuit = true;
autoUpdater.on('update-available', (i) => send('hub:selfUpdate', { state: 'available', version: i.version }));
autoUpdater.on('download-progress', (p) => send('hub:selfUpdate', { state: 'downloading', percent: Math.round(p.percent) }));
autoUpdater.on('update-downloaded', (i) => {
  auth.markUpdatePending();
  send('hub:selfUpdate', { state: 'ready', version: i.version });
});
autoUpdater.on('error', () => send('hub:selfUpdate', { state: 'error' }));

ipcMain.handle('hub:checkSelfUpdate', async () => {
  if (!app.isPackaged) return { state: 'dev' };
  try { await autoUpdater.checkForUpdates(); return { state: 'checking' }; } catch { return { state: 'error' }; }
});
ipcMain.handle('hub:installSelfUpdate', () => {
  auth.markUpdatePending();
  autoUpdater.quitAndInstall(false, true);
});

// ---------------------------------------------------------------- ciclo de vida
app.whenReady().then(() => {
  createWindow();
  if (app.isPackaged) setTimeout(() => autoUpdater.checkForUpdates().catch(() => {}), 4000);
});

app.on('window-all-closed', () => app.quit());
app.on('activate', () => { if (!win) createWindow(); });
