import { describe, expect, it } from 'vitest';
import * as A from 'astronomy-engine';
import { azAlt, frames, grahas, mul, radec } from '../src/astro/core';

describe('sky frames', () => {
  const date = new Date('2026-12-03T15:00:00Z');
  const f = frames(date, 28.6139, 77.209);
  it('J2000 -> local matches astronomy-engine Horizon for Jupiter', () => {
    const eqd = A.Equator(A.Body.Jupiter, f.time, f.obs, true, true);
    const hor = A.Horizon(f.time, f.obs, eqd.ra, eqd.dec);
    const g = grahas(f).find((x) => x.id === 'guru')!;
    expect(g.az).toBeCloseTo(hor.azimuth, 1);
    expect(g.alt).toBeCloseTo(hor.altitude, 1);
  });
  it('Polaris sits at an altitude close to the latitude', () => {
    const v = mul(f.eqj, radec(37.95, 89.26));
    const { alt, az } = azAlt(v);
    expect(alt).toBeGreaterThan(27.5);
    expect(alt).toBeLessThan(29.8);
    expect(Math.min(az, 360 - az)).toBeLessThan(1.5);
  });
  it('Rahu and Ketu are opposite and retrograde', () => {
    const g = grahas(f);
    const r = g.find((x) => x.id === 'rahu')!, k = g.find((x) => x.id === 'ketu')!;
    expect(Math.abs(((r.sid - k.sid + 360) % 360) - 180)).toBeLessThan(1e-9);
    expect(r.retro && k.retro).toBe(true);
  });
});
