// Builds compact sky data for the app from d3-celestial (BSD-3, © Olaf Frohn; Hipparcos-based)
// plus Living Sanatan's own content (scripts/legacy-content.json, taken from the earlier Nakshatra app).
import fs from 'node:fs';
import path from 'node:path';

const root = path.dirname(new URL(import.meta.url).pathname);
const src = path.join(root, '..', 'node_modules', 'd3-celestial', 'data');
const out = path.join(root, '..', 'src', 'generated');
fs.mkdirSync(out, { recursive: true });
const read = (f) => JSON.parse(fs.readFileSync(path.join(src, f), 'utf8'));
const r = (x, d = 3) => Math.round(x * 10 ** d) / 10 ** d;

// Stars: [hip, ra(deg 0..360), dec, mag, bv] flattened
const stars = read('stars.6.json').features
  .filter((f) => f.properties.mag <= 6.5)
  .sort((a, b) => a.properties.mag - b.properties.mag);
const starArr = [];
for (const f of stars) {
  const [ra, dec] = f.geometry.coordinates;
  starArr.push(f.id, r((ra + 360) % 360), r(dec), r(f.properties.mag, 2), r(parseFloat(f.properties.bv) || 0.6, 2));
}

// Western star names: hip -> [proper name, bayer/flamsteed designation + constellation]
const legacy = JSON.parse(fs.readFileSync(path.join(root, 'legacy-content.json'), 'utf8'));
const pick = (k) => legacy[Object.keys(legacy).find((x) => x.startsWith(k + '@'))];
const names = {};
const sn = read('starnames.json');
const visible = new Set(stars.map((s) => s.id));
for (const [hip, v] of Object.entries(sn)) {
  if (!visible.has(+hip)) continue;
  const desig = v.bayer ? `${v.bayer} ${v.c}` : v.flam ? `${v.flam} ${v.c}` : '';
  if (v.name || desig) names[hip] = [v.name || '', desig];
}
Object.assign(names, Object.fromEntries(Object.entries(pick('e')).map(([k, v]) => [k, [v[0] || names[k]?.[0] || '', v[1]]])));

// Western constellations (IAU): lines and names with label position
const lines = read('constellations.lines.json').features.map((f) => ({
  id: f.id,
  l: f.geometry.coordinates.map((seg) => seg.flatMap(([ra, dec]) => [r((ra + 360) % 360, 2), r(dec, 2)])),
}));
const cnames = Object.fromEntries(
  read('constellations.json').features.map((f) => [
    f.id,
    { n: f.properties.en || f.properties.name, la: f.properties.name, hi: f.properties.hi || '', p: f.geometry.coordinates.map((x, i) => r(i ? x : (x + 360) % 360, 2)) },
  ]),
);

// Milky Way: sample brightness levels on a ~1.5° grid into weighted points
const mw = read('mw.json').features; // ol1 (faint) .. ol5 (bright)
function inRing(pt, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function inPoly(pt, poly) {
  if (!inRing(pt, poly[0])) return false;
  for (let h = 1; h < poly.length; h++) if (inRing(pt, poly[h])) return false;
  return true;
}
const bbox = (ring) => ring.reduce((b, [x, y]) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)], [999, 999, -999, -999]);
const levels = mw.map((f, i) => ({ lvl: i + 1, polys: f.geometry.coordinates.map((p) => ({ p, b: bbox(p[0]) })) }));
const mwPts = [];
const step = 1.5;
for (let dec = -90 + step / 2; dec < 90; dec += step) {
  const dra = step / Math.max(0.05, Math.cos((dec * Math.PI) / 180));
  for (let ra = -180 + dra / 2; ra < 180; ra += dra) {
    let lvl = 0;
    for (const L of levels) {
      for (const { p, b } of L.polys) {
        if (ra < b[0] || ra > b[2] || dec < b[1] || dec > b[3]) continue;
        if (inPoly([ra, dec], p)) { lvl = Math.max(lvl, L.lvl); break; }
      }
    }
    if (lvl) mwPts.push(r((ra + 360) % 360, 1), r(dec, 1), lvl);
  }
}

const sky = { v: 1, stars: starArr, names, lines, cnames, mw: mwPts };
fs.writeFileSync(path.join(out, 'sky.json'), JSON.stringify(sky));
console.log(`stars ${starArr.length / 5}, names ${Object.keys(names).length}, constellations ${lines.length}, milky-way points ${mwPts.length / 3}, size ${(fs.statSync(path.join(out, 'sky.json')).size / 1024).toFixed(0)} KB`);
