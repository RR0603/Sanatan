// Panchang: tithi, vara, nakshatra, yoga, karana, masa, samvat, sunrise/sunset. Sidereal = Lahiri.
import * as A from 'astronomy-engine';
import { lahiri, mod, tropicalLon } from './core';

export const NAK_SPAN = 360 / 27;
export const TITHIS = ['Pratipada', 'Dvitiya', 'Tritiya', 'Chaturthi', 'Panchami', 'Shashthi', 'Saptami', 'Ashtami', 'Navami', 'Dashami', 'Ekadashi', 'Dvadashi', 'Trayodashi', 'Chaturdashi'];
export const YOGAS = ['Vishkambha', 'Priti', 'Ayushman', 'Saubhagya', 'Shobhana', 'Atiganda', 'Sukarma', 'Dhriti', 'Shula', 'Ganda', 'Vriddhi', 'Dhruva', 'Vyaghata', 'Harshana', 'Vajra', 'Siddhi', 'Vyatipata', 'Variyana', 'Parigha', 'Shiva', 'Siddha', 'Sadhya', 'Shubha', 'Shukla', 'Brahma', 'Indra', 'Vaidhriti'];
const KARANA_MOVABLE = ['Bava', 'Balava', 'Kaulava', 'Taitila', 'Gara', 'Vanija', 'Vishti'];
export const VARAS: [string, string, string][] = [['Ravivara', 'रविवार', 'Sunday'], ['Somavara', 'सोमवार', 'Monday'], ['Mangalavara', 'मंगलवार', 'Tuesday'], ['Budhavara', 'बुधवार', 'Wednesday'], ['Guruvara', 'गुरुवार', 'Thursday'], ['Shukravara', 'शुक्रवार', 'Friday'], ['Shanivara', 'शनिवार', 'Saturday']];
export const MASAS = ['Chaitra', 'Vaishakha', 'Jyeshtha', 'Ashadha', 'Shravana', 'Bhadrapada', 'Ashvina', 'Kartika', 'Margashirsha', 'Pausha', 'Magha', 'Phalguna'];

export function tithiName(i: number): string {
  if (i === 14) return 'Purnima';
  if (i === 29) return 'Amavasya';
  return TITHIS[i % 15];
}
export function karanaName(half: number): string {
  if (half === 0) return 'Kimstughna';
  if (half >= 57) return ['Shakuni', 'Chatushpada', 'Naga'][half - 57];
  return KARANA_MOVABLE[(half - 1) % 7];
}

/** Calendar parts of an instant in an IANA time zone */
export function zoned(ms: number, tz: string) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric', weekday: 'short' })
      .formatToParts(new Date(ms)).map((x) => [x.type, x.value]),
  );
  const y = +p.year, mo = +p.month, d = +p.day, h = +p.hour, mi = +p.minute, s = +p.second;
  const offsetMs = Date.UTC(y, mo - 1, d, h, mi, s) - Math.floor(ms / 1000) * 1000;
  const wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday);
  return { y, mo, d, h, mi, s, wd, offsetMs, midnight: Date.UTC(y, mo - 1, d) - offsetMs };
}

export interface Panchang {
  sunSid: number; moonSid: number; ayanamsa: number;
  tithi: number; tithiName: string; paksha: 'Shukla' | 'Krishna'; tithiFrac: number;
  nakshatra: number; pada: number; nakFrac: number;
  yoga: number; yogaFrac: number;
  karana: string;
  vara: number;
  sunrise: number | null; sunset: number | null; moonrise: number | null; moonset: number | null;
  masa: string; adhika: boolean; masaIndex: number;
  /** North Indian (purnimanta) month: one ahead of amanta during Krishna paksha */
  masaPurnimanta: string;
  vikram: number; shaka: number;
}

const riseCache = new Map<string, { sunrise: number | null; sunset: number | null; moonrise: number | null; moonset: number | null }>();
function riseSet(midnight: number, lat: number, lon: number) {
  const key = `${midnight}|${lat}|${lon}`;
  let v = riseCache.get(key);
  if (!v) {
    const obs = new A.Observer(lat, lon, 0);
    const t0 = A.MakeTime(new Date(midnight));
    const f = (b: A.Body, dir: 1 | -1) => A.SearchRiseSet(b, obs, dir, t0, 1)?.date.getTime() ?? null;
    v = { sunrise: f(A.Body.Sun, 1), sunset: f(A.Body.Sun, -1), moonrise: f(A.Body.Moon, 1), moonset: f(A.Body.Moon, -1) };
    if (riseCache.size > 64) riseCache.clear();
    riseCache.set(key, v);
  }
  return v;
}

const masaCache = new Map<number, { masaIndex: number; adhika: boolean; startMs: number }>();
/** Amanta lunar month: named from the sidereal rashi of the Sun at the new moon that opens it. */
export function masaAt(ms: number) {
  const prevNew = A.SearchMoonPhase(0, A.MakeTime(new Date(ms - 31 * 864e5)), 32);
  let start = prevNew!;
  for (;;) {
    const n = A.SearchMoonPhase(0, start.AddDays(1), 32)!;
    if (n.date.getTime() > ms) break;
    start = n;
  }
  const key = Math.round(start.ut * 10);
  const hit = masaCache.get(key);
  if (hit) return hit;
  const next = A.SearchMoonPhase(0, start.AddDays(1), 32)!;
  const sign = (t: A.AstroTime) => Math.floor(mod(tropicalLon(A.Body.Sun, t) - lahiri(t), 360) / 30);
  const s0 = sign(start), s1 = sign(next);
  const adhika = s0 === s1; // no sankranti inside the month
  const masaIndex = mod(s0 + 1, 12); // Sun in Meena (11) at the new moon -> Chaitra (0)
  const v = { masaIndex, adhika, startMs: start.date.getTime() };
  masaCache.set(key, v);
  return v;
}

export function panchang(ms: number, lat: number, lon: number, tz: string): Panchang {
  const time = A.MakeTime(new Date(ms));
  const ay = lahiri(time);
  const sunT = tropicalLon(A.Body.Sun, time), moonT = tropicalLon(A.Body.Moon, time);
  const sunSid = mod(sunT - ay, 360), moonSid = mod(moonT - ay, 360);
  const elong = mod(moonT - sunT, 360);
  const tithi = Math.floor(elong / 12);
  const half = Math.floor(elong / 6);
  const yv = mod(sunSid + moonSid, 360);
  const z = zoned(ms, tz);
  const rs = riseSet(z.midnight, lat, lon);
  let vara = z.wd;
  if (rs.sunrise && ms < rs.sunrise) vara = mod(vara - 1, 7); // the Hindu day runs sunrise to sunrise
  const m = masaAt(ms);
  const g = z.y;
  // Vikram Samvat turns over at Chaitra Shukla Pratipada; Shaka Samvat with Chaitra too (amanta reckoning).
  // March/April straddle the new year: Chaitra (0) or Vaishakha (1) means it has begun, Phalguna (11) that it has not.
  const yearStarted = z.mo >= 5 || (z.mo >= 3 && m.masaIndex <= 2);
  const vikram = g + (yearStarted ? 57 : 56);
  return {
    sunSid, moonSid, ayanamsa: ay,
    tithi, tithiName: tithiName(tithi), paksha: tithi < 15 ? 'Shukla' : 'Krishna', tithiFrac: (elong % 12) / 12,
    nakshatra: Math.floor(moonSid / NAK_SPAN), pada: Math.floor((moonSid % NAK_SPAN) / (NAK_SPAN / 4)) + 1, nakFrac: (moonSid % NAK_SPAN) / NAK_SPAN,
    yoga: Math.floor(yv / NAK_SPAN), yogaFrac: (yv % NAK_SPAN) / NAK_SPAN,
    karana: karanaName(half),
    vara,
    ...rs,
    masa: MASAS[m.masaIndex], adhika: m.adhika, masaIndex: m.masaIndex,
    // An adhika month is inserted whole (Shukla Pratipada to Amavasya) in both reckonings, so its Krishna paksha keeps the same name.
    masaPurnimanta: MASAS[tithi < 15 || m.adhika ? m.masaIndex : mod(m.masaIndex + 1, 12)],
    vikram, shaka: vikram - 135,
  };
}
