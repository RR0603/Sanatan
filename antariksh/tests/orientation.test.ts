import { describe, expect, it } from 'vitest';
import { basisFromEuler } from '../src/sensors/orientation';
import { azAlt } from '../src/astro/core';

const close = (a: number[], b: number[]) => a.forEach((x, i) => expect(x).toBeCloseTo(b[i], 6));

describe('device orientation to view', () => {
  it('upright phone, alpha 0: camera looks north at the horizon, screen up is zenith', () => {
    const b = basisFromEuler(0, 90, 0, 0);
    close(b.f, [0, 1, 0]); close(b.u, [0, 0, 1]); close(b.r, [1, 0, 0]);
  });
  it('alpha 90 turns the phone to face west (heading = 360 - alpha)', () => {
    const { az } = azAlt(basisFromEuler(90, 90, 0, 0).f);
    expect(az).toBeCloseTo(270, 6);
  });
  it('tilting up (beta 135) raises the view 45 degrees', () => {
    const { alt } = azAlt(basisFromEuler(0, 135, 0, 0).f);
    expect(alt).toBeCloseTo(45, 6);
  });
  it('landscape (screen angle 90): screen up is still the zenith when the phone is upright on its side', () => {
    // phone upright, rotated so its top points left: gamma -90 about its own y axis
    const b = basisFromEuler(0, 0, -90, 90);
    close(b.u, [0, 0, 1]);
    expect(Math.abs(b.f[2])).toBeLessThan(1e-9);
  });
});
