'use strict';
// Inicio de sesión del hub.
//
// La contraseña es la misma de UnityLink Studio: el hub la envía UNA sola vez
// al servidor de UnityLink Studio (POST /api/login) para comprobarla. El hub
// nunca guarda la contraseña: solo guarda, cifrado con el sistema operativo,
// que esta instalación ya fue autorizada.
//
// La autorización dura hasta que el programa se desinstala:
//  - Windows: el desinstalador borra la carpeta de datos (deleteAppDataOnUninstall).
//    Las autoactualizaciones del hub NO la borran.
//  - macOS: arrastrar la app a la papelera no borra los datos, así que además se
//    guarda una "huella" de la instalación (fecha de creación de la app). Si la
//    app se reinstala, la huella cambia y se vuelve a pedir la contraseña.
//    Antes de una autoactualización se marca el cambio como esperado.

const fs = require('fs');
const path = require('path');
const { app, net } = require('electron');
const store = require('./store');

const LOGIN_URL = 'https://link.peaceaudiolabspro.com/api/login';
const SESSION_FILE = 'session.dat';

function installFingerprint() {
  if (process.platform !== 'darwin') return 'win';
  try {
    // .../Peace Audio Hub.app/Contents/MacOS/Peace Audio Hub -> .app
    const bundle = path.resolve(path.dirname(app.getPath('exe')), '..', '..');
    const st = fs.statSync(bundle);
    return `${bundle}|${Math.round(st.birthtimeMs || st.ctimeMs)}`;
  } catch {
    return 'mac-unknown';
  }
}

function isAuthorized() {
  const s = store.readSecure(SESSION_FILE);
  if (!s || s.ok !== true) return false;
  const fp = installFingerprint();
  if (s.fingerprint === fp) return true;
  // Cambio de huella esperado tras una autoactualización (solo macOS).
  if (s.updatePending) {
    store.writeSecure(SESSION_FILE, { ...s, fingerprint: fp, updatePending: false });
    return true;
  }
  return false;
}

function markUpdatePending() {
  const s = store.readSecure(SESSION_FILE);
  if (s && s.ok) store.writeSecure(SESSION_FILE, { ...s, updatePending: true });
}

async function login(password) {
  const pw = typeof password === 'string' ? password : '';
  if (!pw) return { ok: false, error: 'empty' };
  let res;
  try {
    res = await net.fetch(LOGIN_URL, {
      method: 'POST',
      credentials: 'omit',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ password: pw }),
    });
  } catch {
    return { ok: false, error: 'offline' };
  }
  if (res.status === 200) {
    store.writeSecure(SESSION_FILE, {
      ok: true,
      fingerprint: installFingerprint(),
      authorizedAt: new Date().toISOString(),
      updatePending: false,
    });
    return { ok: true };
  }
  if (res.status === 401) return { ok: false, error: 'bad_password' };
  if (res.status === 429) return { ok: false, error: 'too_many' };
  return { ok: false, error: 'server', status: res.status };
}

module.exports = { isAuthorized, login, markUpdatePending };
