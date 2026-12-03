// Draws the sky onto a 2D canvas and records tappable objects.
import { clamp, DEG, eclVec, enu, mod, mul, type Frames, type GrahaPos, type Mat3, type Vec3 } from '../astro/core';
import { NAK_SPAN } from '../astro/panchang';
import { DIK, GRAHAS, NAKSHATRAS, RASHIS, SPECIAL, ZODIAC_GLYPH, ZODIAC_WEST, type Asterism } from '../content';
import type { Selection, State } from '../state';
import { bvColor, starName, type Sky } from '../sky-data';
import { degPerPx, projectCam, projectEnu, viewMatrix, type View } from './camera';

export interface Hit { x: number; y: number; r: number; sel: NonNullable<Selection>; pri: number }

const GOLD = '201,168,76';
const PALE = '245,236,218';
const WEST = '150,190,255';
const P = new Float64Array(2), Q = new Float64Array(2);

type Key = [number, [number, number, number], [number, number, number]];
// sun altitude -> zenith colour, horizon colour
const SKY: Key[] = [
  [-90, [3, 4, 10], [8, 10, 22]], [-18, [3, 4, 10], [10, 13, 28]], [-12, [6, 9, 24], [24, 30, 60]],
  [-6, [14, 24, 56], [110, 80, 90]], [-2, [24, 44, 92], [200, 120, 80]], [3, [40, 86, 160], [170, 190, 210]], [15, [44, 104, 184], [150, 195, 232]], [90, [40, 100, 185], [140, 190, 230]],
];
function skyColors(s: number) {
  for (let i = 1; i < SKY.length; i++) {
    if (s <= SKY[i][0]) {
      const [a0, z0, h0] = SKY[i - 1], [a1, z1, h1] = SKY[i];
      const t = (s - a0) / (a1 - a0);
      const mix = (p: number[], q: number[]) => p.map((x, k) => Math.round(x + (q[k] - x) * t));
      return [mix(z0, z1), mix(h0, h1)];
    }
  }
  return [SKY[SKY.length - 1][1], SKY[SKY.length - 1][2]];
}

export class Renderer {
  ctx: CanvasRenderingContext2D;
  dpr = 1;
  hits: Hit[] = [];
  private boxes: number[] = [];
  private sprite: HTMLCanvasElement;
  private eclRing: Vec3[] = [];

  constructor(public canvas: HTMLCanvasElement, public sky: Sky) {
    this.ctx = canvas.getContext('2d', { alpha: true })!;
    this.sprite = document.createElement('canvas');
    this.sprite.width = this.sprite.height = 64;
    const g = this.sprite.getContext('2d')!;
    const rg = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    rg.addColorStop(0, 'rgba(200,210,255,1)');
    rg.addColorStop(1, 'rgba(200,210,255,0)');
    g.fillStyle = rg;
    g.fillRect(0, 0, 64, 64);
    for (let l = 0; l < 360; l += 1) this.eclRing.push(eclVec(l));
  }

  resize(w: number, h: number) {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
  }

  draw(st: State, f: Frames, gr: GrahaPos[], sunAlt: number, v: View) {
    const c = this.ctx;
    const camera = st.camera;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    c.clearRect(0, 0, v.w, v.h);
    this.hits = [];
    this.boxes = [];
    const vedic = st.mode !== 'western', western = st.mode !== 'vedic';
    const s = st.L.atm ? sunAlt : -90;
    // 1 when fully dark, 0 in daylight
    const dark = clamp((-s - 0) / 15, 0, 1);
    const limMag = s <= -15 ? 6.5 : s >= 0 ? -1.5 : 6.5 - ((s + 15) / 15) * 8;
    const dpp = degPerPx(v);
    const zoomBoost = clamp(Math.log2(90 / v.fov) * 0.6, 0, 2.2);

    if (!camera) this.background(v, s);

    const M = viewMatrix(v, f.eqj);
    const MZ = [f.eqj[6], f.eqj[7], f.eqj[8]];
    const hideBelow = st.L.ground && !camera;

    if (st.L.mw && dark > 0.05) this.milkyWay(v, M, MZ, dark * (camera ? 0.5 : 1), dpp, hideBelow);
    if (st.L.grid) this.grid(v);

    const ME = viewMatrix(v, f.ect);
    if (vedic && (st.L.nak || st.L.rashi)) this.ecliptic(v, ME, f.ayanamsa, st, dpp);
    if (western && st.L.rashi) this.zodiacWest(v, ME, dpp);
    if (western && st.L.constellations) this.constellations(v, M, st.L.labels);
    if (vedic && st.L.asterisms) this.asterisms(v, M, st.L.labels);

    this.stars(v, M, MZ, limMag + zoomBoost, hideBelow, st.L.labels && dark > 0.3, western, v.fov);

    if (st.L.graha) this.grahas(v, gr, vedic, st.L.labels, hideBelow, camera);
    if (st.L.ground && !camera) this.ground(v, s);
    if (st.L.dik) this.directions(v, vedic, camera);
    this.selection(v, st.sel, f, gr);
  }

  // ---------- helpers ----------
  private label(x: number, y: number, text: string, font: string, color: string, sub?: string, subFont?: string, align: CanvasTextAlign = 'left', force = false) {
    const c = this.ctx;
    c.font = font;
    const w = c.measureText(text).width;
    let sw = 0;
    if (sub) { c.font = subFont!; sw = c.measureText(sub).width; }
    const tw = Math.max(w, sw);
    const h = sub ? 30 : 16;
    const x0 = align === 'center' ? x - tw / 2 : x;
    const y0 = y - 13;
    if (!force) {
      const b = this.boxes;
      for (let i = 0; i < b.length; i += 4) if (x0 < b[i + 2] && x0 + tw > b[i] && y0 < b[i + 3] && y0 + h > b[i + 1]) return false;
    }
    this.boxes.push(x0, y0, x0 + tw, y0 + h);
    c.textAlign = align;
    c.fillStyle = color;
    c.font = font;
    c.fillText(text, x, y);
    if (sub) { c.font = subFont!; c.globalAlpha *= 0.85; c.fillText(sub, x, y + 15); c.globalAlpha /= 0.85; }
    return true;
  }

  private polyline(v: View, M: Mat3, pts: Float64Array | Vec3[], close = false) {
    const c = this.ctx;
    const n = Array.isArray(pts) ? pts.length : pts.length / 3;
    let pen = false;
    let px = 0, py = 0;
    const lim = Math.max(v.w, v.h) * 1.2;
    for (let i = 0; i <= (close ? n : n - 1); i++) {
      const k = i % n;
      const p = Array.isArray(pts) ? mul(M, pts[k]) : mul(M, pts, k * 3);
      if (!projectCam(v, p[0], p[1], p[2], P)) { pen = false; continue; }
      if (pen && Math.hypot(P[0] - px, P[1] - py) < lim) c.lineTo(P[0], P[1]);
      else c.moveTo(P[0], P[1]);
      pen = true; px = P[0]; py = P[1];
    }
  }

  // ---------- layers ----------
  private background(v: View, s: number) {
    const c = this.ctx;
    const [zen, hor] = skyColors(s);
    const zp = new Float64Array(2), hp = new Float64Array(2);
    const az = Math.atan2(v.f[0], v.f[1]) / DEG;
    const okZ = projectEnu(v, [0, 0, 1], zp), okH = projectEnu(v, enu(az, 0), hp);
    if (okZ && okH && Math.hypot(zp[0] - hp[0], zp[1] - hp[1]) > 1) {
      const g = c.createLinearGradient(zp[0], zp[1], hp[0], hp[1]);
      g.addColorStop(0, `rgb(${zen})`);
      g.addColorStop(1, `rgb(${hor})`);
      c.fillStyle = g;
    } else c.fillStyle = `rgb(${okH && !okZ ? hor : zen})`;
    c.fillRect(0, 0, v.w, v.h);
  }

  private milkyWay(v: View, M: Mat3, MZ: number[], k: number, dpp: number, hideBelow: boolean) {
    const c = this.ctx, mw = this.sky.mw;
    const size = clamp(2.6 / dpp, 6, 400);
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < mw.lvl.length; i++) {
      const o = i * 3;
      if (hideBelow && MZ[0] * mw.vec[o] + MZ[1] * mw.vec[o + 1] + MZ[2] * mw.vec[o + 2] < -0.02) continue;
      const cx = M[0] * mw.vec[o] + M[1] * mw.vec[o + 1] + M[2] * mw.vec[o + 2];
      const cy = M[3] * mw.vec[o] + M[4] * mw.vec[o + 1] + M[5] * mw.vec[o + 2];
      const cz = M[6] * mw.vec[o] + M[7] * mw.vec[o + 1] + M[8] * mw.vec[o + 2];
      if (!projectCam(v, cx, cy, cz, P)) continue;
      if (P[0] < -size || P[1] < -size || P[0] > v.w + size || P[1] > v.h + size) continue;
      c.globalAlpha = 0.028 * mw.lvl[i] * k;
      c.drawImage(this.sprite, P[0] - size / 2, P[1] - size / 2, size, size);
    }
    c.restore();
  }

  private grid(v: View) {
    const c = this.ctx;
    c.save();
    c.strokeStyle = 'rgba(150,170,210,0.18)';
    c.lineWidth = 1;
    c.beginPath();
    for (let alt = 15; alt < 90; alt += 15) {
      const ring: Vec3[] = [];
      for (let az = 0; az < 360; az += 3) ring.push(enu(az, alt));
      this.polyline(v, IDENT, ring, true);
    }
    for (let az = 0; az < 360; az += 30) {
      const arc: Vec3[] = [];
      for (let alt = 0; alt <= 90; alt += 3) arc.push(enu(az, alt));
      this.polyline(v, IDENT, arc);
    }
    c.stroke();
    c.restore();
  }

  private ecliptic(v: View, ME: Mat3, ay: number, st: State, dpp: number) {
    const c = this.ctx;
    c.save();
    c.strokeStyle = `rgba(${GOLD},0.35)`;
    c.setLineDash([4, 6]);
    c.lineWidth = 1;
    c.beginPath();
    this.polyline(v, ME, this.eclRing, true);
    c.stroke();
    c.setLineDash([]);
    if (st.L.nak) {
      // 27 sector boundaries across the ecliptic
      c.strokeStyle = `rgba(${GOLD},0.28)`;
      c.beginPath();
      for (let k = 0; k < 27; k++) {
        const lon = k * NAK_SPAN + ay;
        const seg: Vec3[] = [];
        for (let b = -9; b <= 9; b += 3) seg.push(eclVec(lon, b));
        this.polyline(v, ME, seg);
      }
      c.stroke();
      if (st.L.labels && v.fov < 160) {
        for (let k = 0; k < 27; k++) {
          const p = mul(ME, eclVec(k * NAK_SPAN + NAK_SPAN / 2 + ay, 7.5));
          if (!projectCam(v, p[0], p[1], p[2], P)) continue;
          const n = NAKSHATRAS[k];
          if (this.label(P[0], P[1], n.name, '600 13px "Cinzel", serif', `rgba(${GOLD},0.9)`, n.dev, '13px "Noto Sans Devanagari", sans-serif', 'center'))
            this.hits.push({ x: P[0], y: P[1] + 4, r: 26, sel: { kind: 'nakshatra', id: n.id }, pri: 2 });
        }
      }
    }
    if (st.L.rashi) {
      c.strokeStyle = `rgba(${PALE},0.22)`;
      c.beginPath();
      for (let k = 0; k < 12; k++) {
        const seg: Vec3[] = [];
        for (let b = -14; b <= -9; b += 1) seg.push(eclVec(k * 30 + ay, b));
        this.polyline(v, ME, seg);
      }
      c.stroke();
      if (st.L.labels && dpp < 0.6) {
        for (let k = 0; k < 12; k++) {
          const p = mul(ME, eclVec(k * 30 + 15 + ay, -11.5));
          if (!projectCam(v, p[0], p[1], p[2], P)) continue;
          const r = RASHIS[k];
          if (this.label(P[0], P[1], `${r.name} · ${r.dev}`, 'italic 500 13px "Cormorant Garamond", serif', `rgba(${PALE},0.75)`, undefined, undefined, 'center'))
            this.hits.push({ x: P[0], y: P[1] - 4, r: 24, sel: { kind: 'rashi', id: r.id }, pri: 1 });
        }
      }
    }
    c.restore();
  }

  private zodiacWest(v: View, ME: Mat3, dpp: number) {
    const c = this.ctx;
    c.save();
    c.strokeStyle = `rgba(${WEST},0.3)`;
    c.beginPath();
    this.polyline(v, ME, this.eclRing, true);
    for (let k = 0; k < 12; k++) {
      const seg: Vec3[] = [];
      for (let b = 9; b <= 14; b += 1) seg.push(eclVec(k * 30, b));
      this.polyline(v, ME, seg);
    }
    c.stroke();
    if (dpp < 0.6) {
      for (let k = 0; k < 12; k++) {
        const p = mul(ME, eclVec(k * 30 + 15, 11.5));
        if (!projectCam(v, p[0], p[1], p[2], P)) continue;
        this.label(P[0], P[1], `${ZODIAC_GLYPH[k]} ${ZODIAC_WEST[k]}`, '500 12px "IBM Plex Mono", monospace', `rgba(${WEST},0.8)`, undefined, undefined, 'center');
      }
    }
    c.restore();
  }

  private constellations(v: View, M: Mat3, labels: boolean) {
    const c = this.ctx;
    c.save();
    c.strokeStyle = `rgba(${WEST},0.35)`;
    c.lineWidth = 1;
    c.beginPath();
    for (const con of this.sky.lines) for (const s of con.segs) this.polyline(v, M, s);
    c.stroke();
    if (labels) {
      for (const [id, cn] of Object.entries(this.sky.cnames)) {
        const p = mul(M, radecVec(cn.p[0], cn.p[1]));
        if (!projectCam(v, p[0], p[1], p[2], P)) continue;
        if (P[0] < 0 || P[1] < 0 || P[0] > v.w || P[1] > v.h) continue;
        if (this.label(P[0], P[1], cn.n.toUpperCase(), '500 10px "IBM Plex Mono", monospace', `rgba(${WEST},0.7)`, undefined, undefined, 'center'))
          this.hits.push({ x: P[0], y: P[1] - 4, r: 22, sel: { kind: 'constellation', id }, pri: 0 });
      }
    }
    c.restore();
  }

  private asterism(v: View, M: Mat3, a: Asterism) {
    const sky = this.sky;
    const pts: (Float64Array | null)[] = a.s.map((hip) => {
      const i = sky.index.get(hip);
      if (i === undefined) return null;
      const p = mul(M, sky.vec, i * 3);
      const o = new Float64Array(2);
      return projectCam(v, p[0], p[1], p[2], o) ? o : null;
    });
    const c = this.ctx;
    for (const [i, j] of a.l) {
      const p = pts[i], q = pts[j];
      if (!p || !q) continue;
      // shorten the line so it does not touch the star discs
      const dx = q[0] - p[0], dy = q[1] - p[1], d = Math.hypot(dx, dy);
      if (d < 10 || d > v.w * 1.2) continue;
      const k = 5 / d;
      c.moveTo(p[0] + dx * k, p[1] + dy * k);
      c.lineTo(q[0] - dx * k, q[1] - dy * k);
    }
    return pts;
  }

  private asterisms(v: View, M: Mat3, labels: boolean) {
    const c = this.ctx;
    c.save();
    c.lineWidth = 1.2;
    c.strokeStyle = `rgba(${GOLD},0.55)`;
    c.beginPath();
    const anchors: [Float64Array | null, Selection][] = [];
    for (const n of NAKSHATRAS) {
      const pts = this.asterism(v, M, n.asterism);
      anchors.push([pts[n.asterism.y] ?? pts.find(Boolean) ?? null, { kind: 'nakshatra', id: n.id }]);
    }
    for (const s of SPECIAL) {
      if (!s.asterism) continue;
      const pts = this.asterism(v, M, s.asterism);
      anchors.push([pts[s.asterism.y] ?? pts.find(Boolean) ?? null, { kind: 'special', id: s.id }]);
    }
    c.stroke();
    for (const [p, sel] of anchors) {
      if (!p || !sel) continue;
      this.hits.push({ x: p[0], y: p[1], r: 20, sel, pri: 3 });
      if (labels && sel.kind === 'special') {
        const sp = SPECIAL.find((x) => x.id === sel.id)!;
        this.label(p[0] + 8, p[1] - 8, sp.name, 'italic 500 14px "Cormorant Garamond", serif', `rgba(${PALE},0.85)`);
      }
    }
    c.restore();
  }

  private stars(v: View, M: Mat3, MZ: number[], lim: number, hideBelow: boolean, labels: boolean, western: boolean, fov: number) {
    const c = this.ctx, sky = this.sky;
    const scale = clamp(1 + Math.log2(100 / fov) * 0.18, 0.85, 1.8);
    const named: [number, number, number][] = [];
    // name only the brightest stars when zoomed out, more as you zoom in
    const labelMag = Math.min(lim - 1, 1.6 + clamp(Math.log2(120 / fov), 0, 4) * 0.9);
    for (let i = 0; i < sky.n; i++) {
      const m = sky.mag[i];
      if (m > lim) break; // sorted by magnitude
      const o = i * 3, x = sky.vec[o], y = sky.vec[o + 1], z = sky.vec[o + 2];
      if (hideBelow && MZ[0] * x + MZ[1] * y + MZ[2] * z < -0.003) continue;
      const cz = M[6] * x + M[7] * y + M[8] * z;
      if (!projectCam(v, M[0] * x + M[1] * y + M[2] * z, M[3] * x + M[4] * y + M[5] * z, cz, P)) continue;
      if (P[0] < -4 || P[1] < -4 || P[0] > v.w + 4 || P[1] > v.h + 4) continue;
      const r = Math.max(0.55, (lim + 1.2 - m) * 0.42) * scale;
      const fade = clamp((lim - m) / 1.2 + 0.25, 0.2, 1);
      const [R, G, B] = bvColor(sky.bv[i]);
      c.fillStyle = `rgba(${R},${G},${B},${fade})`;
      if (r < 1.1) c.fillRect(P[0] - r, P[1] - r, r * 2, r * 2);
      else {
        if (m < 1.5) {
          c.fillStyle = `rgba(${R},${G},${B},${0.16 * fade})`;
          c.beginPath(); c.arc(P[0], P[1], r * 2.6, 0, Math.PI * 2); c.fill();
          c.fillStyle = `rgba(${R},${G},${B},${fade})`;
        }
        c.beginPath(); c.arc(P[0], P[1], Math.min(r, 6), 0, Math.PI * 2); c.fill();
      }
      if (m < 4.5) this.hits.push({ x: P[0], y: P[1], r: 14, sel: { kind: 'star', hip: sky.hip[i] }, pri: 0 });
      if (labels && m < labelMag && sky.names[sky.hip[i]]?.[0]) named.push([i, P[0], P[1]]);
    }
    if (labels) {
      for (const [i, x, y] of named.slice(0, 40)) {
        this.label(x + 6, y - 5, starName(sky, sky.hip[i]), '12px "IBM Plex Mono", monospace', western ? `rgba(${WEST},0.75)` : 'rgba(216,199,165,0.7)');
      }
    }
  }

  private grahas(v: View, gr: GrahaPos[], vedic: boolean, labels: boolean, hideBelow: boolean, camera: boolean) {
    const c = this.ctx;
    const dpp = degPerPx(v);
    const sun = gr.find((g) => g.id === 'surya')!;
    // draw from faint to bright so the Sun and Moon sit on top
    for (const g of [...gr].reverse()) {
      if (hideBelow && g.alt < -0.8) continue;
      if (!projectEnu(v, g.v, P)) continue;
      if (P[0] < -40 || P[1] < -40 || P[0] > v.w + 40 || P[1] > v.h + 40) continue;
      const meta = GRAHAS.find((x) => x.id === g.id)!;
      let r: number;
      if (g.id === 'surya') {
        r = Math.max(7, 0.27 / dpp);
        const glow = c.createRadialGradient(P[0], P[1], r * 0.6, P[0], P[1], r * 5);
        glow.addColorStop(0, 'rgba(255,214,120,0.55)');
        glow.addColorStop(1, 'rgba(255,214,120,0)');
        c.fillStyle = glow;
        c.beginPath(); c.arc(P[0], P[1], r * 5, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#ffe3a1';
        c.beginPath(); c.arc(P[0], P[1], r, 0, Math.PI * 2); c.fill();
      } else if (g.id === 'chandra') {
        r = Math.max(7, 0.26 / dpp);
        this.moon(v, P[0], P[1], r, g, sun);
      } else if (g.id === 'rahu' || g.id === 'ketu') {
        r = 5;
        c.strokeStyle = meta.col;
        c.lineWidth = 1.4;
        c.beginPath(); c.arc(P[0], P[1], r, 0, Math.PI * 2); c.stroke();
        c.fillStyle = meta.col;
        c.font = '11px "IBM Plex Mono", monospace';
        c.textAlign = 'center';
        c.fillText(g.id === 'rahu' ? '☊' : '☋', P[0], P[1] + 4);
      } else {
        r = clamp(3.4 - 0.45 * (g.mag ?? 2), 2, 5.5);
        c.fillStyle = meta.col;
        c.shadowColor = meta.col;
        c.shadowBlur = camera ? 12 : 8;
        c.beginPath(); c.arc(P[0], P[1], r, 0, Math.PI * 2); c.fill();
        c.shadowBlur = 0;
      }
      this.hits.push({ x: P[0], y: P[1], r: Math.max(18, r + 8), sel: { kind: 'graha', id: g.id }, pri: 5 });
      if (labels) {
        const name = vedic ? meta.name : meta.west.replace('Ascending lunar node', 'North node').replace('Descending lunar node', 'South node');
        this.label(P[0] + r + 6, P[1] + 4, name + (g.retro && g.id !== 'rahu' && g.id !== 'ketu' ? ' ℞' : ''), '600 14px "Cormorant Garamond", serif', meta.col, vedic ? meta.dev : undefined, '12px "Noto Sans Devanagari", sans-serif', 'left', true);
      }
    }
  }

  private moon(v: View, x: number, y: number, r: number, g: GrahaPos, sun: GrahaPos) {
    const c = this.ctx;
    // screen direction toward the Sun, from a point a little way along the great circle
    const t: Vec3 = [g.v[0] + (sun.v[0] - g.v[0]) * 0.02, g.v[1] + (sun.v[1] - g.v[1]) * 0.02, g.v[2] + (sun.v[2] - g.v[2]) * 0.02];
    let ang = 0;
    if (projectEnu(v, t, Q)) ang = Math.atan2(Q[1] - y, Q[0] - x);
    const k = g.illum ?? 0.5;
    c.save();
    c.translate(x, y);
    c.rotate(ang);
    c.fillStyle = 'rgba(40,40,52,0.9)';
    c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#f4efe2';
    c.shadowColor = 'rgba(244,239,226,0.6)';
    c.shadowBlur = 10;
    c.beginPath();
    c.arc(0, 0, r, -Math.PI / 2, Math.PI / 2, false);
    c.ellipse(0, 0, Math.abs(r * (1 - 2 * k)), r, 0, Math.PI / 2, -Math.PI / 2, k < 0.5);
    c.fill();
    c.restore();
  }

  private ground(v: View, s: number) {
    const c = this.ctx;
    const az = Math.atan2(v.f[0], v.f[1]) / DEG;
    const a = new Float64Array(2), b = new Float64Array(2), d = new Float64Array(2), probe = new Float64Array(2);
    const lightness = clamp((s + 12) / 20, 0, 1);
    const col = `rgb(${Math.round(10 + 22 * lightness)},${Math.round(9 + 20 * lightness)},${Math.round(8 + 12 * lightness)})`;
    c.save();
    c.fillStyle = col;
    c.beginPath();
    const below = enu(az, -2);
    const belowOk = projectEnu(v, below, probe);
    if (v.proj === 'stereo') {
      const ok = projectEnu(v, enu(az, 0), a) && projectEnu(v, enu(az + 90, 0), b) && projectEnu(v, enu(az - 90, 0), d);
      if (!ok) { c.restore(); return; }
      const circ = circumcircle(a, b, d);
      if (!circ || circ.r > 1e6) {
        // horizon is a straight line through a and b
        this.halfPlane(v, a, b, belowOk ? probe : null);
      } else {
        const inside = belowOk && Math.hypot(probe[0] - circ.x, probe[1] - circ.y) < circ.r;
        if (inside) c.arc(circ.x, circ.y, circ.r, 0, Math.PI * 2);
        else { c.rect(-10, -10, v.w + 20, v.h + 20); c.arc(circ.x, circ.y, circ.r, 0, Math.PI * 2, true); }
      }
    } else {
      if (projectEnu(v, enu(az - 30, 0), a) && projectEnu(v, enu(az + 30, 0), b)) this.halfPlane(v, a, b, belowOk ? probe : null);
      else if (v.f[2] < 0) c.rect(0, 0, v.w, v.h);
    }
    c.fill('evenodd');
    c.restore();
    // horizon line
    c.save();
    c.strokeStyle = `rgba(${GOLD},0.5)`;
    c.lineWidth = 1;
    c.beginPath();
    const ring: Vec3[] = [];
    for (let k = 0; k < 360; k += 2) ring.push(enu(k, 0));
    this.polyline(v, IDENT, ring, true);
    c.stroke();
    c.restore();
  }

  private halfPlane(v: View, a: Float64Array, b: Float64Array, probe: Float64Array | null) {
    const c = this.ctx;
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const L = Math.hypot(dx, dy) || 1;
    let nx = -dy / L, ny = dx / L;
    if (probe && (probe[0] - a[0]) * nx + (probe[1] - a[1]) * ny < 0) { nx = -nx; ny = -ny; }
    const big = (v.w + v.h) * 4;
    const ux = (dx / L) * big, uy = (dy / L) * big;
    c.moveTo(a[0] - ux, a[1] - uy);
    c.lineTo(a[0] + ux, a[1] + uy);
    c.lineTo(a[0] + ux + nx * big, a[1] + uy + ny * big);
    c.lineTo(a[0] - ux + nx * big, a[1] - uy + ny * big);
    c.closePath();
  }

  private directions(v: View, vedic: boolean, camera: boolean) {
    const c = this.ctx;
    for (const [az, dev, sa, en] of DIK) {
      if (!projectEnu(v, enu(az, 0), P)) continue;
      if (P[0] < -30 || P[0] > v.w + 30 || P[1] < -30 || P[1] > v.h + 30) continue;
      const main = az % 90 === 0;
      c.save();
      c.textAlign = 'center';
      c.fillStyle = main ? '#dcb450' : `rgba(${GOLD},0.75)`;
      c.font = `600 ${main ? 15 : 12}px "Cinzel", serif`;
      c.fillText(en, P[0], P[1] + (camera ? -10 : 22));
      if (vedic) {
        c.font = `${main ? 14 : 12}px "Noto Sans Devanagari", sans-serif`;
        c.fillStyle = `rgba(${PALE},0.75)`;
        c.fillText(`${dev} ${sa}`, P[0], P[1] + (camera ? -28 : 40));
      }
      c.restore();
    }
  }

  private selection(v: View, sel: Selection, f: Frames, gr: GrahaPos[]) {
    if (!sel) return;
    const p = selectionVector(sel, f, gr, this.sky);
    if (!p) return;
    const c = this.ctx;
    c.save();
    c.strokeStyle = '#dcb450';
    c.lineWidth = 1.5;
    if (projectEnu(v, p, P) && P[0] > 0 && P[1] > 0 && P[0] < v.w && P[1] < v.h) {
      const r = 16;
      c.beginPath();
      for (let k = 0; k < 4; k++) {
        const a0 = k * (Math.PI / 2) + 0.35;
        c.moveTo(P[0] + Math.cos(a0) * r, P[1] + Math.sin(a0) * r);
        c.arc(P[0], P[1], r, a0, a0 + Math.PI / 2 - 0.7);
      }
      c.stroke();
    } else {
      // off-screen: arrow at the edge pointing to it
      const cx = p[0] * v.r[0] + p[1] * v.r[1] + p[2] * v.r[2];
      const cy = p[0] * v.u[0] + p[1] * v.u[1] + p[2] * v.u[2];
      const ang = Math.atan2(-cy, cx);
      const R = Math.min(v.w, v.h) / 2 - 36;
      const x = v.w / 2 + Math.cos(ang) * R, y = v.h / 2 + Math.sin(ang) * R;
      c.translate(x, y);
      c.rotate(ang);
      c.fillStyle = 'rgba(255,207,107,0.9)';
      c.beginPath(); c.moveTo(14, 0); c.lineTo(-8, -9); c.lineTo(-3, 0); c.lineTo(-8, 9); c.closePath(); c.fill();
    }
    c.restore();
  }

  hitTest(x: number, y: number): Selection {
    let best: Hit | null = null, bd = Infinity;
    for (const h of this.hits) {
      const d = Math.hypot(h.x - x, h.y - y);
      if (d > h.r) continue;
      const score = d - h.pri * 6;
      if (score < bd) { bd = score; best = h; }
    }
    return best ? best.sel : null;
  }
}

const IDENT: Mat3 = new Float64Array([1, 0, 0, 0, 1, 0, 0, 0, 1]);
const radecVec = (ra: number, dec: number): Vec3 => {
  const c = Math.cos(dec * DEG);
  return [c * Math.cos(ra * DEG), c * Math.sin(ra * DEG), Math.sin(dec * DEG)];
};

function circumcircle(a: Float64Array, b: Float64Array, c: Float64Array) {
  const d = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1]));
  if (Math.abs(d) < 1e-6) return null;
  const a2 = a[0] ** 2 + a[1] ** 2, b2 = b[0] ** 2 + b[1] ** 2, c2 = c[0] ** 2 + c[1] ** 2;
  const x = (a2 * (b[1] - c[1]) + b2 * (c[1] - a[1]) + c2 * (a[1] - b[1])) / d;
  const y = (a2 * (c[0] - b[0]) + b2 * (a[0] - c[0]) + c2 * (b[0] - a[0])) / d;
  return { x, y, r: Math.hypot(a[0] - x, a[1] - y) };
}

/** ENU direction of a selected object right now */
export function selectionVector(sel: NonNullable<Selection>, f: Frames, gr: GrahaPos[], sky: Sky): Vec3 | null {
  switch (sel.kind) {
    case 'graha': return gr.find((g) => g.id === sel.id)?.v ?? null;
    case 'star': {
      const i = sky.index.get(sel.hip);
      return i === undefined ? null : mul(f.eqj, sky.vec, i * 3);
    }
    case 'nakshatra': case 'special': {
      const item = sel.kind === 'nakshatra' ? NAKSHATRAS.find((n) => n.id === sel.id) : SPECIAL.find((n) => n.id === sel.id);
      const a = item?.asterism;
      if (!a) return null;
      const i = sky.index.get(a.s[a.y] ?? a.s[0]);
      return i === undefined ? null : mul(f.eqj, sky.vec, i * 3);
    }
    case 'rashi': {
      const k = RASHIS.findIndex((r) => r.id === sel.id);
      return mul(f.ect, eclVec(mod(k * 30 + 15 + f.ayanamsa, 360)));
    }
    case 'constellation': {
      const cn = sky.cnames[sel.id];
      return cn ? mul(f.eqj, radecVec(cn.p[0], cn.p[1])) : null;
    }
  }
}
