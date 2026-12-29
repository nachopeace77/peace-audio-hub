'use strict';
// Comprobaciones antes de compilar: sintaxis, catálogo y archivos referenciados.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const root = path.join(__dirname, '..');
let failed = false;
const fail = (m) => { console.error('ERROR:', m); failed = true; };

for (const f of ['src/main.js', 'src/preload.js', 'src/auth.js', 'src/catalog.js', 'src/detect.js', 'src/installer.js', 'src/store.js', 'src/renderer/app.js']) {
  try { execFileSync(process.execPath, ['--check', path.join(root, f)]); } catch { fail(`sintaxis en ${f}`); }
}

const cat = JSON.parse(fs.readFileSync(path.join(root, 'catalog.json'), 'utf8'));
const ids = new Set();
for (const p of cat.products) {
  if (!p.id || !p.name || !p.repo) fail(`producto incompleto: ${JSON.stringify(p).slice(0, 80)}`);
  if (ids.has(p.id)) fail(`id repetido: ${p.id}`);
  ids.add(p.id);
  for (const k of ['logo', 'screenshot']) {
    if (p[k] && !/^https:/.test(p[k]) && !fs.existsSync(path.join(root, p[k]))) fail(`${p.id}: falta ${p[k]}`);
  }
  for (const [k, re] of Object.entries(p.assets || {})) {
    try { new RegExp(re); } catch { fail(`${p.id}: patrón inválido en assets.${k}`); }
  }
}

for (const f of ['build/icon.ico', 'build/icon.png', 'assets/brand/np-logo.png', 'src/renderer/index.html', 'src/renderer/styles.css']) {
  if (!fs.existsSync(path.join(root, f))) fail(`falta ${f}`);
}

if (failed) process.exit(1);
console.log(`OK · ${cat.products.length} productos en el catálogo`);
