'use strict';
// Detecta qué productos están instalados en este equipo y en qué versión.
//
// Windows:
//   1. Lista de programas instalados del sistema (Registro, "Desinstalar programas"):
//      nombre y versión que dejó el instalador de cada producto.
//   2. Si no aparece ahí, busca el plugin en la carpeta VST3 común y lee su versión
//      (moduleinfo.json) si está disponible.
// macOS:
//   Aplicaciones en /Applications y plugins en las carpetas de Audio Plug-Ins,
//   con la versión de su Info.plist.

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');
const store = require('./store');

const RECORD_FILE = 'installs.json';

function norm(s) {
  return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function matches(product, name) {
  const n = norm(name);
  const m = product.match || {};
  const names = (m.names || [product.name]).map(norm);
  const exclude = (m.exclude || []).map(norm);
  return names.some((x) => x && n.includes(x)) && !exclude.some((x) => x && n.includes(x));
}

function run(cmd, args) {
  return new Promise((resolve) => {
    execFile(cmd, args, { windowsHide: true, maxBuffer: 32 * 1024 * 1024 }, (err, stdout) => {
      resolve(err ? '' : String(stdout || ''));
    });
  });
}

// ---------------------------------------------------------------- Windows
const UNINSTALL_ROOTS = [
  'HKLM\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall',
  'HKLM\\Software\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall',
  'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall',
];

function parseReg(out) {
  const items = [];
  let cur = null;
  for (const raw of out.split(/\r?\n/)) {
    if (/^HKEY_/i.test(raw)) {
      if (cur && cur.DisplayName) items.push(cur);
      cur = { key: raw.trim() };
      continue;
    }
    const m = /^\s{2,}(\S[^\t]*?)\s{2,}REG_\w+\s{2,}(.*)$/.exec(raw);
    if (m && cur) cur[m[1].trim()] = m[2].trim();
  }
  if (cur && cur.DisplayName) items.push(cur);
  return items;
}

async function windowsPrograms() {
  const outs = await Promise.all(UNINSTALL_ROOTS.map((k) => run('reg', ['query', k, '/s'])));
  return outs.flatMap(parseReg).map((x) => ({
    name: x.DisplayName,
    version: x.DisplayVersion || null,
    exe: exeFromReg(x),
  }));
}

// Ruta del programa instalado (DisplayIcon o InstallLocation del Registro).
function exeFromReg(x) {
  const icon = String(x.DisplayIcon || '').replace(/^"|"$/g, '').replace(/,\s*-?\d+$/, '').replace(/^"|"$/g, '');
  if (icon && /\.exe$/i.test(icon)) return icon;
  const loc = String(x.InstallLocation || '').replace(/^"|"$/g, '');
  return loc || null;
}

// Fecha de instalación: fecha del archivo del programa instalado.
function installedAt(file) {
  try { return fs.statSync(file).mtime.toISOString(); } catch { return null; }
}

function listDirSafe(dir) {
  try { return fs.readdirSync(dir, { withFileTypes: true }); } catch { return []; }
}

function readModuleInfoVersion(bundle) {
  try {
    const txt = fs.readFileSync(path.join(bundle, 'Contents', 'Resources', 'moduleinfo.json'), 'utf8');
    const m = /"Version"\s*:\s*"([^"]+)"/.exec(txt);
    return m ? m[1] : null;
  } catch {
    return null;
  }
}

// Plugins .vst3 en la carpeta común (y una subcarpeta, por si van agrupados).
function findBundles(roots, ext) {
  const found = [];
  for (const root of roots) {
    for (const e of listDirSafe(root)) {
      const full = path.join(root, e.name);
      if (e.name.toLowerCase().endsWith(ext)) found.push(full);
      else if (e.isDirectory()) {
        for (const e2 of listDirSafe(full)) {
          if (e2.name.toLowerCase().endsWith(ext)) found.push(path.join(full, e2.name));
        }
      }
    }
  }
  return found;
}

async function detectWindows(products) {
  const programs = await windowsPrograms();
  const common = process.env.CommonProgramFiles || 'C:\\Program Files\\Common Files';
  const vst3 = findBundles([path.join(common, 'VST3')], '.vst3');
  const result = {};
  for (const p of products) {
    const prog = programs.find((x) => matches(p, x.name));
    if (prog) {
      result[p.id] = { installed: true, version: prog.version, source: 'registry', installedAt: prog.exe ? installedAt(prog.exe) : null };
      continue;
    }
    if (p.type === 'plugin') {
      const b = vst3.find((f) => matches(p, path.basename(f, '.vst3')));
      if (b) {
        result[p.id] = { installed: true, version: readModuleInfoVersion(b), source: 'vst3' };
        continue;
      }
    }
    result[p.id] = { installed: false, version: null };
  }
  return result;
}

// ---------------------------------------------------------------- macOS
async function plistVersion(bundle) {
  const out = await run('/usr/bin/plutil', [
    '-extract', 'CFBundleShortVersionString', 'raw', '-o', '-',
    path.join(bundle, 'Contents', 'Info.plist'),
  ]);
  return out.trim() || null;
}

async function detectMac(products) {
  const home = os.homedir();
  const apps = listDirSafe('/Applications').filter((e) => e.name.endsWith('.app'))
    .map((e) => path.join('/Applications', e.name));
  const pluginRoots = (sub) => [
    path.join('/Library/Audio/Plug-Ins', sub),
    path.join(home, 'Library/Audio/Plug-Ins', sub),
  ];
  const vst3 = findBundles(pluginRoots('VST3'), '.vst3');
  const au = findBundles(pluginRoots('Components'), '.component');
  const result = {};
  for (const p of products) {
    const pool = p.type === 'app' ? apps : [...au, ...vst3];
    const b = pool.find((f) => matches(p, path.basename(f).replace(/\.(app|vst3|component)$/i, '')));
    result[p.id] = b
      ? { installed: true, version: await plistVersion(b), source: 'bundle', installedAt: installedAt(path.join(b, 'Contents', 'Info.plist')) }
      : { installed: false, version: null };
  }
  return result;
}

// ---------------------------------------------------------------- común
async function detect(products) {
  const res = process.platform === 'darwin' ? await detectMac(products) : await detectWindows(products);
  // Si el producto está instalado pero no se pudo leer su versión, usar la que
  // registró el hub la última vez que lo instaló.
  const record = store.readJson(RECORD_FILE, {});
  for (const p of products) {
    const r = res[p.id];
    if (!r || !r.installed || !record[p.id]) continue;
    // Sin versión legible, o producto marcado en el catálogo con preferHubRecord
    // (su instalador declara una numeración distinta a la de sus Releases).
    if (!r.version || p.preferHubRecord) r.version = record[p.id];
  }
  return res;
}

function remember(id, version) {
  const record = store.readJson(RECORD_FILE, {});
  record[id] = version;
  store.writeJson(RECORD_FILE, record);
}

module.exports = { detect, remember, parseReg, matches };
