// Search across nakshatras, rashis, grahas, special stars, named stars and constellations.
import { GRAHAS, NAKSHATRAS, RASHIS, SPECIAL, ZODIAC_WEST } from '../content';
import type { Selection } from '../state';
import type { Sky } from '../sky-data';

export interface Entry { label: string; sub: string; dev?: string; keys: string; sel: NonNullable<Selection>; rank: number }

export const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9ऀ-ॿ ]/g, '');

export function buildIndex(sky: Sky): Entry[] {
  const e: Entry[] = [];
  NAKSHATRAS.forEach((n, i) => e.push({ label: n.name, dev: n.dev, sub: `Nakshatra ${i + 1} · ${n.stars}`, keys: fold(`${n.name} ${n.dev} ${n.stars} ${n.deity}`), sel: { kind: 'nakshatra', id: n.id }, rank: 5 }));
  RASHIS.forEach((r, i) => e.push({ label: r.name, dev: r.dev, sub: `Rashi · ${r.meaning} · ${ZODIAC_WEST[i]}`, keys: fold(`${r.name} ${r.dev} ${r.meaning} ${ZODIAC_WEST[i]}`), sel: { kind: 'rashi', id: r.id }, rank: 4 }));
  GRAHAS.forEach((g) => e.push({ label: g.name, dev: g.dev, sub: `Graha · ${g.west}`, keys: fold(`${g.name} ${g.dev} ${g.west} ${g.body ?? ''}`), sel: { kind: 'graha', id: g.id }, rank: 6 }));
  SPECIAL.forEach((s) => e.push({ label: s.name, dev: s.dev, sub: s.kind, keys: fold(`${s.name} ${s.dev} ${s.kind} ${(s.facts ?? []).map((f) => f[1]).join(' ')}`), sel: { kind: 'special', id: s.id }, rank: 5 }));
  for (const [id, c] of Object.entries(sky.cnames)) e.push({ label: c.n, sub: `Constellation · ${c.la}`, keys: fold(`${c.n} ${c.la} ${id}`), sel: { kind: 'constellation', id }, rank: 2 });
  for (const [hip, [name, desig]] of Object.entries(sky.names)) {
    if (!name) continue;
    const i = sky.index.get(+hip);
    if (i === undefined) continue;
    e.push({ label: name, sub: `Star · ${desig} · mag ${sky.mag[i].toFixed(1)}`, keys: fold(`${name} ${desig}`), sel: { kind: 'star', hip: +hip }, rank: 3 - sky.mag[i] / 6 });
  }
  return e;
}

export function search(index: Entry[], q: string, limit = 8): Entry[] {
  const f = fold(q.trim());
  if (!f) return [];
  const scored: [number, Entry][] = [];
  for (const e of index) {
    const lab = fold(e.label);
    let s = -1;
    if (lab === f) s = 100;
    else if (lab.startsWith(f)) s = 60;
    else if (e.keys.split(' ').some((w) => w.startsWith(f))) s = 40;
    else if (e.keys.includes(f)) s = 20;
    if (s >= 0) scored.push([s + e.rank, e]);
  }
  return scored.sort((a, b) => b[0] - a[0]).slice(0, limit).map((x) => x[1]);
}
