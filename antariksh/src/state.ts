// App state, persisted settings (on this device only).
import { PLACES, type Place } from './content';

export type ViewMode = 'vedic' | 'western' | 'both';
export type Layers = {
  nak: boolean; rashi: boolean; graha: boolean; asterisms: boolean; constellations: boolean;
  mw: boolean; dik: boolean; ground: boolean; atm: boolean; labels: boolean; grid: boolean; night: boolean;
};
export type Selection =
  | { kind: 'nakshatra'; id: string }
  | { kind: 'rashi'; id: string }
  | { kind: 'graha'; id: string }
  | { kind: 'special'; id: string }
  | { kind: 'star'; hip: number }
  | { kind: 'constellation'; id: string }
  | null;

export interface State {
  az: number; alt: number; fov: number;
  place: Place;
  t: number; live: boolean; rate: number;
  mode: ViewMode;
  L: Layers;
  sensor: boolean; camera: boolean; cameraFov: number;
  sel: Selection;
}

const KEY = 'antariksh:v1';
export const state: State = {
  az: 90, alt: 30, fov: 110,
  place: PLACES[0],
  t: Date.now(), live: true, rate: 1,
  mode: 'vedic',
  L: { nak: true, rashi: true, graha: true, asterisms: true, constellations: true, mw: true, dik: true, ground: true, atm: true, labels: true, grid: false, night: false },
  sensor: false, camera: false, cameraFov: 70,
  sel: null,
};

try {
  const s = JSON.parse(localStorage.getItem(KEY) || 'null');
  if (s) {
    if (s.place && typeof s.place.lat === 'number') state.place = s.place;
    if (s.L) Object.assign(state.L, s.L);
    if (s.mode) state.mode = s.mode;
    if (s.cameraFov) state.cameraFov = s.cameraFov;
  }
} catch { /* storage unavailable */ }

export function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify({ place: state.place, L: state.L, mode: state.mode, cameraFov: state.cameraFov }));
  } catch { /* storage unavailable */ }
}

/** Listeners for redraw / UI refresh */
const subs = new Set<() => void>();
export const onChange = (f: () => void) => (subs.add(f), () => subs.delete(f));
export const changed = () => subs.forEach((f) => f());
