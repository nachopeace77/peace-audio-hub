'use strict';
/* Peace Audio Hub · interfaz */

const $ = (s) => document.querySelector(s);
const ASSET_BASE = '../../';
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

const state = {
  info: null,
  data: null,
  view: 'library',
  query: '',
  progress: {}, // id -> { phase, received, total, error }
  prefs: null,
  notified: false,
  loading: false,
};

// ---------------------------------------------------------------- utilidades
function el(tag, attrs = {}, ...children) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'text') n.textContent = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k === 'style') n.setAttribute('style', v);
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) if (c !== null && c !== undefined && c !== false) n.append(c);
  return n;
}

function svg(markup) {
  const t = document.createElement('template');
  t.innerHTML = markup.trim(); // solo SVG fijos escritos en este archivo
  return t.content.firstChild;
}

const ICON_CHECK = '<svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#d4af37" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg>';
const HERO_WAVES = '<svg class="hero-waves" aria-hidden="true" viewBox="0 0 620 40" fill="none"><path d="M0 30 C 70 10, 130 44, 200 26 S 330 8, 400 26 S 540 44, 620 18" stroke="#d4af37" stroke-opacity="0.28" stroke-width="1.5"/><path d="M0 38 C 80 20, 140 50, 210 34 S 340 18, 410 34 S 550 50, 620 28" stroke="#d4af37" stroke-opacity="0.12"/></svg>';

function img(src) {
  if (!src) return '';
  return /^https:\/\//.test(src) ? src : ASSET_BASE + src;
}

function cmpVersion(a, b) {
  const pa = String(a || '').split(/[.\-+]/).map((x) => parseInt(x, 10) || 0);
  const pb = String(b || '').split(/[.\-+]/).map((x) => parseInt(x, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d) return d > 0 ? 1 : -1;
  }
  return 0;
}

function fmtDate(iso, long) {
  if (!iso) return '';
  const d = new Date(iso);
  if (long) return `${d.getDate()} de ${MONTHS[d.getMonth()]} de ${d.getFullYear()}`;
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}

function fmtSize(b) {
  if (!b) return '';
  return b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.round(b / 1024)} KB`;
}

function ago(iso) {
  if (!iso) return '';
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 1) return 'hace un momento';
  if (m < 60) return `hace ${m} min`;
  const h = Math.round(m / 60);
  return `hace ${h} h`;
}

function toast(text, err) {
  const t = el('div', { class: 'toast' + (err ? ' err' : ''), text });
  $('#toasts').append(t);
  setTimeout(() => t.remove(), 6000);
}

// Estado de cada producto
function isBusy(p) {
  const prog = state.progress[p.id];
  return !!(prog && (prog.phase === 'download' || prog.phase === 'install'));
}

function status(p) {
  if (isBusy(p)) return 'busy';
  return baseStatus(p);
}

// Estado sin contar una descarga en curso (para listas y contadores).
function baseStatus(p) {
  if (!p.latest) return p.local && p.local.installed ? 'installed' : 'unavailable';
  if (!p.local || !p.local.installed) return 'get';
  // Productos cuyo programa declara otra numeración (UnityLink Studio): se compara
  // la fecha de instalación con la fecha de publicación de su última versión.
  if (p.versionCheck === 'date') return isOutdatedByDate(p) ? 'update' : 'installed';
  if (p.local.version && cmpVersion(p.latest.version, p.local.version) > 0) return 'update';
  return 'installed';
}

// Desactualizado si el programa instalado es claramente anterior a la última versión
// publicada (margen de 12 h entre compilación y publicación).
function isOutdatedByDate(p) {
  const inst = p.local && p.local.installedAt ? new Date(p.local.installedAt).getTime() : null;
  const pub = p.latest && p.latest.publishedAt ? new Date(p.latest.publishedAt).getTime() : null;
  if (!inst || !pub) return false;
  return pub - inst > 12 * 3600 * 1000;
}

// Versión que se muestra como instalada.
function localVersion(p) {
  if (p.versionCheck === 'date' && p.latest && !isOutdatedByDate(p)) return p.latest.version;
  return (p.local && p.local.version) || '—';
}

function products() {
  return (state.data && state.data.products) || [];
}

// ---------------------------------------------------------------- acceso
async function initLogin() {
  $('#login-version').textContent = `VERSIÓN ${state.info.version}`;
  $('#screen-login').hidden = false;
  $('#screen-app').hidden = true;
  setTimeout(() => $('#pw').focus(), 50);
}

$('#pw-toggle').addEventListener('click', () => {
  const input = $('#pw');
  const show = input.type === 'password';
  input.type = show ? 'text' : 'password';
  $('#pw-toggle').setAttribute('aria-pressed', String(show));
  $('#pw-toggle').setAttribute('aria-label', show ? 'Ocultar contraseña' : 'Mostrar contraseña');
});

$('#pw').addEventListener('input', () => {
  $('#pw-error').textContent = '';
  $('#pw-field').classList.remove('invalid');
});

$('#form-login').addEventListener('submit', async (e) => {
  e.preventDefault();
  const input = $('#pw');
  const pw = input.value;
  if (!pw) {
    $('#pw-error').textContent = 'Introduzca su contraseña.';
    $('#pw-field').classList.add('invalid');
    return;
  }
  const btn = $('#btn-login');
  btn.disabled = true;
  $('#btn-login-text').textContent = 'VERIFICANDO…';
  const res = await window.hub.login(pw);
  btn.disabled = false;
  $('#btn-login-text').textContent = 'ACCEDER';
  if (res.ok) {
    input.value = '';
    startApp();
    return;
  }
  const msg = {
    bad_password: 'La contraseña no es correcta.',
    offline: 'No hay conexión con el servidor. Compruebe su conexión a internet.',
    too_many: 'Demasiados intentos. Espere un momento e inténtelo de nuevo.',
    empty: 'Introduzca su contraseña.',
  }[res.error] || 'No se pudo verificar la contraseña. Inténtelo de nuevo.';
  $('#pw-error').textContent = msg;
  $('#pw-field').classList.add('invalid');
  input.select();
});

// ---------------------------------------------------------------- app
async function startApp() {
  $('#screen-login').hidden = true;
  $('#screen-app').hidden = false;
  state.prefs = await window.hub.getPrefs();
  $('#pref-version').textContent = `Versión ${state.info.version} · ${state.info.osLabel}`;
  renderAll();
  await refresh(true);
}

async function refresh(initial) {
  if (state.loading) return;
  state.loading = true;
  setStatus('busy');
  try {
    const data = await window.hub.refresh();
    if (data && data.error === 'unauthorized') { initLogin(); return; }
    state.data = data;
    if (initial && !state.notified) notifyUpdates();
    setStatus(data.errors && data.errors.length ? 'partial' : 'ok');
  } catch (e) {
    setStatus('error');
  } finally {
    state.loading = false;
    renderAll();
  }
}

// Al abrir el hub: aviso de cada versión nueva disponible (como en los plugins).
function notifyUpdates() {
  state.notified = true;
  const ups = products().filter((p) => status(p) === 'update');
  for (const p of ups) toast(`Nueva versión disponible: ${p.name} ${p.latest.version}. Tienes la ${localVersion(p)}.`);
}

function setStatus(kind) {
  const dot = $('#status-dot');
  dot.className = 'dot' + (kind === 'busy' ? ' busy' : kind === 'error' || kind === 'partial' ? ' warn' : '');
  const label = {
    busy: 'BUSCANDO…',
    ok: 'SINCRONIZADO',
    partial: 'SINCRONÍA PARCIAL',
    error: 'SIN CONEXIÓN',
  }[kind];
  $('#status-label').textContent = label;
  const checked = state.data && state.data.checkedAt;
  $('#status-text').textContent = `${checked ? `Comprobado hoy a las ${new Date(checked).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })}` : 'Comprobando versiones…'}\nHub ${state.info.version} · ${state.info.osLabel}`;
  $('#status-text').style.whiteSpace = 'pre-line';
}

// ---------------------------------------------------------------- render
const VIEWS = {
  library: { eyebrow: 'COLECCIÓN PRIVADA', title: 'Biblioteca' },
  updates: { eyebrow: 'MANTENIMIENTO', title: 'Actualizaciones' },
  downloads: { eyebrow: 'TRANSFERENCIAS', title: 'Descargas' },
  history: { eyebrow: 'REGISTRO', title: 'Historial de versiones' },
  prefs: { eyebrow: 'CONFIGURACIÓN', title: 'Preferencias' },
};

function renderAll() {
  const list = products();
  const updates = list.filter((p) => baseStatus(p) === 'update');
  const installed = list.filter((p) => ['installed', 'update'].includes(baseStatus(p)));
  const active = Object.values(state.progress).filter((x) => x.phase === 'download' || x.phase === 'install');

  const bu = $('#badge-updates');
  bu.hidden = !updates.length;
  bu.textContent = String(updates.length);
  const bd = $('#badge-downloads');
  bd.hidden = !active.length;
  bd.textContent = String(active.length);

  const v = VIEWS[state.view];
  $('#view-eyebrow').textContent = v.eyebrow;
  $('#view-title').textContent = v.title;
  const word = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  $('#view-sub').textContent = state.data
    ? `${word(list.length, 'producto', 'productos')} · ${word(installed.length, 'instalado', 'instalados')} · ${updates.length ? word(updates.length, 'actualización disponible', 'actualizaciones disponibles') : 'todo al día'}`
    : 'Comprobando versiones publicadas…';
  $('#search-box').hidden = state.view !== 'library';
  $('#btn-update-all').hidden = !(updates.length > 1 && ['library', 'updates'].includes(state.view));

  for (const k of Object.keys(VIEWS)) $(`#view-${k}`).hidden = k !== state.view;
  document.querySelectorAll('.nav').forEach((n) => n.classList.toggle('active', n.dataset.view === state.view));

  if (state.view === 'library') renderLibrary(updates);
  if (state.view === 'updates') renderUpdates(updates);
  if (state.view === 'downloads') renderDownloads();
  if (state.view === 'history') renderHistory();
}

function actionFor(p, size) {
  const s = status(p);
  const cls = size === 'md' ? 'btn-md' : 'btn-sm';
  if (s === 'busy') return progressBlock(p);
  if (s === 'update') return el('button', { class: `btn-gold ${cls}`, onclick: () => install(p), text: 'ACTUALIZAR' });
  if (s === 'get') return el('button', { class: `btn-ghost ${cls}`, onclick: () => install(p), text: 'INSTALAR' });
  if (s === 'installed') return el('span', { class: 'lbl state-ok' }, svg(ICON_CHECK), 'INSTALADO');
  return el('span', { class: 'lbl state-na', text: state.info.platform === 'darwin' ? 'NO DISPONIBLE EN MACOS' : 'NO DISPONIBLE EN WINDOWS' });
}

function progressBlock(p) {
  const pr = state.progress[p.id] || {};
  const installing = pr.phase === 'install';
  const pct = pr.total ? Math.min(100, Math.round((pr.received / pr.total) * 100)) : 0;
  const bar = el('div', { class: 'bar' + (installing || !pr.total ? ' indeterminate' : '') }, el('i', { style: installing || !pr.total ? '' : `width:${pct}%` }));
  return el('div', { class: 'progress' },
    el('div', { class: 'progress-top' },
      el('span', { class: 'lbl', text: installing ? 'INSTALANDO…' : `DESCARGANDO ${pct}%` }),
      installing ? '' : el('button', { class: 'x-btn', onclick: () => window.hub.cancel(p.id), text: 'Cancelar' })),
    bar);
}

function versionLabel(p) {
  if (p.local && p.local.installed) return `V ${localVersion(p)}`;
  if (p.latest) return `V ${p.latest.version}`;
  return '';
}

function renderLibrary(updates) {
  // Hero
  const hero = $('#hero');
  hero.replaceChildren();
  const first = updates[0];
  if (first) {
    hero.className = 'hero';
    hero.append(
      svg(HERO_WAVES),
      el('img', { class: 'hero-logo', src: img(first.logo), alt: first.name }),
      el('span', { class: 'hero-sep' }),
      el('div', { class: 'hero-text' },
        el('div', { class: 'lbl gold', style: 'display:inline-block;letter-spacing:2px', text: `ACTUALIZACIÓN DISPONIBLE · VERSIÓN ${first.latest.version}` }),
        el('div', { class: 'muted', text: `Instalada: ${localVersion(first)} · Publicada el ${fmtDate(first.latest.publishedAt)}` })),
      el('button', { class: 'link', onclick: () => showNotes(first, first.latest), text: 'Notas de la versión' }),
      status(first) === 'busy' ? el('div', { style: 'width:220px;position:relative' }, progressBlock(first)) : el('button', { class: 'btn-gold btn-md', onclick: () => install(first), text: 'ACTUALIZAR' })
    );
  } else {
    hero.className = 'hero calm';
    const loading = !state.data;
    hero.append(
      svg(HERO_WAVES),
      el('img', { class: 'hero-np', src: '../../assets/brand/np-logo.png', alt: '' }),
      el('span', { class: 'hero-sep' }),
      el('div', { class: 'hero-text' },
        el('div', { class: 'lbl gold', style: 'display:inline-block;letter-spacing:2px', text: loading ? 'SINCRONIZANDO' : 'TODO ESTÁ AL DÍA' }),
        el('div', { class: 'muted', text: loading ? 'Consultando las versiones publicadas de cada producto…' : 'Todos los productos instalados tienen su versión más reciente.' }))
    );
  }

  // Tarjetas
  const grid = $('#grid');
  grid.replaceChildren();
  const q = state.query.trim().toLowerCase();
  const list = products().filter((p) => !q || `${p.name} ${p.description} ${p.kind}`.toLowerCase().includes(q));
  if (!list.length && state.data) {
    grid.append(el('div', { class: 'empty', style: 'grid-column: 1 / -1' }, el('div', { class: 'lbl', text: 'SIN RESULTADOS' }), el('div', { text: 'No hay productos que coincidan con la búsqueda.' })));
    return;
  }
  for (const p of list) {
    grid.append(el('article', { class: 'card' },
      el('div', { class: 'card-art' },
        p.screenshot ? el('img', { src: img(p.screenshot), alt: '' }) : '',
        el('div', { class: 'shade' }),
        el('span', { class: 'lbl tag', text: p.kind }),
        p.isNew ? el('span', { class: 'lbl tag tag-new', text: 'NUEVO' }) : ''),
      el('div', { class: 'card-body' },
        el('div', { class: 'logo-slot' }, p.logo ? el('img', { class: 'card-logo', src: img(p.logo), alt: p.name, style: `height:${p.logoHeight || 20}px` }) : el('div', { class: 'card-name', text: p.name })),
        el('div', { class: 'card-desc', text: p.description }),
        el('div', { class: 'card-foot' },
          status(p) === 'busy' ? '' : el('span', { class: 'lbl ver-lbl', text: versionLabel(p) }),
          status(p) === 'busy' ? '' : el('span', { class: 'spacer' }),
          actionFor(p)))));
  }
}

function row(p, right, sub) {
  return el('div', { class: 'row' },
    p.logo ? el('img', { class: 'row-logo', src: img(p.logo), alt: p.name, style: `height:${Math.round((p.logoHeight || 20) * 0.85)}px` }) : el('div', { class: 'card-name row-logo', text: p.name }),
    el('div', { class: 'row-main' }, el('div', { class: 'pref-title', text: p.name }), el('div', { class: 'muted small', text: sub })),
    right);
}

function empty(title, text) {
  return el('div', { class: 'empty' }, el('div', { class: 'lbl', text: title }), el('div', { text }));
}

function renderUpdates(updates) {
  const box = $('#list-updates');
  box.replaceChildren();
  if (!updates.length) { box.append(empty('TODO ESTÁ AL DÍA', 'No hay actualizaciones pendientes.')); return; }
  for (const p of updates) {
    box.append(row(p,
      el('div', { style: 'display:flex;align-items:center;gap:12px;min-width:240px;justify-content:flex-end' },
        el('button', { class: 'x-btn', onclick: () => showNotes(p, p.latest), text: 'Notas de la versión' }),
        actionFor(p, 'md')),
      `Instalada: ${localVersion(p)} · Disponible: ${p.latest.version} · ${fmtSize(p.latest.asset.size)}`));
  }
}

function renderDownloads() {
  const box = $('#list-downloads');
  box.replaceChildren();
  const ids = Object.keys(state.progress);
  if (!ids.length) { box.append(empty('SIN DESCARGAS', 'Las descargas e instalaciones de esta sesión aparecerán aquí.')); return; }
  for (const id of ids) {
    const p = products().find((x) => x.id === id);
    if (!p) continue;
    const pr = state.progress[id];
    let right;
    if (pr.phase === 'download' || pr.phase === 'install') right = el('div', { style: 'width:260px' }, progressBlock(p));
    else if (pr.phase === 'done') right = el('span', { class: 'lbl state-ok' }, svg(ICON_CHECK), 'COMPLETADO');
    else if (pr.phase === 'cancelled') right = el('span', { class: 'lbl state-na', text: 'CANCELADO' });
    else right = el('span', { class: 'lbl state-na', style: 'color:#e58a7a', text: 'ERROR' });
    box.append(row(p, right, p.latest ? `${p.latest.asset.name} · ${fmtSize(p.latest.asset.size)}` : ''));
  }
}

function renderHistory() {
  const box = $('#list-history');
  box.replaceChildren();
  for (const p of products()) {
    const versions = el('div', { class: 'hist-versions' });
    if (!p.history.length) versions.append(el('span', { class: 'muted small', text: 'Sin versiones publicadas para esta plataforma.' }));
    for (const h of p.history) {
      const current = p.local && p.local.installed && cmpVersion(h.version, localVersion(p)) === 0;
      versions.append(el('button', {
        class: 'chip' + (current ? ' current' : ''),
        title: current ? 'Versión instalada' : `Publicada el ${fmtDate(h.publishedAt)}`,
        onclick: () => showNotes(p, h),
        text: `V ${h.version} · ${fmtDate(h.publishedAt)}`,
      }));
    }
    box.append(el('div', { class: 'hist' },
      el('div', { class: 'hist-head' },
        p.logo ? el('img', { class: 'row-logo', src: img(p.logo), alt: p.name, style: `height:${Math.round((p.logoHeight || 20) * 0.85)}px` }) : el('div', { class: 'card-name', text: p.name }),
        el('div', { class: 'muted small', text: p.local && p.local.installed ? `Instalada: ${localVersion(p)}` : 'No instalado' })),
      versions));
  }
}

// ---------------------------------------------------------------- acciones
async function install(p) {
  if (!p.latest) return;
  state.progress[p.id] = { phase: 'download', received: 0, total: p.latest.asset.size };
  renderAll();
  const res = await window.hub.install(p.id, p.latest.asset, p.latest.version);
  if (res.ok) {
    toast(`${p.name} ${p.latest.version} se instaló correctamente.`);
    await refresh(false);
  } else if (res.error === 'uac_cancelled') {
    toast(`Instalación de ${p.name} cancelada: no se concedieron permisos de administrador.`, true);
  } else if (res.error !== 'cancelled' && res.error !== 'busy') {
    toast(`No se pudo instalar ${p.name}. ${res.error}`, true);
  }
  renderAll();
}

async function updateAll() {
  const list = products().filter((p) => status(p) === 'update');
  for (const p of list) await install(p); // uno tras otro: cada instalador pide permisos
}

function showNotes(p, rel) {
  $('#modal-eyebrow').textContent = 'NOTAS DE LA VERSIÓN';
  $('#modal-title').textContent = `${p.name} ${rel.version}`;
  $('#modal-meta').textContent = `Publicada el ${fmtDate(rel.publishedAt, true)}`;
  $('#modal-body').textContent = (rel.notes || '').trim() || 'Esta versión no incluye notas.';
  $('#modal-github').onclick = () => window.hub.open(rel.url);
  $('#modal').hidden = false;
  $('#modal-close').focus();
}

$('#modal-close').addEventListener('click', () => { $('#modal').hidden = true; });
$('#modal').addEventListener('click', (e) => { if (e.target.id === 'modal') $('#modal').hidden = true; });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') $('#modal').hidden = true; });

document.querySelectorAll('.nav').forEach((n) => n.addEventListener('click', () => {
  state.view = n.dataset.view;
  renderAll();
}));
$('#q').addEventListener('input', (e) => { state.query = e.target.value; renderAll(); });
$('#btn-refresh').addEventListener('click', () => refresh(false));
$('#btn-update-all').addEventListener('click', updateAll);
$('#btn-open-downloads').addEventListener('click', () => window.hub.openDownloads());
$('#btn-check-self').addEventListener('click', async () => {
  const r = await window.hub.checkSelfUpdate();
  if (r.state === 'dev') toast('La búsqueda de actualizaciones del hub solo funciona en la versión instalada.');
  else toast('Buscando una nueva versión de Peace Audio Hub…');
});
$('#btn-selfupdate').addEventListener('click', () => window.hub.installSelfUpdate());
$('#btn-selfdownload').addEventListener('click', () => window.hub.downloadSelfUpdate());

window.hub.onProgress((d) => {
  state.progress[d.id] = { ...(state.progress[d.id] || {}), ...d };
  renderAll();
});

window.hub.onSelfUpdate((d) => {
  const box = $('#selfupdate');
  const btnInstall = $('#btn-selfupdate');
  const btnDownload = $('#btn-selfdownload');
  btnInstall.hidden = true;
  btnDownload.hidden = true;
  if (d.state === 'available' || d.state === 'downloading') {
    box.hidden = false;
    $('#selfupdate-text').textContent = d.state === 'available' ? `Descargando la versión ${d.version}…` : `Descargando… ${d.percent || 0}%`;
  } else if (d.state === 'manual') {
    box.hidden = false;
    $('#selfupdate-text').textContent = `Ya está disponible la versión ${d.version}. Descarga el instalador e instálalo encima de la actual.`;
    btnDownload.hidden = false;
  } else if (d.state === 'ready') {
    box.hidden = false;
    $('#selfupdate-text').textContent = `La versión ${d.version} está lista para instalarse.`;
    btnInstall.hidden = false;
  } else if (d.state === 'none') {
    box.hidden = true;
  }
});

// ---------------------------------------------------------------- inicio
(async function boot() {
  state.info = await window.hub.getState();
  if (state.info.platform === 'darwin') document.body.classList.add('mac');
  if (state.info.authorized) startApp();
  else initLogin();
})();
