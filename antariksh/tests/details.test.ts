import { describe, expect, it } from 'vitest';
import * as A from 'astronomy-engine';
import { asStar, bodyDetails, bvToKelvin, fmtDeg, fmtRA, riseTransitSet } from '../src/astro/details';
import { frames } from '../src/astro/core';

describe('object details', () => {
  it('formats RA and Dec', () => {
    expect(fmtRA(5.9195)).toBe('5h 55m 10s');
    expect(fmtDeg(7.407)).toBe('+7° 24′ 25″');
    expect(fmtDeg(-16.716)).toBe('−16° 42′ 58″');
  });
  it('Moon distance and size are in the real range', () => {
    const f = frames(new Date('2026-12-04T06:30:00Z'), 28.6139, 77.209);
    const d = bodyDetails(A.Body.Moon, f);
    expect(d.distKm!).toBeGreaterThan(350_000);
    expect(d.distKm!).toBeLessThan(410_000);
    expect(d.size! * 60).toBeGreaterThan(29);
    expect(d.size! * 60).toBeLessThan(34.5);
  });
  it('Sun transits Delhi near local noon (12:11 IST on 4 Dec 2026, KundaliMCP madhyahna)', () => {
    const f = frames(new Date('2026-12-04T06:30:00Z'), 28.6139, 77.209);
    const r = riseTransitSet(A.Body.Sun, f.obs, Date.parse('2026-12-04T00:00:00+05:30'));
    expect(Math.abs(r.transit! - Date.parse('2026-12-04T12:11:16+05:30'))).toBeLessThan(60_000);
    expect(r.rise! < r.transit! && r.transit! < r.set!).toBe(true);
  });
  it('Polaris never sets from Delhi; Canopus (Agastya) rises low', () => {
    const f = frames(new Date('2026-12-04T06:30:00Z'), 28.6139, 77.209);
    const mid = Date.parse('2026-12-04T00:00:00+05:30');
    expect(riseTransitSet(asStar(2.5303, 89.2641), f.obs, mid).always).toBe('up');
    const c = riseTransitSet(asStar(6.3992, -52.6957), f.obs, mid);
    expect(c.rise).not.toBeNull();
    expect(c.transitAlt!).toBeGreaterThan(8);
    expect(c.transitAlt!).toBeLessThan(10);
  });
  it('B−V to temperature: the Sun (0.65) is about 5800 K', () => {
    expect(Math.abs(bvToKelvin(0.65) - 5800)).toBeLessThan(150);
  });
});

describe('rise, transit, set order', () => {
  it('Shani on 4 Dec 2026 (Delhi): the set follows the rise, after midnight', () => {
    const f = frames(new Date('2026-12-04T06:30:00Z'), 28.6139, 77.209);
    const r = riseTransitSet(A.Body.Saturn, f.obs, Date.parse('2026-12-04T00:00:00+05:30'));
    expect(r.rise! < r.transit! && r.transit! < r.set!).toBe(true);
    expect(r.set! - Date.parse('2026-12-05T00:00:00+05:30')).toBeGreaterThan(0);
  });
});

describe('an arc that rises late in the evening', () => {
  it('transit and set come after the rise, on the next day', () => {
    // Regulus rises near 22:30 IST from Delhi in early December
    const f = frames(new Date('2026-12-04T06:30:00Z'), 28.6139, 77.209);
    const mid = Date.parse('2026-12-04T00:00:00+05:30');
    const r = riseTransitSet(asStar(10.1395, 11.9672), f.obs, mid);
    expect(r.rise! < r.transit! && r.transit! < r.set!).toBe(true);
    expect(r.transit! - mid).toBeGreaterThan(86400000);
  });
});
