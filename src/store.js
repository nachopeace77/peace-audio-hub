'use strict';
// Almacenamiento local del hub (carpeta de datos de la aplicación).
// En Windows, el desinstalador borra esta carpeta (deleteAppDataOnUninstall),
// así que todo lo que se guarda aquí desaparece al desinstalar el programa.

const fs = require('fs');
const path = require('path');
const { app, safeStorage } = require('electron');

function dir() {
  return app.getPath('userData');
}

function file(name) {
  return path.join(dir(), name);
}

function readJson(name, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file(name), 'utf8'));
  } catch {
    return fallback;
  }
}

function writeJson(name, data) {
  try {
    fs.mkdirSync(dir(), { recursive: true });
    const tmp = file(name + '.tmp');
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
    fs.renameSync(tmp, file(name));
  } catch (e) {
    console.error('[store] no se pudo guardar', name, e);
  }
}

// Datos cifrados con el sistema operativo (DPAPI en Windows, Llavero en macOS).
function readSecure(name) {
  try {
    const buf = fs.readFileSync(file(name));
    if (safeStorage.isEncryptionAvailable()) {
      return JSON.parse(safeStorage.decryptString(buf));
    }
    return JSON.parse(buf.toString('utf8'));
  } catch {
    return null;
  }
}

function writeSecure(name, data) {
  try {
    fs.mkdirSync(dir(), { recursive: true });
    const text = JSON.stringify(data);
    const buf = safeStorage.isEncryptionAvailable()
      ? safeStorage.encryptString(text)
      : Buffer.from(text, 'utf8');
    fs.writeFileSync(file(name), buf);
  } catch (e) {
    console.error('[store] no se pudo guardar (seguro)', name, e);
  }
}

function remove(name) {
  try { fs.unlinkSync(file(name)); } catch { /* no existe */ }
}

module.exports = { readJson, writeJson, readSecure, writeSecure, remove, file, dir };
