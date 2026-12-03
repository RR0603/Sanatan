// Loads the compact sky catalogue (public/data/sky.json) and precomputes J2000 unit vectors.
import { radec } from './astro/core';

export interface Sky {
  n: number;
  hip: Int32Array;
  ra: Float32Array;
  dec: Float32Array;
  /** J2000 equatorial unit vectors, xyz interleaved */
  vec: Float64Array;
  mag: Float32Array;
  bv: Float32Array;
  index: Map<number, number>;
  names: Record<string, [string, string]>;
  /** western constellations: id -> polylines of J2000 vectors */
  lines: { id: string; segs: Float64Array[] }[];
  cnames: Record<string, { n: string; la: string; p: [number, number] }>;
  mw: { vec: Float64Array; lvl: Uint8Array };
}

export async function loadSky(): Promise<Sky> {
  // bundled into the page (single-file build); parsed from a string, which is faster than a JS literal
  const { default: raw } = await import('./generated/sky.json?raw');
  const d = JSON.parse(raw);
  const n = d.stars.length / 5;
  const sky: Sky = {
    n, hip: new Int32Array(n), ra: new Float32Array(n), dec: new Float32Array(n), vec: new Float64Array(n * 3),
    mag: new Float32Array(n), bv: new Float32Array(n), index: new Map(), names: d.names, lines: [], cnames: d.cnames,
    mw: { vec: new Float64Array((d.mw.length / 3) * 3), lvl: new Uint8Array(d.mw.length / 3) },
  };
  for (let i = 0; i < n; i++) {
    const [hip, ra, dec, mag, bv] = d.stars.slice(i * 5, i * 5 + 5);
    sky.hip[i] = hip; sky.ra[i] = ra; sky.dec[i] = dec; sky.mag[i] = mag; sky.bv[i] = bv;
    sky.vec.set(radec(ra, dec), i * 3);
    sky.index.set(hip, i);
  }
  for (const c of d.lines as { id: string; l: number[][] }[]) {
    sky.lines.push({
      id: c.id,
      segs: c.l.map((flat) => {
        const a = new Float64Array((flat.length / 2) * 3);
        for (let k = 0; k < flat.length / 2; k++) a.set(radec(flat[k * 2], flat[k * 2 + 1]), k * 3);
        return a;
      }),
    });
  }
  for (let i = 0; i < d.mw.length / 3; i++) {
    sky.mw.vec.set(radec(d.mw[i * 3], d.mw[i * 3 + 1]), i * 3);
    sky.mw.lvl[i] = d.mw[i * 3 + 2];
  }
  return sky;
}

export function starName(sky: Sky, hip: number): string {
  const n = sky.names[hip];
  return n ? n[0] || n[1] : `HIP ${hip}`;
}

/** B-V colour index to an RGB star tint */
export function bvColor(bv: number): [number, number, number] {
  const stops: [number, [number, number, number]][] = [[-0.4, [160, 190, 255]], [0, [214, 226, 255]], [0.4, [250, 248, 240]], [0.8, [255, 232, 196]], [1.2, [255, 208, 150]], [2, [255, 170, 110]]];
  if (bv <= stops[0][0]) return stops[0][1];
  for (let i = 1; i < stops.length; i++) {
    if (bv <= stops[i][0]) {
      const [a0, c0] = stops[i - 1], [a1, c1] = stops[i];
      const t = (bv - a0) / (a1 - a0);
      return [0, 1, 2].map((k) => Math.round(c0[k] + (c1[k] - c0[k]) * t)) as [number, number, number];
    }
  }
  return stops[stops.length - 1][1];
}
