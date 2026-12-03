import './fonts.css';
import './styles.css';

import * as A from 'astronomy-engine';
import { azAlt, clamp, frames, grahas, mod, sunAlt, type Frames, type GrahaPos } from './astro/core';
import { panchang, VARAS, zoned } from './astro/panchang';
import { NAKSHATRAS, PLACES } from './content';
import { basisFromAzAlt, makeView, unproject, type View } from './render/camera';
import { Renderer, selectionVector } from './render/renderer';
import { startCamera, stopCamera } from './sensors/camera';
import { createOrientation } from './sensors/orientation';
import { loadSky, type Sky } from './sky-data';
import { changed, save, state as st, type Layers, type ViewMode } from './state';
import { aboutHtml, esc, fmtTime, panchangHtml, placesHtml, plusHtml, selectionHtml, timeHtml } from './ui/info';
import { buildIndex, search, type Entry } from './ui/search';

const VERSION = '0.1.1';
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>('sky');
const video = $<HTMLVideoElement>('cam');
const sheet = $('sheet'), sheetBody = $('sheetBody');
const toastEl = $('toast');

let toastTimer = 0;
function toast(msg: string, ms = 3200) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl.classList.remove('show'), ms);
}

let sky: Sky;
let renderer: Renderer;
let index: Entry[] = [];
let F: Frames;
let G: GrahaPos[] = [];
let gT = 0, gPlace = '';
let view: View;
let dirty = true;
let sheetKind: string | null = null;
const orientation = createOrientation();

async function boot() {
  try {
    sky = await loadSky();
  } catch {
    $('panLine').textContent = 'The star catalogue did not load. Check your connection and reload.';
    return;
  }
  renderer = new Renderer(canvas, sky);
  index = buildIndex(sky);
  resize();
  window.addEventListener('resize', resize);
  wire();
  syncUi();
  const hash = decodeURIComponent(location.hash.slice(1));
  if (hash) {
    const hit = search(index, hash, 1)[0];
    if (hit) select(hit.sel, true);
  }
  requestAnimationFrame(loop);
  if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register('sw.js').catch(() => undefined);
}

function resize() {
  renderer.resize(window.innerWidth, window.innerHeight);
  dirty = true;
}

// ---------- time ----------
const RATES = [1, 60, 600, 3600, 86400, -3600, 0];
let lastFrame = performance.now(), lastSecond = 0;

function compute() {
  F = frames(new Date(st.t), st.place.lat, st.place.lon);
  const key = `${st.place.lat},${st.place.lon}`;
  if (Math.abs(st.t - gT) > 20_000 || key !== gPlace) {
    G = grahas(F);
    gT = st.t; gPlace = key;
  }
}

function currentView(): View {
  const w = window.innerWidth, h = window.innerHeight;
  const b = st.sensor ? orientation.basis() : null;
  if (b) {
    // horizontal fov from the camera's vertical fov when the camera fills the screen
    // camera fov setting is for the longer side of the camera frame, which fills the screen
    const fovH = st.camera ? st.cameraFov : st.fov;
    const v = makeView(b, clamp(fovH, 10, 150), w, h, st.camera ? 'gnomonic' : 'stereo');
    const aa = azAlt(b.f);
    st.az = aa.az; st.alt = aa.alt;
    return v;
  }
  return makeView(basisFromAzAlt(st.az, st.alt), st.fov, w, h, 'stereo');
}

function loop(now: number) {
  const dt = Math.min(now - lastFrame, 250);
  lastFrame = now;
  if (st.live) st.t = Date.now();
  else if (st.rate) { st.t += dt * st.rate; dirty = true; }
  if (fly) stepFly(now);
  const secondTick = Math.floor(now / 1000) !== lastSecond;
  if (secondTick) { lastSecond = Math.floor(now / 1000); updateReadout(); }
  if (dirty || st.sensor || (st.live && secondTick)) {
    compute();
    view = currentView();
    renderer.draw(st, F, G, sunAlt(F), view);
    dirty = false;
  }
  requestAnimationFrame(loop);
}

function updateReadout() {
  if (!F) compute();
  const tz = st.place.tz;
  const date = new Intl.DateTimeFormat('en-IN', { timeZone: tz, weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(st.t);
  $('clock').textContent = `${date} · ${fmtTime(st.t, tz)}`;
  $('livePill').hidden = !st.live;
  $('rateTxt').textContent = st.live ? '' : st.rate === 0 ? 'paused' : st.rate === 1 ? '' : `${st.rate > 0 ? '' : '−'}${rateLabel(Math.abs(st.rate))}/s`;
  const p = panchang(st.t, st.place.lat, st.place.lon, tz);
  const n = NAKSHATRAS[p.nakshatra];
  $('panLine').innerHTML = '';
  $('panLine').append(`${p.paksha} ${p.tithiName} · ${VARAS[p.vara][0]} · Chandra in ${n.name} `, Object.assign(document.createElement('span'), { className: 'dev', textContent: n.dev }));
  if (sheetKind === 'panchang' && !sheet.hidden) sheetBody.innerHTML = panchangHtml(st, G);
}
const rateLabel = (r: number) => (r >= 86400 ? `${r / 86400}d` : r >= 3600 ? `${r / 3600}h` : r >= 60 ? `${r / 60}m` : `${r}s`);

function setTime(t: number, live = false) {
  st.t = t; st.live = live;
  if (live) st.rate = 1;
  gT = -Infinity;
  dirty = true;
  updateReadout();
  syncUi();
}

// ---------- selection and fly-to ----------
let fly: { a0: number; e0: number; a1: number; e1: number; t0: number; f0: number; f1: number } | null = null;
function stepFly(now: number) {
  const k = clamp((now - fly!.t0) / 700, 0, 1), e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
  const da = mod(fly!.a1 - fly!.a0 + 180, 360) - 180;
  st.az = mod(fly!.a0 + da * e, 360);
  st.alt = fly!.e0 + (fly!.e1 - fly!.e0) * e;
  st.fov = fly!.f0 + (fly!.f1 - fly!.f0) * e;
  dirty = true;
  if (k >= 1) fly = null;
}

function select(sel: typeof st.sel, center = false) {
  st.sel = sel;
  dirty = true;
  if (!sel) { closeSheet(); return; }
  compute();
  G = grahas(F); gT = st.t;
  const v = selectionVector(sel, F, G, sky);
  if (v && center && !st.sensor) {
    const { az, alt } = azAlt(v);
    if (alt < -3 && st.L.ground) toast('Below the horizon right now. Turn the ground off or change the time to see it.');
    fly = { a0: st.az, e0: st.alt, a1: az, e1: clamp(alt, -20, 85), t0: performance.now(), f0: st.fov, f1: Math.min(st.fov, sel.kind === 'rashi' || sel.kind === 'constellation' ? 70 : 60) };
  } else if (v && st.sensor) {
    toast('Follow the arrow to find it.');
  }
  openSheet('sel', selectionHtml(sel, st, F, G, sky));
  history.replaceState(null, '', '#' + encodeURIComponent(sel.kind === 'star' ? String(sky.names[sel.hip]?.[0] || sel.hip) : sel.id));
}

// ---------- sheet ----------
function openSheet(kind: string, html: string) {
  sheetKind = kind;
  sheetBody.innerHTML = html;
  sheet.hidden = false;
  sheet.scrollTop = 0;
}
function closeSheet() {
  sheet.hidden = true;
  sheetKind = null;
  if (st.sel) { st.sel = null; dirty = true; history.replaceState(null, '', location.pathname + location.search); }
}

// ---------- layers & UI sync ----------
const LAYER_LABELS: [keyof Layers, string, string, ViewMode | 'any'][] = [
  ['nak', 'Nakshatra', 'The 27 lunar mansions', 'vedic'], ['rashi', 'Rashi', 'The 12 signs on the ecliptic', 'any'],
  ['asterisms', 'Taras', 'Nakshatra star patterns, Saptarishi', 'vedic'], ['constellations', 'Constellations', 'The 88 Western figures', 'western'],
  ['graha', 'Graha', 'Sun, Moon, planets, Rahu, Ketu', 'any'], ['mw', 'Akasha Ganga', 'The Milky Way', 'any'],
  ['dik', 'Dik', 'The eight directions', 'any'], ['ground', 'Bhumi', 'The ground and horizon', 'any'],
  ['atm', 'Daylight', 'Sky brightens with the Sun', 'any'], ['labels', 'Labels', 'Names in the sky', 'any'],
  ['grid', 'Grid', 'Altitude and azimuth lines', 'any'], ['night', 'Night red', 'Keeps your night vision', 'any'],
];
const visibleLayer = (m: ViewMode | 'any') => m === 'any' || st.mode === 'both' || m === st.mode;
function layersHtml() {
  return `<header class="sh-head"><p class="kind">Show in the sky</p><h2>Layers <span class="dev">स्तर</span></h2></header><div class="lgrid">${LAYER_LABELS.filter((l) => visibleLayer(l[3]))
    .map(([k, t, d]) => `<button data-layer="${k}" aria-pressed="${st.L[k]}"><b>${t}</b><span>${d}</span></button>`).join('')}</div>`;
}
function syncUi() {
  $('placeName').textContent = st.place.name;
  document.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.mode === st.mode)));
  if (sheetKind === 'layers' && !sheet.hidden) sheetBody.innerHTML = layersHtml();
  document.body.classList.toggle('night', st.L.night);
  $('sensorBtn').setAttribute('aria-pressed', String(st.sensor));
  $('cameraBtn').setAttribute('aria-pressed', String(st.camera));
  $('arBar').hidden = !st.camera;
  $<HTMLInputElement>('camFov').value = String(st.cameraFov);
  $('nowBtn').classList.toggle('live', st.live);
  $('speedBtn').textContent = st.live ? '▶ 1×' : st.rate === 0 ? '❚❚' : `▶ ${st.rate < 0 ? '−' : ''}${rateLabel(Math.abs(st.rate))}/s`;
  changed();
}

// ---------- sensors ----------
async function setSensor(on: boolean) {
  if (on === st.sensor) return;
  if (on) {
    const r = await orientation.start();
    if (r !== 'ok') {
      toast(r === 'denied' ? 'Motion access was not allowed. You can allow it in your browser settings.' : 'This device has no motion sensors. Drag to look around instead.');
      return;
    }
    st.sensor = true;
    setTimeout(() => {
      if (!st.sensor) return;
      if (!orientation.basis()) toast('No motion data yet. On a computer, drag to look around.');
      else if (!orientation.absolute) toast('Compass not available: directions may drift.');
    }, 1500);
  } else {
    orientation.stop();
    st.sensor = false;
    if (st.camera) await setCamera(false);
  }
  dirty = true;
  syncUi();
}
async function setCamera(on: boolean) {
  if (on) {
    await setSensor(true);
    if (!st.sensor) return;
    const r = await startCamera(video);
    if (r !== 'ok') { toast(r === 'denied' ? 'Camera access was not allowed.' : 'No camera available.'); return; }
    st.camera = true;
    document.body.classList.add('camera');
  } else {
    stopCamera(video);
    st.camera = false;
    document.body.classList.remove('camera');
  }
  dirty = true;
  syncUi();
}

// ---------- events ----------
function wire() {
  // pointer: drag to look, pinch to zoom, tap to select
  const pts = new Map<number, { x: number; y: number }>();
  let down: { x: number; y: number; t: number; moved: boolean } | null = null;
  let pinch0 = 0, fov0 = 0;
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 1) down = { x: e.clientX, y: e.clientY, t: performance.now(), moved: false };
    if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); fov0 = st.fov; }
    canvas.classList.add('drag');
    fly = null;
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = pts.get(e.pointerId);
    if (!p) return;
    const nx = e.clientX, ny = e.clientY;
    if (pts.size === 2) {
      pts.set(e.pointerId, { x: nx, y: ny });
      const [a, b] = [...pts.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch0 > 0 && !st.camera) { st.fov = clamp((fov0 * pinch0) / d, 3, 170); dirty = true; }
      if (down) down.moved = true;
      return;
    }
    if (down && Math.hypot(nx - down.x, ny - down.y) > 6) down.moved = true;
    if (!st.sensor && view) {
      // keep the grabbed point under the finger
      const a0 = azAlt(unproject(view, p.x, p.y)), a1 = azAlt(unproject(view, nx, ny));
      st.az = mod(st.az - (a1.az - a0.az), 360);
      st.alt = clamp(st.alt - (a1.alt - a0.alt), -60, 89.9);
      dirty = true;
      view = currentView();
    }
    pts.set(e.pointerId, { x: nx, y: ny });
  });
  const up = (e: PointerEvent) => {
    pts.delete(e.pointerId);
    if (pts.size === 0) canvas.classList.remove('drag');
    if (down && !down.moved && e.type === 'pointerup' && performance.now() - down.t < 600) {
      const sel = renderer.hitTest(e.clientX, e.clientY);
      if (sel) select(sel);
      else if (!sheet.hidden) closeSheet();
    }
    if (pts.size === 0) down = null;
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (st.camera) return;
    st.fov = clamp(st.fov * Math.exp(e.deltaY * 0.0012), 3, 170);
    dirty = true;
  }, { passive: false });
  window.addEventListener('keydown', (e) => {
    if ((e.target as HTMLElement).tagName === 'INPUT') { if (e.key === 'Escape') (e.target as HTMLElement).blur(); return; }
    const step = st.fov / 12;
    if (e.key === 'ArrowLeft') st.az = mod(st.az - step, 360);
    else if (e.key === 'ArrowRight') st.az = mod(st.az + step, 360);
    else if (e.key === 'ArrowUp') st.alt = clamp(st.alt + step, -60, 89.9);
    else if (e.key === 'ArrowDown') st.alt = clamp(st.alt - step, -60, 89.9);
    else if (e.key === '+' || e.key === '=') st.fov = clamp(st.fov / 1.2, 3, 170);
    else if (e.key === '-') st.fov = clamp(st.fov * 1.2, 3, 170);
    else if (e.key === 'Escape') closeSheet();
    else if (e.key === '/') { e.preventDefault(); $('q').focus(); }
    else return;
    dirty = true;
  });

  // search
  const q = $<HTMLInputElement>('q'), results = $('results');
  let hits: Entry[] = [];
  const render = () => {
    hits = search(index, q.value);
    results.hidden = !hits.length;
    results.innerHTML = hits.map((h, i) => `<button role="option" data-i="${i}"><b>${esc(h.label)}</b>${h.dev ? ` <span class="dev">${esc(h.dev)}</span>` : ''}<span>${esc(h.sub)}</span></button>`).join('');
  };
  q.addEventListener('input', render);
  q.addEventListener('keydown', (e) => { if (e.key === 'Enter' && hits[0]) { select(hits[0].sel, true); q.value = ''; render(); q.blur(); } });
  results.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-i]');
    if (!b) return;
    select(hits[+b.dataset.i!].sel, true);
    q.value = ''; render(); q.blur();
  });
  q.addEventListener('blur', () => setTimeout(() => (results.hidden = true), 150));
  q.addEventListener('focus', render);

  // top bar and dock
  $('placeBtn').addEventListener('click', () => openSheet('place', placesHtml(st)));
  $('aboutBtn').addEventListener('click', () => openSheet('about', aboutHtml(VERSION)));
  $('readout').addEventListener('click', () => openSheet('panchang', panchangHtml(st, G)));
  $('panBtn').addEventListener('click', () => openSheet('panchang', panchangHtml(st, G)));
  $('plusBtn').addEventListener('click', () => openSheet('plus', plusHtml()));
  $('sheetClose').addEventListener('click', closeSheet);
  $('sensorBtn').addEventListener('click', () => setSensor(!st.sensor));
  $('cameraBtn').addEventListener('click', () => setCamera(!st.camera));
  $<HTMLInputElement>('camFov').addEventListener('input', (e) => { st.cameraFov = +(e.target as HTMLInputElement).value; save(); dirty = true; });
  document.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((b) => b.addEventListener('click', () => { st.mode = b.dataset.mode as ViewMode; save(); dirty = true; syncUi(); if (st.sel) select(st.sel); }));
  $('layersBtn').addEventListener('click', () => openSheet('layers', layersHtml()));
  document.querySelectorAll<HTMLButtonElement>('[data-jump]').forEach((b) => b.addEventListener('click', () => setTime(st.t + +b.dataset.jump! * 1000)));
  $('nowBtn').addEventListener('click', () => setTime(Date.now(), true));
  $('clock').parentElement!.addEventListener('dblclick', () => openSheet('time', timeHtml(st)));
  $('speedBtn').addEventListener('click', () => {
    const cur = st.live ? 1 : st.rate;
    const next = RATES[(RATES.indexOf(cur) + 1) % RATES.length];
    st.live = false; st.rate = next;
    dirty = true; updateReadout(); syncUi();
  });
  $('speedBtn').addEventListener('contextmenu', (e) => { e.preventDefault(); openSheet('time', timeHtml(st)); });

  // sheet actions (delegated)
  sheetBody.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const lb = t.closest<HTMLButtonElement>('[data-layer]');
    if (lb) {
      const k = lb.dataset.layer as keyof Layers;
      st.L[k] = !st.L[k];
      save(); dirty = true; syncUi();
      return;
    }
    const pl = t.closest<HTMLButtonElement>('[data-place]');
    if (pl) { setPlace(PLACES[+pl.dataset.place!]); closeSheet(); return; }
    if (t.closest('#geoBtn')) { locate(); return; }
    const j = t.closest<HTMLButtonElement>('[data-jump-to]');
    if (j) {
      const what = j.dataset.jumpTo;
      if (what === 'now') setTime(Date.now(), true);
      else {
        const r = A.SearchRiseSet(A.Body.Sun, new A.Observer(st.place.lat, st.place.lon, 0), what === 'sunrise' ? 1 : -1, A.MakeTime(new Date(st.t)), 2);
        if (r) setTime(r.date.getTime());
      }
      closeSheet();
    }
  });
  sheetBody.addEventListener('submit', (e) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const data = new FormData(form);
    if (form.id === 'manualPlace') {
      const lat = parseFloat(String(data.get('lat'))), lon = parseFloat(String(data.get('lon')));
      if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180)) { toast('Latitude must be between −90 and 90, longitude between −180 and 180.'); return; }
      setPlace({ name: `${lat.toFixed(2)}°, ${lon.toFixed(2)}°`, lat, lon, note: '', tz: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata' });
      closeSheet();
    } else if (form.id === 'timeForm') {
      const [d, t] = String(data.get('dt')).split('T');
      const [y, mo, da] = d.split('-').map(Number), [h, mi] = t.split(':').map(Number);
      const off = zoned(st.t, st.place.tz).offsetMs;
      setTime(Date.UTC(y, mo - 1, da, h, mi) - off);
      closeSheet();
    }
  });
  // swipe the sheet down to close
  let sy = 0;
  sheet.addEventListener('touchstart', (e) => { sy = e.touches[0].clientY; }, { passive: true });
  sheet.addEventListener('touchend', (e) => { if (e.changedTouches[0].clientY - sy > 80 && sheet.scrollTop <= 0) closeSheet(); }, { passive: true });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && st.live) { st.t = Date.now(); dirty = true; } });
}

function setPlace(p: typeof st.place) {
  st.place = p;
  save();
  gT = -Infinity;
  dirty = true;
  updateReadout();
  syncUi();
}

function locate() {
  if (!navigator.geolocation) { toast('Location is not available on this device.'); return; }
  toast('Finding your location…');
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      // rounded to about 1 km: plenty for the sky, and kept only on this device
      const lat = Math.round(pos.coords.latitude * 100) / 100, lon = Math.round(pos.coords.longitude * 100) / 100;
      setPlace({ name: 'My location', lat, lon, note: '', tz: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata' });
      closeSheet();
      toast(`Sky for ${lat.toFixed(2)}°, ${lon.toFixed(2)}°`);
    },
    () => toast('Location was not shared. Pick a place from the list instead.'),
    { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 },
  );
}

boot();
