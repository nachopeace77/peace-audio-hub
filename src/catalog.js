'use strict';
// Catálogo de productos y versiones publicadas en GitHub.
//
// 1. La lista de productos sale de catalog.json. El hub descarga la copia más
//    reciente del repositorio (rama main), así se pueden añadir productos nuevos
//    sin compilar otro hub. Si no hay conexión, usa la copia incluida.
// 2. Para cada producto consulta las versiones (Releases) de su repositorio de
//    instaladores y elige la más reciente que tenga el instalador de esta
//    plataforma. Usa ETag: las consultas repetidas no gastan el límite de GitHub.

const path = require('path');
const fs = require('fs');
const { app, net } = require('electron');
const store = require('./store');

const REMOTE_CATALOG =
  'https://raw.githubusercontent.com/nachopeace77/peace-audio-hub/main/catalog.json';
const API = 'https://api.github.com/repos/';
const CACHE_FILE = 'releases-cache.json';

function platformKey() {
  if (process.platform === 'darwin') return process.arch === 'arm64' ? 'mac' : 'macIntel';
  return 'win';
}

function bundledCatalog() {
  const p = path.join(app.getAppPath(), 'catalog.json');
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

async function loadCatalog() {
  const local = bundledCatalog();
  try {
    const res = await net.fetch(REMOTE_CATALOG, { cache: 'no-store' });
    if (res.ok) {
      const remote = await res.json();
      if (remote && Array.isArray(remote.products) && remote.products.length) {
        return mergeCatalog(local, remote);
      }
    }
  } catch { /* sin conexión: copia incluida */ }
  return local;
}

// Los productos nuevos del catálogo remoto que no traen imágenes locales
// usan sus imágenes remotas (https) o se muestran solo con el nombre.
function mergeCatalog(local, remote) {
  const localById = new Map(local.products.map((p) => [p.id, p]));
  const products = remote.products.map((p) => {
    const l = localById.get(p.id);
    const out = { ...p };
    for (const k of ['logo', 'screenshot']) {
      const v = p[k];
      const isLocalPath = v && !/^https:\/\//.test(v);
      if (isLocalPath && !fs.existsSync(path.join(app.getAppPath(), v))) {
        out[k] = l ? l[k] : '';
      }
    }
    return out;
  });
  return { ...remote, products };
}

async function fetchReleases(repo, cache) {
  const entry = cache[repo];
  const headers = { accept: 'application/vnd.github+json', 'user-agent': 'PeaceAudioHub' };
  if (entry && entry.etag) headers['if-none-match'] = entry.etag;
  const res = await net.fetch(`${API}${repo}/releases?per_page=15`, { headers });
  if (res.status === 304 && entry) return entry.data;
  if (!res.ok) {
    if (entry) return entry.data; // límite alcanzado o sin red: usar lo último conocido
    throw new Error(`GitHub ${res.status}`);
  }
  const data = (await res.json()).map((r) => ({
    tag: r.tag_name,
    name: r.name,
    body: r.body || '',
    draft: r.draft,
    prerelease: r.prerelease,
    publishedAt: r.published_at,
    url: r.html_url,
    assets: (r.assets || []).map((a) => ({
      name: a.name,
      size: a.size,
      url: a.browser_download_url,
    })),
  }));
  cache[repo] = { etag: res.headers.get('etag'), data, at: Date.now() };
  return data;
}

function cleanVersion(tag) {
  return String(tag || '').replace(/^[^\d]*/, '');
}

function assetPattern(product) {
  const a = product.assets || {};
  const key = platformKey();
  if (key === 'macIntel') return a.macIntel || a.mac || null;
  return a[key] || null;
}

function pickRelease(product, releases) {
  const pattern = assetPattern(product);
  if (!pattern) return null;
  const re = new RegExp(pattern, 'i');
  const usable = releases.filter((r) => !r.draft && !r.prerelease);
  for (const r of usable) {
    const asset = r.assets.find((a) => re.test(a.name));
    if (asset) {
      return {
        version: cleanVersion(r.tag),
        tag: r.tag,
        publishedAt: r.publishedAt,
        notes: r.body,
        url: r.url,
        asset,
      };
    }
  }
  return null;
}

// Historial: versiones anteriores que también tienen instalador para esta plataforma.
function history(product, releases) {
  const pattern = assetPattern(product);
  if (!pattern) return [];
  const re = new RegExp(pattern, 'i');
  return releases
    .filter((r) => !r.draft && !r.prerelease && r.assets.some((a) => re.test(a.name)))
    .slice(0, 10)
    .map((r) => ({ version: cleanVersion(r.tag), publishedAt: r.publishedAt, notes: r.body, url: r.url }));
}

async function refresh() {
  const catalog = await loadCatalog();
  const cache = store.readJson(CACHE_FILE, {});
  const repos = [...new Set(catalog.products.map((p) => p.repo))];
  const byRepo = {};
  const errors = [];
  await Promise.all(
    repos.map(async (repo) => {
      try {
        byRepo[repo] = await fetchReleases(repo, cache);
      } catch (e) {
        errors.push({ repo, error: String(e.message || e) });
        byRepo[repo] = [];
      }
    })
  );
  store.writeJson(CACHE_FILE, cache);
  const products = catalog.products.map((p) => {
    const rel = byRepo[p.repo] || [];
    return { ...p, latest: pickRelease(p, rel), history: history(p, rel) };
  });
  return { products, errors, checkedAt: new Date().toISOString(), platform: platformKey() };
}

module.exports = { refresh, cleanVersion };
