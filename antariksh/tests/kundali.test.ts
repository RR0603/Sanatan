import { describe, expect, it } from 'vitest';
import { panchang } from '../src/astro/panchang';
import fixture from './fixtures/kundali-panchang.json';

// Cross-check against an independent Jyotish engine (KundaliMCP). Each change instant is checked
// 3 minutes either side, so our values must flip within ±3 minutes of the engine's.
const MARGIN = 3 * 60_000;

describe.each(fixture.days)('KundaliMCP cross-check: $place $date', (d) => {
  const p = (ms: number) => panchang(ms, d.lat, d.lon, d.tz);
  const noon = Date.parse(`${d.date}T12:00:00+05:30`);

  it('ayanamsa within 0.01°', () => {
    expect(Math.abs(p(noon).ayanamsa - d.ayanamsa)).toBeLessThan(0.01);
  });
  it('sunrise and sunset within 2 minutes; vara at noon', () => {
    const q = p(noon);
    expect(Math.abs((q.sunrise ?? 0) - Date.parse(d.sunrise))).toBeLessThan(120_000);
    expect(Math.abs((q.sunset ?? 0) - Date.parse(d.sunset))).toBeLessThan(120_000);
    expect(q.vara).toBe(d.vara_at_noon);
  });
  it.each(d.changes)('$kind changes at $at', (c) => {
    const t = Date.parse(c.at);
    const pick = (ms: number) => { const q = p(ms); return c.kind === 'karana' ? q.karana : q[c.kind as 'tithi' | 'nakshatra' | 'yoga']; };
    expect(pick(t - MARGIN)).toBe(c.from);
    expect(pick(t + MARGIN)).toBe(c.to);
  });
  if ('masa_at_noon' in d && d.masa_at_noon) {
    const m = d.masa_at_noon;
    it('masa, adhika and samvat', () => {
      const q = p(noon);
      expect(q.masa).toBe(m.amanta);
      expect(q.masaPurnimanta).toBe(m.purnimanta);
      expect(q.adhika).toBe(m.adhika);
      expect(q.vikram).toBe(m.vikram);
      expect(q.shaka).toBe(m.shaka);
    });
  }
});
