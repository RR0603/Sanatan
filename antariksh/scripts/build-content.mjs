// One-off transform of the earlier Nakshatra app's content (Living Sanatan's own text) into src/content/content.json.
import fs from 'node:fs';
const L = JSON.parse(fs.readFileSync(new URL('./legacy-content.json', import.meta.url)));
const k = (p) => L[Object.keys(L).find((x) => x.startsWith(p + '@'))];
const ast = k('t');
const nakshatras = k('p').map(([id, name, dev, deity, symbol, lord, text, stars]) => ({ id, name, dev, deity, symbol, lord, text, stars, asterism: ast[id] }));
const special = Object.entries(k('g')).map(([id, v]) => ({ id, ...v, asterism: ast[id] }));
const rashis = k('m').map(([name, dev, meaning, lord, element], i) => ({ id: name.toLowerCase(), name, dev, meaning, lord, element, start: i * 30 }));
const grahas = k('v');
const places = k('x').map(([name, lat, lon, note]) => ({ name, lat, lon, note, tz: 'Asia/Kolkata' }));
fs.writeFileSync(new URL('../src/content/content.json', import.meta.url), JSON.stringify({ nakshatras, special, rashis, grahas, places }, null, 1));
console.log(nakshatras.length, special.length, rashis.length, grahas.length, places.length);
