// Astronomical details for the info sheet, in the style of a planetarium's object panel:
// coordinates, rise / transit / set, distance, apparent size, elongation.
import * as A from 'astronomy-engine';
import type { Frames } from './core';

const pad = (n: number, w = 2) => String(n).padStart(w, '0');

/** Right ascension in hours → "5h 55m 10s" */
export function fmtRA(hours: number): string {
  let s = Math.round(((hours % 24) + 24) % 24 * 3600);
  if (s >= 86400) s -= 86400;
  return `${Math.floor(s / 3600)}h ${pad(Math.floor((s % 3600) / 60))}m ${pad(s % 60)}s`;
}

/** Declination or altitude in degrees → "+7° 24′ 25″" */
export function fmtDeg(deg: number, signed = true): string {
  const sign = deg < 0 ? '−' : signed ? '+' : '';
  let s = Math.round(Math.abs(deg) * 3600);
  return `${sign}${Math.floor(s / 3600)}° ${pad(Math.floor((s % 3600) / 60))}′ ${pad(s % 60)}″`;
}

/** Apparent size in degrees → arcminutes or arcseconds */
export function fmtSize(deg: number): string {
  return deg >= 1 / 60 ? `${(deg * 60).toFixed(1)}′` : `${(deg * 3600).toFixed(1)}″`;
}

export interface RiseTransitSet {
  rise: number | null;
  transit: number | null;
  transitAlt: number | null;
  set: number | null;
  /** 'up' = above the horizon all day, 'down' = below it all day */
  always: 'up' | 'down' | null;
}

/** Rise, transit and set within the local day that starts at `midnight` (ms). */
export function riseTransitSet(body: A.Body, obs: A.Observer, midnight: number): RiseTransitSet {
  const t0 = A.MakeTime(new Date(midnight));
  const rise = A.SearchRiseSet(body, obs, 1, t0, 1);
  // The set that follows this rise (it may fall after midnight); without a rise, the first set of the day.
  const set = A.SearchRiseSet(body, obs, -1, rise ?? t0, rise ? 1.5 : 1);
  let transit: number | null = null, transitAlt: number | null = null;
  try {
    // The transit of the arc that rises today (it may fall after midnight); without a rise, today's transit.
    const h = A.SearchHourAngle(body, obs, 0, rise ?? t0, 1);
    if (h.time.date.getTime() - midnight < (rise ? 2 : 1) * 86400000) { transit = h.time.date.getTime(); transitAlt = h.hor.altitude; }
  } catch { /* no transit found */ }
  let always: RiseTransitSet['always'] = null;
  if (!rise && !set) {
    const hor = A.Horizon(t0, obs, ...raDecOfDate(body, t0, obs), 'normal');
    always = hor.altitude > 0 ? 'up' : 'down';
  }
  return { rise: rise?.date.getTime() ?? null, transit, transitAlt, set: set?.date.getTime() ?? null, always };
}

function raDecOfDate(body: A.Body, t: A.AstroTime, obs: A.Observer): [number, number] {
  const eq = A.Equator(body, t, obs, true, true);
  return [eq.ra, eq.dec];
}

/** A catalogue star (J2000 RA in hours, Dec in degrees) as a body the search functions accept. */
export function asStar(raHours: number, dec: number): A.Body {
  A.DefineStar(A.Body.Star1, raHours, dec, 1000);
  return A.Body.Star1;
}

export interface BodyDetails {
  raJ2000: number; decJ2000: number;
  raDate: number; decDate: number;
  /** km from the observer, for Solar System bodies */
  distKm: number | null;
  distAU: number | null;
  /** apparent diameter in degrees, where known */
  size: number | null;
  /** angle from the Sun in degrees, for planets and the Moon */
  elongation: number | null;
}

const RADIUS_KM: Partial<Record<A.Body, number>> = {
  [A.Body.Sun]: 695700, [A.Body.Moon]: 1737.4, [A.Body.Mercury]: 2439.7, [A.Body.Venus]: 6051.8,
  [A.Body.Mars]: 3389.5, [A.Body.Jupiter]: 69911, [A.Body.Saturn]: 58232,
};

export function bodyDetails(body: A.Body, f: Frames): BodyDetails {
  const j = A.Equator(body, f.time, f.obs, false, true);
  const d = A.Equator(body, f.time, f.obs, true, true);
  const distAU = d.dist;
  const distKm = distAU * A.KM_PER_AU;
  const r = RADIUS_KM[body];
  const size = r ? (2 * Math.asin(Math.min(1, r / distKm)) * 180) / Math.PI : null;
  const elongation = body === A.Body.Sun ? null : A.AngleFromSun(body, f.time);
  return { raJ2000: j.ra, decJ2000: j.dec, raDate: d.ra, decDate: d.dec, distKm, distAU, size, elongation };
}

/** Rough surface temperature from B−V (Ballesteros 2012), for star colour notes */
export function bvToKelvin(bv: number): number {
  return Math.round(4600 * (1 / (0.92 * bv + 1.7) + 1 / (0.92 * bv + 0.62)));
}
