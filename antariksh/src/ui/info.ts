// Content of the bottom sheet: object details, panchang, places, about, Plus.
import * as A from 'astronomy-engine';
import { azAlt, mod, mul, RAD, type Frames, type GrahaPos } from '../astro/core';
import { NAK_SPAN, VARAS, YOGAS, panchang, zoned } from '../astro/panchang';
import { GRAHAS, NAKSHATRAS, PLACES, RASHIS, SPECIAL, ZODIAC_WEST, grahaById } from '../content';
import type { Selection, State } from '../state';
import { starName, type Sky } from '../sky-data';
import { asStar, bodyDetails, bvToKelvin, fmtDeg, fmtRA, fmtSize, riseTransitSet } from '../astro/details';

export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const dms = (deg: number) => { const d = Math.floor(deg), m = Math.floor((deg - d) * 60); return `${d}°${String(m).padStart(2, '0')}′`; };
export const fmtTime = (ms: number | null, tz: string) => (ms == null ? '—' : new Intl.DateTimeFormat('en-IN', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(ms));
const tzAbbr = (ms: number, tz: string) => new Intl.DateTimeFormat('en-IN', { timeZone: tz, timeZoneName: 'short' }).formatToParts(ms).find((p) => p.type === 'timeZoneName')?.value ?? '';
const compass = (az: number) => ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(az / 45) % 8];
const head = (title: string, dev: string, kind: string) => `<header class="sh-head"><p class="kind">${esc(kind)}</p><h2>${esc(title)} <span class="dev">${esc(dev)}</span></h2></header>`;
const facts = (rows: [string, string][]) => `<dl class="facts">${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join('')}</dl>`;
const lsLink = (q: string) => `<p class="more"><a href="https://www.livingsanatan.com/?s=${encodeURIComponent(q)}" target="_blank" rel="noopener">Read about ${esc(q)} on Living Sanatan →</a></p>`;
const altLine = (v: [number, number, number]) => { const { az, alt } = azAlt(v); return alt >= 0 ? `${alt.toFixed(0)}° up, toward ${compass(az)} (${az.toFixed(0)}°)` : `Below the horizon (${alt.toFixed(0)}°)`; };
export const sidPos = (sid: number) => `${RASHIS[Math.floor(sid / 30)].name} ${dms(sid % 30)} · ${NAKSHATRAS[Math.floor(sid / NAK_SPAN)].name} pada ${Math.floor((sid % NAK_SPAN) / (NAK_SPAN / 4)) + 1}`;

const astro = (rows: [string, string][]) => `<h3 class="sub">Astronomy</h3>` + facts(rows);
const azAltRow = (v: [number, number, number]): [string, string] => { const { az, alt } = azAlt(v); return ['Azimuth · altitude', `${fmtDeg(az, false)} · ${fmtDeg(alt)}`]; };
const rtsRow = (body: A.Body, f: Frames, st: State): [string, string] => {
  const tz = st.place.tz;
  const r = riseTransitSet(body, f.obs, zoned(st.t, tz).midnight);
  if (r.always === 'up') return ['Rise · transit · set', `Above the horizon all day · transit ${fmtTime(r.transit, tz)}`];
  if (r.always === 'down') return ['Rise · transit · set', 'Below the horizon all day'];
  const alt = r.transitAlt != null ? ` (${r.transitAlt.toFixed(0)}° up)` : '';
  const mid = zoned(st.t, tz).midnight;
  const t = (ms: number | null) => fmtTime(ms, tz) + (ms != null && ms - mid >= 86400000 ? ' (next day)' : '');
  return ['Rise · transit · set', `${t(r.rise)} · ${t(r.transit)}${alt} · ${t(r.set)}`];
};
const fmtDist = (km: number, au: number) => km < 2e6 ? `${Math.round(km).toLocaleString('en-IN')} km` : `${au.toFixed(3)} AU (${(km / 1e6).toLocaleString('en-IN', { maximumFractionDigits: 0 })} million km)`;

export function selectionHtml(sel: NonNullable<Selection>, st: State, f: Frames, gr: GrahaPos[], sky: Sky): string {
  const vedic = st.mode !== 'western';
  switch (sel.kind) {
    case 'nakshatra': {
      const k = NAKSHATRAS.findIndex((n) => n.id === sel.id);
      const n = NAKSHATRAS[k];
      const lord = GRAHAS.find((g) => g.name === n.lord) ?? grahaById('surya');
      const from = k * NAK_SPAN, to = from + NAK_SPAN;
      const here = gr.filter((g) => Math.floor(g.sid / NAK_SPAN) === k).map((g) => grahaById(g.id).name);
      const yi = sky.index.get(n.asterism.s[n.asterism.y]);
      const rows: [string, string][] = [
        ['Deity', esc(n.deity)], ['Symbol', esc(n.symbol)], ['Lord', `${esc(n.lord)} <span class="dev">${esc(lord.dev)}</span>`],
        ['Span', `${dms(from)} – ${dms(to)} sidereal · ${RASHIS[Math.floor(from / 30)].name}${Math.floor(from / 30) !== Math.floor((to - 0.001) / 30) ? ' – ' + RASHIS[Math.floor((to - 0.001) / 30)].name : ''}`],
        ['Stars', esc(n.stars)],
      ];
      if (yi !== undefined) rows.push(['Yogatara', `${esc(starName(sky, sky.hip[yi]))}, magnitude ${sky.mag[yi].toFixed(1)}`], ['In the sky now', altLine(mul(f.eqj, sky.vec, yi * 3))]);
      rows.push(['Grahas here now', here.length ? esc(here.join(', ')) : 'None']);
      return head(n.name, n.dev, `Nakshatra ${k + 1} of 27`) + `<p class="lead">${esc(n.text)}</p>` + facts(rows) + lsLink(n.name);
    }
    case 'special': {
      const s = SPECIAL.find((x) => x.id === sel.id)!;
      const rows: [string, string][] = (s.facts ?? []).map(([a, b]) => [a, esc(b)]);
      if (s.labels) rows.push(['Stars', esc(s.labels.join(', '))]);
      const i = s.asterism ? sky.index.get(s.asterism.s[s.asterism.y]) : undefined;
      if (i !== undefined) rows.push(['In the sky now', altLine(mul(f.eqj, sky.vec, i * 3))]);
      return head(s.name, s.dev, s.kind) + `<p class="lead">${esc(s.text)}</p>` + facts(rows) + lsLink(s.q || s.name);
    }
    case 'rashi': {
      const k = RASHIS.findIndex((r) => r.id === sel.id);
      const r = RASHIS[k];
      const here = gr.filter((g) => Math.floor(g.sid / 30) === k).map((g) => grahaById(g.id).name);
      const naks = NAKSHATRAS.filter((_, i) => i * NAK_SPAN < (k + 1) * 30 && (i + 1) * NAK_SPAN > k * 30).map((n) => n.name);
      return head(r.name, r.dev, `Rashi ${k + 1} of 12 · sidereal`) + facts([
        ['Meaning', esc(r.meaning)], ['Lord', esc(r.lord)], ['Element', esc(r.element)], ['Span', `${k * 30}° – ${k * 30 + 30}° sidereal (Lahiri)`],
        ['Western sign', `${ZODIAC_WEST[k]} (tropical ${ZODIAC_WEST[k]} starts about ${Math.round(f.ayanamsa)}° earlier)`],
        ['Nakshatras', esc(naks.join(', '))], ['Grahas here now', here.length ? esc(here.join(', ')) : 'None'],
      ]) + lsLink(r.name);
    }
    case 'graha': {
      const g = gr.find((x) => x.id === sel.id)!;
      const meta = grahaById(g.id);
      const rows: [string, string][] = [
        ['Western', esc(meta.west)],
        ['Sidereal place', sidPos(g.sid)],
        ['Tropical longitude', `${dms(g.trop)} · ${ZODIAC_WEST[Math.floor(g.trop / 30)]}`],
        ['In the sky now', altLine(g.v)],
      ];
      if (g.retro && g.id !== 'rahu' && g.id !== 'ketu') rows.push(['Motion', 'Vakri (retrograde) ℞']);
      if (g.mag != null) rows.push(['Brightness', `magnitude ${g.mag.toFixed(1)}`]);
      if (g.id === 'chandra' && g.illum != null) rows.push(['Phase', `${Math.round(g.illum * 100)}% lit · ${g.phase! < 180 ? 'waxing (Shukla)' : 'waning (Krishna)'}`]);
      let extra = '';
      if (meta.body) {
        const body = meta.body as A.Body;
        const d = bodyDetails(body, f);
        const ar: [string, string][] = [
          rtsRow(body, f, st),
          ['RA · Dec (J2000)', `${fmtRA(d.raJ2000)} · ${fmtDeg(d.decJ2000)}`],
          ['RA · Dec (of date)', `${fmtRA(d.raDate)} · ${fmtDeg(d.decDate)}`],
          azAltRow(g.v),
        ];
        if (d.distKm != null && d.distAU != null) ar.push(['Distance', fmtDist(d.distKm, d.distAU)]);
        if (d.size != null) ar.push(['Apparent size', fmtSize(d.size)]);
        if (d.elongation != null) ar.push(['Angle from the Sun', `${d.elongation.toFixed(1)}°`]);
        ar.push(['Western constellation', esc(A.Constellation(d.raJ2000, d.decJ2000).name)]);
        extra = astro(ar);
      }
      return head(vedic ? meta.name : meta.west, vedic ? meta.dev : meta.name, 'Graha') + `<p class="lead">${esc(meta.text)}</p>` + facts(rows) + extra + lsLink(meta.name);
    }
    case 'star': {
      const i = sky.index.get(sel.hip)!;
      const [name, desig] = sky.names[sel.hip] ?? ['', ''];
      const ra = sky.ra[i], dec = sky.dec[i];
      const ecl = A.RotateVector(A.Rotation_EQJ_ECT(f.time), new A.Vector(sky.vec[i * 3], sky.vec[i * 3 + 1], sky.vec[i * 3 + 2], f.time));
      const trop = mod(Math.atan2(ecl.y, ecl.x) * RAD, 360);
      const sid = mod(trop - f.ayanamsa, 360);
      const con = A.Constellation(ra / 15, dec);
      return head(name || desig || `HIP ${sel.hip}`, name && desig ? desig : '', 'Star') + facts([
        ['Brightness', `magnitude ${sky.mag[i].toFixed(2)}`],
        ['Sidereal longitude', sidPos(sid)],
        ['Western constellation', esc(con.name)],
        ['In the sky now', altLine(mul(f.eqj, sky.vec, i * 3))],
      ]) + astro([
        rtsRow(asStar(ra / 15, dec), f, st),
        ['RA · Dec (J2000)', `${fmtRA(ra / 15)} · ${fmtDeg(dec)}`],
        azAltRow(mul(f.eqj, sky.vec, i * 3)),
        ['Colour index (B−V)', `${sky.bv[i].toFixed(2)} · about ${bvToKelvin(sky.bv[i]).toLocaleString('en-IN')} K surface`],
        ['Catalogue', `Hipparcos ${sel.hip}`],
      ]);
    }
    case 'constellation': {
      const cn = sky.cnames[sel.id];
      return head(cn.n, cn.la !== cn.n ? cn.la : '', 'Western constellation (IAU)') + facts([['In the sky now', altLine(mul(f.eqj, [Math.cos(cn.p[1] / RAD) * Math.cos(cn.p[0] / RAD), Math.cos(cn.p[1] / RAD) * Math.sin(cn.p[0] / RAD), Math.sin(cn.p[1] / RAD)]))]]);
    }
  }
}

export function panchangHtml(st: State, gr: GrahaPos[]): string {
  const { lat, lon, tz, name } = st.place;
  const p = panchang(st.t, lat, lon, tz);
  const z = zoned(st.t, tz);
  const bar = (frac: number) => `<span class="bar"><i style="width:${Math.round(frac * 100)}%"></i></span>`;
  const cell = (k: string, v: string, sub: string, dev = '', frac?: number) => `<div class="pc"><p class="k">${esc(k)}</p><p class="v">${esc(v)} ${dev ? `<span class="dev">${esc(dev)}</span>` : ''}</p><p class="s">${esc(sub)}</p>${frac != null ? bar(frac) : ''}</div>`;
  const n = NAKSHATRAS[p.nakshatra];
  const date = new Intl.DateTimeFormat('en-IN', { timeZone: tz, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(st.t);
  const rows = gr.map((g) => {
    const m = grahaById(g.id);
    return `<tr><td>${esc(m.name)} <span class="dev">${esc(m.dev)}</span></td><td>${sidPos(g.sid)}${g.retro && g.id !== 'rahu' && g.id !== 'ketu' ? ' ℞' : ''}</td></tr>`;
  }).join('');
  return head('Panchang', 'पञ्चाङ्ग', `${name} · ${date} · ${fmtTime(st.t, tz)} ${tzAbbr(st.t, tz)}`) +
    `<div class="pgrid">
    ${cell('Tithi', `${p.paksha} ${p.tithiName}`, `${Math.round(p.tithiFrac * 100)}% elapsed`, '', p.tithiFrac)}
    ${cell('Vara', VARAS[p.vara][0], 'Sunrise to sunrise', VARAS[p.vara][1])}
    ${cell('Nakshatra', n.name, `Pada ${p.pada} · lord ${n.lord}`, n.dev, p.nakFrac)}
    ${cell('Yoga', YOGAS[p.yoga], `${Math.round(p.yogaFrac * 100)}% elapsed`, '', p.yogaFrac)}
    ${cell('Karana', p.karana, 'Half of the tithi')}
    ${cell('Masa', `${p.adhika ? 'Adhika ' : ''}${p.masa}`, `Amanta · ${p.adhika && p.masaPurnimanta === p.masa ? 'Adhika ' : ''}${p.masaPurnimanta} in the purnimanta reckoning`)}
    ${cell('Samvat', `Vikram ${p.vikram}`, `Shaka ${p.shaka}`)}
    ${cell('Sunrise · Sunset', `${fmtTime(p.sunrise, tz)} · ${fmtTime(p.sunset, tz)}`, `Moon ${fmtTime(p.moonrise, tz)} · ${fmtTime(p.moonset, tz)}`)}
    ${cell('Ayanamsa', dms(p.ayanamsa), 'Lahiri (Chitrapaksha)')}
    </div>
    <h3>Grahas · sidereal</h3><table class="gtable">${rows}</table>
    <div class="plus-teaser"><p><b>Antariksh Plus</b> · Rahu Kaal, Choghadiya, Muhurta and tithi end times. <span class="soon">Coming soon · ₹11</span></p></div>
    <p class="note">Calculated on your device for ${esc(name)} (${lat.toFixed(2)}°, ${lon.toFixed(2)}°). ${z.d}/${z.mo}/${z.y}. Traditions differ on some limbs; check your family panchang for vrat and muhurta.</p>`;
}

export function placesHtml(st: State): string {
  const items = PLACES.map((p, i) => `<button class="place${p.name === st.place.name ? ' on' : ''}" data-place="${i}"><b>${esc(p.name)}</b><span>${esc(p.note)}</span></button>`).join('');
  return head('Place', 'स्थान', 'Where are you watching from?') +
    `<button class="wide" id="geoBtn">Use my location</button>
    <p class="note">Your location is used only on this device to draw the sky. It is not sent anywhere.</p>
    <div class="places">${items}</div>
    <form class="manual" id="manualPlace"><label>Latitude<input name="lat" inputmode="decimal" placeholder="28.61" required></label><label>Longitude<input name="lon" inputmode="decimal" placeholder="77.21" required></label><button>Set</button></form>`;
}

export function timeHtml(st: State): string {
  const z = zoned(st.t, st.place.tz);
  const pad = (n: number) => String(n).padStart(2, '0');
  const val = `${z.y}-${pad(z.mo)}-${pad(z.d)}T${pad(z.h)}:${pad(z.mi)}`;
  return head('Time', 'काल', `Times are for ${st.place.name} (${tzAbbr(st.t, st.place.tz)})`) +
    `<form id="timeForm" class="manual"><label>Date and time<input type="datetime-local" name="dt" value="${val}" required></label><button>Go</button></form>
    <div class="row gap"><button class="wide" data-jump-to="now">Now</button><button class="wide" data-jump-to="sunrise">Next sunrise</button><button class="wide" data-jump-to="sunset">Next sunset</button></div>`;
}

export function aboutHtml(version: string): string {
  return head('Antariksh', 'अन्तरिक्ष', 'A Living Sanatan sky') +
    `<p class="lead">Antariksh shows the sky above you right now, read two ways: the Vedic sky of the 27 nakshatras, 12 sidereal rashis and nine grahas, and the Western sky of constellations and the tropical zodiac. Point your phone at the sky to see what is there.</p>
    <h3>How to use it</h3>
    <ul class="how"><li>Drag to look around, pinch or scroll to zoom. Tap anything to learn about it.</li>
    <li><b>Point</b> follows your phone. <b>Camera</b> puts the sky over your camera view. Hold the phone away from metal and magnets, and draw a figure 8 if the compass seems off.</li>
    <li><b>Vedic · Western · Both</b> switches how the sky is named.</li>
    <li>Change the place and time to see the sky anywhere, at any moment.</li></ul>
    <h3>Privacy</h3>
    <p>No account, no tracking, no ads. Your place, settings, the camera and the motion sensors are used only on this device and are never uploaded. Settings stay in this browser's storage; clear the site data to remove them.</p>
    <h3>Sources</h3>
    <p>Positions are computed with Astronomy Engine (MIT licence, Don Cross). Stars, constellation lines and the Milky Way come from the Hipparcos catalogue via d3-celestial (© Olaf Frohn, BSD licence). Rashis and nakshatras use the Lahiri (Chitrapaksha) ayanamsa; Rahu and Ketu are the mean lunar nodes. Yogatara identifications follow the common modern reading; the Surya Siddhanta and later texts differ on several.</p>
    <p class="more"><a href="https://www.livingsanatan.com/" target="_blank" rel="noopener">The Living Sanatan Timeline →</a></p>
    <p class="note">Antariksh ${esc(version)} · by Rahul S. for Living Sanatan.</p>`;
}

export function plusHtml(): string {
  const items = [
    ['Janma Nakshatra', 'Find your birth nakshatra, rashi and the sky at your birth.'],
    ['Daily muhurta', 'Rahu Kaal, Yamaganda, Gulika, Choghadiya and Abhijit muhurta for your place.'],
    ['Tithi and nakshatra timings', 'Exact start and end times, with reminders for Ekadashi, Purnima and Amavasya.'],
    ['Grahana and graha events', 'Eclipses, sankrantis and retrogrades, shown in the sky as they happen.'],
    ['Deep sky', 'Many more faint stars, with the brightest nebulae and star clusters.'],
    ['Listen', 'Narration of each nakshatra’s story and mantra.'],
  ];
  return head('Antariksh Plus', 'अन्तरिक्ष प्लस', '₹11 · Coming soon') +
    `<p class="lead">Deeper features for daily practice, for ₹11. Everything in Antariksh today stays free.</p>
    <ul class="plus-list">${items.map(([a, b]) => `<li><b>${esc(a)}</b><span>${esc(b)}</span><em>Coming soon</em></li>`).join('')}</ul>
    <p class="note">Plus is not on sale yet. No payment is taken in this version.</p>`;
}
