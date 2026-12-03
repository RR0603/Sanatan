// Astronomy core: frames, grahas, ayanamsa. Pure functions; all angles in degrees unless named *Rad.
import * as A from 'astronomy-engine';

export const DEG = Math.PI / 180;
export const RAD = 180 / Math.PI;
export const mod = (a: number, n: number) => ((a % n) + n) % n;
export const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));

export type Vec3 = [number, number, number];
/** Row-major 3x3: out[i] = sum_j m[i*3+j] * v[j] */
export type Mat3 = Float64Array;

export function mul(m: Mat3, v: ArrayLike<number>, o = 0): Vec3 {
  const x = v[o], y = v[o + 1], z = v[o + 2];
  return [m[0] * x + m[1] * y + m[2] * z, m[3] * x + m[4] * y + m[5] * z, m[6] * x + m[7] * y + m[8] * z];
}
export function matMul(a: Mat3, b: Mat3): Mat3 {
  const o = new Float64Array(9);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j];
  return o;
}
/** astronomy-engine stores rot[col][row]; convert to our row-major. */
function fromRot(r: A.RotationMatrix): Mat3 {
  const m = new Float64Array(9);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) m[i * 3 + j] = r.rot[j][i];
  return m;
}
/** HOR (x=north, y=west, z=up) -> ENU (x=east, y=north, z=up) */
const HOR_ENU: Mat3 = new Float64Array([0, -1, 0, 1, 0, 0, 0, 0, 1]);

export function radec(ra: number, dec: number): Vec3 {
  const c = Math.cos(dec * DEG);
  return [c * Math.cos(ra * DEG), c * Math.sin(ra * DEG), Math.sin(dec * DEG)];
}
/** ENU unit vector -> azimuth (0 = north, 90 = east) and altitude */
export function azAlt(v: Vec3): { az: number; alt: number } {
  return { az: mod(Math.atan2(v[0], v[1]) * RAD, 360), alt: Math.asin(clamp(v[2], -1, 1)) * RAD };
}
export function enu(az: number, alt: number): Vec3 {
  const c = Math.cos(alt * DEG);
  return [c * Math.sin(az * DEG), c * Math.cos(az * DEG), Math.sin(alt * DEG)];
}

export interface Frames {
  date: Date;
  time: A.AstroTime;
  obs: A.Observer;
  /** J2000 equatorial -> local ENU */
  eqj: Mat3;
  /** true ecliptic of date -> local ENU */
  ect: Mat3;
  ayanamsa: number;
}

export function frames(date: Date, lat: number, lon: number): Frames {
  const time = A.MakeTime(date);
  const obs = new A.Observer(lat, lon, 0);
  const eqj = matMul(HOR_ENU, fromRot(A.Rotation_EQJ_HOR(time, obs)));
  const ect = matMul(eqj, fromRot(A.Rotation_ECT_EQJ(time)));
  return { date, time, obs, eqj, ect, ayanamsa: lahiri(time) };
}

/**
 * Lahiri (Chitrapaksha) ayanamsa, degrees: the Indian Calendar Reform Committee value
 * of 23°15'00.658" at 21 March 1956 (as used by the Indian Astronomical Ephemeris), carried
 * forward with general precession in longitude (IAU 2006). About 23.857° at J2000.
 */
const T1956 = (2435553.5 - 2451545.0) / 36525;
const precession = (T: number) => (5028.796195 * T + 1.1054348 * T * T) / 3600;
export function lahiri(time: A.AstroTime): number {
  return 23.245524743 + precession(time.tt / 36525) - precession(T1956);
}

export function eclVec(lonTropical: number, lat = 0): Vec3 {
  return radec(lonTropical, lat);
}

export type GrahaId = 'surya' | 'chandra' | 'mangala' | 'budha' | 'guru' | 'shukra' | 'shani' | 'rahu' | 'ketu';
export const GRAHA_BODY: Record<GrahaId, A.Body | null> = {
  surya: A.Body.Sun, chandra: A.Body.Moon, mangala: A.Body.Mars, budha: A.Body.Mercury,
  guru: A.Body.Jupiter, shukra: A.Body.Venus, shani: A.Body.Saturn, rahu: null, ketu: null,
};

export interface GrahaPos {
  id: GrahaId;
  /** local ENU unit vector */
  v: Vec3;
  az: number;
  alt: number;
  /** tropical and sidereal ecliptic longitude (geocentric, of date) */
  trop: number;
  sid: number;
  mag: number | null;
  retro: boolean;
  /** Moon only: illuminated fraction 0..1 and phase angle 0..360 (0 = new) */
  illum?: number;
  phase?: number;
}

/** Mean longitude of the Moon's ascending node (Meeus 47.7), tropical, degrees */
export function meanNode(time: A.AstroTime): number {
  const T = time.tt / 36525;
  return mod(125.0445479 - 1934.1362891 * T + 0.0020754 * T * T + (T * T * T) / 467441 - (T * T * T * T) / 60616000, 360);
}

export function tropicalLon(body: A.Body, time: A.AstroTime): number {
  if (body === A.Body.Sun) return A.SunPosition(time).elon;
  if (body === A.Body.Moon) return A.EclipticGeoMoon(time).lon;
  return A.Ecliptic(A.GeoVector(body, time, true)).elon;
}

export function grahas(f: Frames): GrahaPos[] {
  const out: GrahaPos[] = [];
  for (const id of Object.keys(GRAHA_BODY) as GrahaId[]) {
    const body = GRAHA_BODY[id];
    let v: Vec3, trop: number, mag: number | null = null, retro = false, illum: number | undefined, phase: number | undefined;
    if (body) {
      const eq = A.Equator(body, f.time, f.obs, false, true); // J2000, topocentric
      v = mul(f.eqj, radec(eq.ra * 15, eq.dec));
      trop = tropicalLon(body, f.time);
      if (body !== A.Body.Sun && body !== A.Body.Moon) {
        const a = tropicalLon(body, f.time.AddDays(-0.5)), b = tropicalLon(body, f.time.AddDays(0.5));
        retro = mod(b - a + 180, 360) - 180 < 0;
      }
      try { mag = A.Illumination(body, f.time).mag; } catch { mag = null; }
      if (body === A.Body.Moon) {
        phase = A.MoonPhase(f.time);
        illum = A.Illumination(body, f.time).phase_fraction;
      }
    } else {
      const node = meanNode(f.time);
      trop = id === 'rahu' ? node : mod(node + 180, 360);
      v = mul(f.ect, eclVec(trop));
      retro = true;
    }
    const { az, alt } = azAlt(v);
    out.push({ id, v, az, alt, trop, sid: mod(trop - f.ayanamsa, 360), mag, retro, illum, phase });
  }
  return out;
}

/** Sun altitude in degrees (for sky brightness) */
export function sunAlt(f: Frames): number {
  const eq = A.Equator(A.Body.Sun, f.time, f.obs, false, true);
  return azAlt(mul(f.eqj, radec(eq.ra * 15, eq.dec))).alt;
}
