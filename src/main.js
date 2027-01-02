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
const DEFAULT_PREFS = {};

let win = null;
const busy = new Set(); // productos en descarga/instalación

// ---------------------------------------------------------------- registro de diagnóstico
// main.log en la carpeta de datos del hub (se borra al desinstalar). Sin datos sensibles.
const fs = require('fs');
function log(...args) {
  try {
    const line = `[${new Date().toISOString()}] ${args.map((a) => (a instanceof Error ? a.stack : String(a))).join(' ')}\n`;
    const file = path.join(app.getPath('userData'), 'main.log');
    try { if (fs.statSync(file).size > 512 * 1024) fs.renameSync(file, file + '.old'); } catch { /* no existe */ }
    fs.appendFileSync(file, line);
  } catch { /* sin registro */ }
}
process.on('uncaughtException', (e) => log('ERROR no controlado:', e));
process.on('unhandledRejection', (e) => log('PROMESA rechazada:', e));

// ---------------------------------------------------------------- una sola copia abierta
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  log('Ya hay otra copia del hub abierta: se le pide que muestre su ventana.');
  app.exit(0);
}
app.on('second-instance', () => {
  log('Se intentó abrir otra copia: se muestra la ventana existente.');
  // Si la copia que quedó abierta no tiene ventana, la crea: el hub nunca queda abierto sin ventana.
  if (!win || win.isDestroyed()) { createWindow(); return; }
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
});

app.setAppUserModelId('com.peaceaudiolabs.hub');
nativeTheme.themeSource = 'dark';

function send(channel, payload) {
  if (win && !win.isDestroyed()) win.webContents.send(channel, payload);
}

function createWindow() {
  win = new BrowserWindow({
    width: 1360,
    height: 900,
    minWidth: 1120,
    minHeight: 720,
    show: true,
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
  // La ventana se muestra al instante (fondo oscuro, sin destello) y la interfaz aparece en cuanto carga.
  const t0 = Date.now();
  win.webContents.once('did-finish-load', () => log(`Interfaz cargada en ${Date.now() - t0} ms.`));
  win.webContents.on('render-process-gone', (_e, d) => log('La interfaz se cerró:', d && d.reason));
  win.webContents.on('did-fail-load', (_e, code, desc) => log('No cargó la interfaz:', code, desc));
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
  store.writeJson(PREFS_FILE, next);
  return next;
});

// ---------------------------------------------------------------- autoactualización del hub
// Dónde buscar versiones nuevas del hub (así no depende de app-update.yml,
// que la compilación de Mac no incluye).
autoUpdater.setFeedURL({ provider: 'github', owner: 'nachopeace77', repo: 'peace-audio-hub' });
// En Mac la app no lleva firma de Apple y no puede actualizarse sola:
// solo se avisa y se ofrece descargar el instalador.
const SELF_MANUAL = process.platform === 'darwin';
const SELF_RELEASES = 'https://github.com/nachopeace77/peace-audio-hub/releases/latest';
autoUpdater.autoDownload = !SELF_MANUAL;
// La actualización del hub se instala solo al pulsar «Reiniciar y actualizar»:
// así cerrar el hub nunca queda esperando a un instalador.
autoUpdater.autoInstallOnAppQuit = false;
// Solo se avisa de un error si antes se encontró de verdad una versión nueva.
let selfFound = null;
autoUpdater.on('update-available', (i) => {
  selfFound = i.version;
  if (SELF_MANUAL) send('hub:selfUpdate', { state: 'manual', version: i.version });
  else send('hub:selfUpdate', { state: 'available', version: i.version });
});
autoUpdater.on('update-not-available', () => { selfFound = null; send('hub:selfUpdate', { state: 'none' }); });
autoUpdater.on('download-progress', (p) => send('hub:selfUpdate', { state: 'downloading', percent: Math.round(p.percent) }));
autoUpdater.on('update-downloaded', (i) => {
  auth.markUpdatePending();
  send('hub:selfUpdate', { state: 'ready', version: i.version });
});
autoUpdater.on('error', (e) => {
  log('Autoactualización:', e);
  if (selfFound) send('hub:selfUpdate', { state: 'manual', version: selfFound });
});

ipcMain.handle('hub:checkSelfUpdate', async () => {
  if (!app.isPackaged) return { state: 'dev' };
  try { await autoUpdater.checkForUpdates(); return { state: 'checking' }; } catch (e) { log('Autoactualización:', e); return { state: 'error' }; }
});
ipcMain.handle('hub:downloadSelfUpdate', () => openSafe(SELF_RELEASES));
ipcMain.handle('hub:installSelfUpdate', () => {
  auth.markUpdatePending();
  autoUpdater.quitAndInstall(false, true);
});

// ---------------------------------------------------------------- ciclo de vida
app.whenReady().then(() => {
  if (!gotLock) return;
  log(`Inicio · Peace Audio Hub ${app.getVersion()} · ${process.platform} ${process.arch}`);
  createWindow();
  if (app.isPackaged) setTimeout(() => autoUpdater.checkForUpdates().catch(() => {}), 4000);
});

// Al cerrar la ventana el hub termina por completo (no queda nada en segundo plano).
app.on('window-all-closed', () => { log('Ventana cerrada: el hub termina.'); app.exit(0); });
app.on('activate', () => { if (gotLock && (!win || win.isDestroyed())) createWindow(); });
