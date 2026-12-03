// Living Sanatan's content: nakshatras, rashis, grahas, special stars, places.
import raw from './content.json';
import type { GrahaId } from '../astro/core';

export interface Asterism { s: number[]; l: [number, number][]; y: number }
export interface Nakshatra { id: string; name: string; dev: string; deity: string; symbol: string; lord: string; text: string; stars: string; asterism: Asterism }
export interface Special { id: string; name: string; dev: string; kind: string; text: string; facts?: [string, string][]; q?: string; labels?: string[]; asterism?: Asterism }
export interface Rashi { id: string; name: string; dev: string; meaning: string; lord: string; element: string; start: number }
export interface Graha { id: GrahaId; body: string | null; name: string; dev: string; west: string; col: string; text: string }
export interface Place { name: string; lat: number; lon: number; note: string; tz: string }

export const NAKSHATRAS = raw.nakshatras as unknown as Nakshatra[];
export const SPECIAL = raw.special as unknown as Special[];
export const RASHIS = raw.rashis as Rashi[];
export const GRAHAS = raw.grahas as unknown as Graha[];

export const ZODIAC_WEST = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];
export const ZODIAC_GLYPH = ['♈', '♉', '♊', '♋', '♌', '♍', '♎', '♏', '♐', '♑', '♒', '♓'];

/** Directions: azimuth, Devanagari, Sanskrit, English, dikpala */
export const DIK: [number, string, string, string, string][] = [
  [0, 'उत्तर', 'Uttara', 'N', 'Kubera'], [45, 'ईशान', 'Ishana', 'NE', 'Ishana'], [90, 'पूर्व', 'Purva', 'E', 'Indra'], [135, 'आग्नेय', 'Agneya', 'SE', 'Agni'],
  [180, 'दक्षिण', 'Dakshina', 'S', 'Yama'], [225, 'नैऋत्य', 'Nairritya', 'SW', 'Nirriti'], [270, 'पश्चिम', 'Paschima', 'W', 'Varuna'], [315, 'वायव्य', 'Vayavya', 'NW', 'Vayu'],
];

const WORLD: Place[] = [
  { name: 'London', lat: 51.5072, lon: -0.1276, note: '', tz: 'Europe/London' },
  { name: 'New York', lat: 40.7128, lon: -74.006, note: '', tz: 'America/New_York' },
  { name: 'Toronto', lat: 43.6532, lon: -79.3832, note: '', tz: 'America/Toronto' },
  { name: 'San Francisco', lat: 37.7749, lon: -122.4194, note: '', tz: 'America/Los_Angeles' },
  { name: 'Dubai', lat: 25.2048, lon: 55.2708, note: '', tz: 'Asia/Dubai' },
  { name: 'Singapore', lat: 1.3521, lon: 103.8198, note: '', tz: 'Asia/Singapore' },
  { name: 'Kathmandu', lat: 27.7172, lon: 85.324, note: 'Pashupatinath', tz: 'Asia/Kathmandu' },
  { name: 'Sydney', lat: -33.8688, lon: 151.2093, note: '', tz: 'Australia/Sydney' },
];
export const PLACES: Place[] = [...(raw.places as Place[]), ...WORLD];

export const grahaById = (id: string) => GRAHAS.find((g) => g.id === id)!;
