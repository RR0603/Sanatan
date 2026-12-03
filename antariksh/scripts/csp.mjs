// After the single-file build: allow exactly the inlined script(s) by hash in the CSP (page meta and .htaccess).
import fs from 'node:fs';
import crypto from 'node:crypto';
const html = new URL('../dist/index.html', import.meta.url), ht = new URL('../dist/.htaccess', import.meta.url);
let s = fs.readFileSync(html, 'utf8');
const hashes = [...s.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)]
  .filter((m) => m[1].trim())
  .map((m) => `'sha256-${crypto.createHash('sha256').update(m[1], 'utf8').digest('base64')}'`);
if (!hashes.length) throw new Error('no inline script found');
const src = `script-src 'self' ${hashes.join(' ')}`;
s = s.replace("script-src 'self'", src);
fs.writeFileSync(html, s);
fs.writeFileSync(ht, fs.readFileSync(ht, 'utf8').replace("script-src 'self'", src));
console.log('CSP', src);
