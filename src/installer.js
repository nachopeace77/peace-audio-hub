'use strict';
// Descarga e instalación de productos.
//
// Descarga el instalador oficial desde GitHub (con progreso) y lo ejecuta.
// Windows: se abre con permisos de administrador (aparece el aviso de Windows),
// porque los plugins se instalan en carpetas del sistema. El hub espera a que el
// instalador termine y vuelve a comprobar la versión instalada.
// macOS: abre el .pkg (Instalador de macOS) o el .dmg y espera a que se cierre.

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const { net } = require('electron');

const active = new Map(); // id -> { controller }

function downloadsDir() {
  const d = path.join(os.tmpdir(), 'PeaceAudioHub');
  fs.mkdirSync(d, { recursive: true });
  return d;
}

async function download(id, asset, onProgress) {
  const controller = new AbortController();
  active.set(id, { controller });
  const dest = path.join(downloadsDir(), asset.name);
  const part = dest + '.part';
  try {
    const res = await net.fetch(asset.url, { signal: controller.signal });
    if (!res.ok || !res.body) throw new Error(`Descarga fallida (${res.status})`);
    const total = Number(res.headers.get('content-length')) || asset.size || 0;
    const out = fs.createWriteStream(part);
    const reader = res.body.getReader();
    let received = 0;
    let lastEmit = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      received += value.length;
      if (!out.write(Buffer.from(value))) await new Promise((r) => out.once('drain', r));
      const now = Date.now();
      if (now - lastEmit > 120) {
        lastEmit = now;
        onProgress({ received, total });
      }
    }
    await new Promise((resolve, reject) => out.end((err) => (err ? reject(err) : resolve())));
    onProgress({ received, total: total || received });
    fs.renameSync(part, dest);
    return dest;
  } catch (e) {
    try { fs.unlinkSync(part); } catch { /* nada */ }
    if (controller.signal.aborted) throw new Error('cancelled');
    throw e;
  } finally {
    active.delete(id);
  }
}

function cancel(id) {
  const a = active.get(id);
  if (a) a.controller.abort();
}

function psQuote(s) {
  return `'${String(s).replace(/'/g, "''")}'`;
}

function runInstaller(file) {
  return new Promise((resolve, reject) => {
    let child;
    if (process.platform === 'win32') {
      // El instalador pide permiso de administrador por si mismo (UAC). Se espera SOLO al instalador:
      // -Wait tambien esperaba al programa que el instalador abre al final, y la tarjeta quedaba en "Instalando...".
      // Sin -Verb RunAs, el programa que se abre al terminar no queda como administrador.
      const cmd = `try { $p = Start-Process -FilePath ${psQuote(file)} -PassThru -ErrorAction Stop; $p.WaitForExit(); exit $p.ExitCode } catch { exit 1223 }`;
      child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', cmd], { windowsHide: true });
    } else {
      child = spawn('/usr/bin/open', ['-W', file]);
    }
    child.on('error', reject);
    child.on('exit', (code) => {
      if (code === 1223) return reject(new Error('uac_cancelled'));
      resolve(code || 0);
    });
  });
}

module.exports = { download, cancel, runInstaller, downloadsDir };
