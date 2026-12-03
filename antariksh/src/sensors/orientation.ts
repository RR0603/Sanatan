// "Point at the sky": turns the phone's orientation sensors into a view basis (ENU).
import { DEG, type Vec3 } from '../astro/core';

type Basis = { r: Vec3; u: Vec3; f: Vec3 };
type DOE = DeviceOrientationEvent & { webkitCompassHeading?: number; webkitCompassAccuracy?: number };

export interface OrientationSource {
  start(): Promise<'ok' | 'denied' | 'unsupported'>;
  stop(): void;
  basis(): Basis | null;
  /** true once a heading referenced to north is known */
  absolute: boolean;
}

const norm = (v: Vec3): Vec3 => { const n = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / n, v[1] / n, v[2] / n]; };
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/**
 * W3C device orientation: R = Rz(alpha) Rx(beta) Ry(gamma) maps device axes to earth axes
 * (x east, y north, z up when alpha is compass-referenced). The back camera looks along -z,
 * the top of the screen is +y; both are rotated by the screen orientation angle.
 */
export function basisFromEuler(alpha: number, beta: number, gamma: number, screenAngle: number): Basis {
  const a = alpha * DEG, b = beta * DEG, g = gamma * DEG;
  const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cg = Math.cos(g), sg = Math.sin(g);
  // columns of R (device x, y, z in earth frame)
  const X: Vec3 = [ca * cg - sa * sb * sg, sa * cg + ca * sb * sg, -cb * sg];
  const Y: Vec3 = [-sa * cb, ca * cb, sb];
  const Z: Vec3 = [ca * sg + sa * sb * cg, sa * sg - ca * sb * cg, cb * cg];
  const s = screenAngle * DEG, cs = Math.cos(s), ss = Math.sin(s);
  // screen right/up after the screen is rotated by `s` (90 = landscape, top of phone to the left)
  const r: Vec3 = [X[0] * cs - Y[0] * ss, X[1] * cs - Y[1] * ss, X[2] * cs - Y[2] * ss];
  const u: Vec3 = [X[0] * ss + Y[0] * cs, X[1] * ss + Y[1] * cs, X[2] * ss + Y[2] * cs];
  const f: Vec3 = [-Z[0], -Z[1], -Z[2]];
  return { r, u, f };
}

function smooth(prev: Basis | null, next: Basis, k: number): Basis {
  if (!prev) return next;
  const mix = (p: Vec3, q: Vec3): Vec3 => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k];
  const f = norm(mix(prev.f, next.f));
  let u = mix(prev.u, next.u);
  const r = norm(cross(f, u).map((x) => -x) as Vec3); // r = u x f
  u = norm(cross(r, f));
  return { r, u, f };
}

export function createOrientation(): OrientationSource {
  let current: Basis | null = null;
  let offset: number | null = null; // iOS: alpha -> compass correction
  let absEvent = false;
  const src: OrientationSource = {
    absolute: false,
    async start() {
      if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) return 'unsupported';
      const DOEc = DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> };
      if (typeof DOEc.requestPermission === 'function') {
        try { if ((await DOEc.requestPermission()) !== 'granted') return 'denied'; } catch { return 'denied'; }
      }
      window.addEventListener('deviceorientationabsolute', onAbs as EventListener, true);
      window.addEventListener('deviceorientation', onRel as EventListener, true);
      return 'ok';
    },
    stop() {
      window.removeEventListener('deviceorientationabsolute', onAbs as EventListener, true);
      window.removeEventListener('deviceorientation', onRel as EventListener, true);
      current = null; offset = null; absEvent = false; src.absolute = false;
    },
    basis: () => current,
  };
  const screenAngle = () => (screen.orientation?.angle ?? (window as unknown as { orientation?: number }).orientation ?? 0) as number;
  function apply(alpha: number, e: DOE) {
    if (e.beta == null || e.gamma == null) return;
    const b = basisFromEuler(alpha, e.beta, e.gamma, screenAngle());
    current = smooth(current, b, 0.25);
  }
  function onAbs(e: DOE) {
    if (e.alpha == null) return;
    absEvent = true; src.absolute = true;
    apply(e.alpha, e);
  }
  function onRel(e: DOE) {
    if (absEvent || e.alpha == null) return;
    if (typeof e.webkitCompassHeading === 'number' && e.webkitCompassHeading >= 0) {
      // compass heading of the device's pointing direction = 360 - alpha (in the compass frame)
      const want = (360 - e.webkitCompassHeading - e.alpha + 720) % 360;
      if (offset === null) offset = want;
      else {
        const d = ((want - offset + 540) % 360) - 180;
        offset = (offset + d * 0.08 + 360) % 360;
      }
      src.absolute = true;
      apply(e.alpha + offset, e);
    } else if ((e as DeviceOrientationEvent).absolute) {
      src.absolute = true;
      apply(e.alpha, e);
    } else {
      apply(e.alpha, e); // relative only: direction will drift from north
    }
  }
  return src;
}
