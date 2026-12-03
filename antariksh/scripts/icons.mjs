// Renders the SVG icon to PNGs with the preinstalled Chromium (Playwright).
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
const require = createRequire(execSync('npm root -g').toString().trim() + '/');
const { chromium } = require('playwright');
import fs from 'node:fs';
const svg = fs.readFileSync(new URL('../public/icons/icon.svg', import.meta.url), 'utf8');
const b = await chromium.launch();
const p = await b.newPage();
for (const [name, size, pad] of [['icon-192.png', 192, 0], ['icon-512.png', 512, 0], ['icon-maskable-512.png', 512, 0.12]]) {
  await p.setViewportSize({ width: size, height: size });
  await p.setContent(`<body style="margin:0;background:#08070d"><div style="padding:${size * pad}px">${svg.replace('<svg ', `<svg width="${size * (1 - 2 * pad)}" height="${size * (1 - 2 * pad)}" `)}</div></body>`);
  await p.screenshot({ path: new URL(`../public/icons/${name}`, import.meta.url).pathname, omitBackground: false });
}
await p.setViewportSize({ width: 1200, height: 630 });
await p.setContent(`<body style="margin:0;background:#08070d;display:flex;align-items:center;gap:56px;padding:0 90px;height:630px;box-sizing:border-box;font-family:Georgia,serif;color:#f6e8c2"><div style="width:300px;flex:none">${svg}</div><div><div style="font-size:26px;letter-spacing:.3em;color:#e8be67">LIVING SANATAN</div><div style="font-size:84px;margin-top:8px">Antariksh</div><div style="font-size:32px;color:#d8c7a5;margin-top:14px">The nakshatras, rashis and grahas above you, live.</div></div></body>`);
await p.screenshot({ path: new URL('../public/icons/og.png', import.meta.url).pathname });
await b.close();
