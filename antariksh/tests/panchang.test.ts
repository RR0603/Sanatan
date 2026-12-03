import { describe, expect, it } from 'vitest';
import { panchang, zoned } from '../src/astro/panchang';
import * as A from 'astronomy-engine';
import { lahiri } from '../src/astro/core';

const DELHI = [28.6139, 77.209, 'Asia/Kolkata'] as const;
const at = (iso: string) => panchang(Date.parse(iso), ...DELHI);

describe('panchang against published calendar dates', () => {
  it('Ugadi / Gudi Padwa 2025: Chaitra Shukla Pratipada, Vikram Samvat 2082 begins', () => {
    const p = at('2025-03-30T12:00:00+05:30');
    expect(p.tithiName).toBe('Pratipada');
    expect(p.paksha).toBe('Shukla');
    expect(p.masa).toBe('Chaitra');
    expect(p.vikram).toBe(2082);
    expect(p.vara).toBe(0); // Sunday
  });
  it('the day before Ugadi 2025 is still Samvat 2081 (Phalguna Amavasya)', () => {
    const p = at('2025-03-29T12:00:00+05:30');
    expect(p.tithiName).toBe('Amavasya');
    expect(p.masa).toBe('Phalguna');
    expect(p.vikram).toBe(2081);
  });
  it('Diwali 2025 (21 Oct noon): Amavasya, Ashvina amanta = Kartika purnimanta', () => {
    const p = at('2025-10-21T12:00:00+05:30');
    expect(p.tithiName).toBe('Amavasya');
    expect(p.masa).toBe('Ashvina');
    expect(p.masaPurnimanta).toBe('Kartika');
  });
  it('Holi 2026 (3 Mar morning): Phalguna Purnima', () => {
    const p = at('2026-03-03T10:00:00+05:30');
    expect(p.tithiName).toBe('Purnima');
    expect(p.masa).toBe('Phalguna');
  });
  it('Delhi sunrise on 30 Mar 2025 is about 06:13 IST', () => {
    const p = at('2025-03-30T12:00:00+05:30');
    const z = zoned(p.sunrise!, 'Asia/Kolkata');
    expect(z.h * 60 + z.mi).toBeGreaterThanOrEqual(6 * 60 + 11);
    expect(z.h * 60 + z.mi).toBeLessThanOrEqual(6 * 60 + 16);
  });
  it('vara changes at sunrise, not midnight', () => {
    const before = at('2026-12-03T05:00:00+05:30'); // Thursday civil, before sunrise
    const after = at('2026-12-03T08:00:00+05:30');
    expect(before.vara).toBe(3); // still Budhavara
    expect(after.vara).toBe(4); // Guruvara
  });
});

describe('Lahiri ayanamsa', () => {
  it('is 23°51\' (about 23.857°) at J2000 and about 24.2° in 2025', () => {
    expect(lahiri(A.MakeTime(new Date('2000-01-01T12:00:00Z')))).toBeCloseTo(23.857, 2);
    expect(lahiri(A.MakeTime(new Date('2025-01-01T00:00:00Z')))).toBeCloseTo(24.207, 1);
  });
});
