// View camera: an orthonormal basis in local ENU space and a projection onto the screen.
import { DEG, type Mat3, type Vec3 } from '../astro/core';

export type Projection = 'stereo' | 'gnomonic';

export interface View {
  /** right, up, forward unit vectors (ENU) */
  r: Vec3; u: Vec3; f: Vec3;
  /** field of view across the longer screen side, degrees */
  fov: number;
  w: number; h: number;
  proj: Projection;
  /** pixels per unit of projected plane */
  s: number;
  /** cz below which points are culled */
  cull: number;
}

export function basisFromAzAlt(az: number, alt: number): { r: Vec3; u: Vec3; f: Vec3 } {
  const a = az * DEG, e = alt * DEG;
  const f: Vec3 = [Math.sin(a) * Math.cos(e), Math.cos(a) * Math.cos(e), Math.sin(e)];
  const r: Vec3 = [Math.cos(a), -Math.sin(a), 0];
  const u: Vec3 = [-Math.sin(e) * Math.sin(a), -Math.sin(e) * Math.cos(a), Math.cos(e)];
  return { r, u, f };
}

export function makeView(b: { r: Vec3; u: Vec3; f: Vec3 }, fov: number, w: number, h: number, proj: Projection): View {
  const half = (fov * DEG) / 2;
  // fov is measured across the longer side of the screen, so portrait phones are not over-wide
  const L = Math.max(w, h);
  const s = proj === 'stereo' ? L / 2 / (2 * Math.tan(half / 2)) : L / 2 / Math.tan(half);
  return { ...b, fov, w, h, proj, s, cull: proj === 'stereo' ? -0.6 : 0.05 };
}

/** Camera matrix rows (r, u, f) times a frame matrix (e.g. J2000 -> ENU) */
export function viewMatrix(v: View, m: Mat3): Mat3 {
  const o = new Float64Array(9);
  const rows = [v.r, v.u, v.f];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = rows[i][0] * m[j] + rows[i][1] * m[3 + j] + rows[i][2] * m[6 + j];
  return o;
}

/** Project camera-space (cx, cy, cz) to screen. Returns false when culled. */
export function projectCam(v: View, cx: number, cy: number, cz: number, out: Float64Array): boolean {
  if (cz < v.cull) return false;
  const k = v.proj === 'stereo' ? 2 / (1 + cz) : 1 / cz;
  out[0] = v.w / 2 + v.s * k * cx;
  out[1] = v.h / 2 - v.s * k * cy;
  return true;
}

export function projectEnu(v: View, p: Vec3, out: Float64Array): boolean {
  const cx = p[0] * v.r[0] + p[1] * v.r[1] + p[2] * v.r[2];
  const cy = p[0] * v.u[0] + p[1] * v.u[1] + p[2] * v.u[2];
  const cz = p[0] * v.f[0] + p[1] * v.f[1] + p[2] * v.f[2];
  return projectCam(v, cx, cy, cz, out);
}

/** Screen point back to an ENU direction (inverse projection). */
export function unproject(v: View, x: number, y: number): Vec3 {
  const X = (x - v.w / 2) / v.s, Y = -(y - v.h / 2) / v.s;
  let cx: number, cy: number, cz: number;
  if (v.proj === 'stereo') {
    const q = X * X + Y * Y;
    // inverse of k = 2/(1+cz): cz = (4 - q) / (4 + q), (cx, cy) = (X, Y) (1 + cz) / 2
    cz = (4 - q) / (4 + q);
    cx = (X * (1 + cz)) / 2; cy = (Y * (1 + cz)) / 2;
  } else {
    const n = Math.hypot(X, Y, 1);
    cx = X / n; cy = Y / n; cz = 1 / n;
  }
  return [
    cx * v.r[0] + cy * v.u[0] + cz * v.f[0],
    cx * v.r[1] + cy * v.u[1] + cz * v.f[1],
    cx * v.r[2] + cy * v.u[2] + cz * v.f[2],
  ];
}

/** Degrees per pixel at the centre of the view */
export const degPerPx = (v: View) => (v.proj === 'stereo' ? 1 / v.s : 1 / v.s) / DEG;
