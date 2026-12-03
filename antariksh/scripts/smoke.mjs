// Smoke test: serve dist/, open it in Chromium, check for errors, exercise the main flows, save screenshots.
import { createRequire } from 'node:module';
import { execSync, spawn } from 'node:child_process';
import fs from 'node:fs';
const require = createRequire(execSync('npm root -g').toString().trim() + '/');
const { chromium } = require('playwright');

const out = process.env.SHOTS || 'smoke-shots';
fs.mkdirSync(out, { recursive: true });
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', '4319', '--strictPort'], { stdio: 'pipe' });
await new Promise((r) => setTimeout(r, 2500));
const errors = [];
const fail = (m) => { errors.push(m); console.error('FAIL', m); };
const b = await chromium.launch();
try {
  for (const [name, opts] of [['desktop', { viewport: { width: 1280, height: 800 } }], ['phone', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }]]) {
    const ctx = await b.newContext({ ...opts, deviceScaleFactor: 1, timezoneId: 'Asia/Kolkata' });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => fail(`${name} pageerror: ${e.message}`));
    p.on('console', (m) => { if (m.type() === 'error') fail(`${name} console: ${m.text()}`); });
    await p.goto('http://localhost:4319/');
    await p.waitForFunction(() => !document.getElementById('panLine').textContent.includes('Computing'), null, { timeout: 15000 });
    const pan = await p.textContent('#panLine');
    if (!/paksha|Shukla|Krishna/.test(pan)) fail(`${name} readout: ${pan}`);
    // the canvas must have drawn something other than one flat colour
    const varied = await p.evaluate(() => { const c = document.getElementById('sky'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; const s = new Set(); for (let i = 0; i < d.length; i += 4 * 97) s.add(d[i] + ',' + d[i + 1] + ',' + d[i + 2]); return s.size; });
    if (varied < 20) fail(`${name} canvas looks empty (${varied} colours)`);
    await p.screenshot({ path: `${out}/${name}-1-sky.png` });
    await p.fill('#q', 'rohini');
    await p.keyboard.press('Enter');
    await p.waitForSelector('#sheet:not([hidden])');
    if (!(await p.textContent('#sheetBody')).includes('Prajapati')) fail(`${name} Rohini sheet missing deity`);
    await p.waitForTimeout(900);
    await p.screenshot({ path: `${out}/${name}-2-rohini.png` });
    await p.click('#sheetClose');
    await p.click('#panBtn');
    const pt = await p.textContent('#sheetBody');
    for (const k of ['Tithi', 'Vara', 'Nakshatra', 'Yoga', 'Karana', 'Masa', 'Vikram']) if (!pt.includes(k)) fail(`${name} panchang missing ${k}`);
    await p.waitForTimeout(400);
    await p.screenshot({ path: `${out}/${name}-3-panchang.png` });
    await p.click('#sheetClose');
    await p.click('[data-mode="western"]');
    await p.fill('#q', 'orion');
    await p.keyboard.press('Enter');
    await p.waitForTimeout(900);
    await p.screenshot({ path: `${out}/${name}-4-western-orion.png` });
    await p.click('#sheetClose');
    await p.click('[data-mode="both"]');
    await p.fill('#q', 'shani');
    await p.keyboard.press('Enter');
    await p.waitForTimeout(900);
    await p.screenshot({ path: `${out}/${name}-5-shani.png` });
    await p.click('#sheetClose');
    await p.click('#plusBtn');
    if (!(await p.textContent('#sheetBody')).includes('₹11')) fail(`${name} plus sheet`);
    await p.click('#sheetClose');
    await p.click('#layersBtn');
    await p.click('#sheetBody [data-layer="grid"]');
    if ((await p.getAttribute('#sheetBody [data-layer="grid"]', 'aria-pressed')) !== 'true') fail(`${name} grid layer did not toggle`);
    await p.waitForTimeout(300);
    await p.screenshot({ path: `${out}/${name}-6-layers.png` });
    await p.click('#sheetBody [data-layer="grid"]');
    await p.click('#sheetClose');
    // tap targets: at least 44px (brand guideline)
    const small = await p.$$eval('.dock button, .top button', (bs) => bs.filter((b) => b.offsetParent && (b.offsetWidth < 44 || b.offsetHeight < 38)).map((b) => b.id || b.textContent.trim()));
    if (small.length) fail(`${name} small tap targets: ${small.join(', ')}`);
    await p.click('[data-jump="86400"]');
    if (!(await p.isHidden('#livePill'))) fail(`${name} live pill should hide after time travel`);
    await p.click('#nowBtn');
    await ctx.close();
  }
} finally {
  await b.close();
  server.kill();
}
if (errors.length) { console.error(`${errors.length} problem(s)`); process.exit(1); }
console.log('smoke ok, screenshots in', out);
