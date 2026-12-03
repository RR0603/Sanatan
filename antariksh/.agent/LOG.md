# Log (newest first, IST)

## Run 2 · 4 Dec 2026, 01:10–01:40 IST (with Rahul)
**Done**
- Rahul's answers recorded (`NEEDS_YOU.md` → Answered). The uploaded `Antariksh.zip` is the `/nakshatra/` app the rebuild came from; nothing was missing.
- KundaliMCP connected. New cross-check test (`tests/kundali.test.ts`, fixture with source) for Delhi 4 Dec 2026 and Mumbai 1 Jun 2026 (Adhika Jyeshtha). It caught a bug: the purnimanta month during an adhika masa. Fixed.
- Stellarium-style object panel: RA/Dec (J2000 and of date), azimuth/altitude, rise · transit · set (with "next day"), distance, apparent size, angle from the Sun, B−V and temperature (`src/astro/details.ts`).
- New checklist phase 1b (Stellarium-style experience, our own code and art) and 1c (separate repo).
- Tried to create `RR0603/antariksh`: refused by GitHub (403), so it is NEEDS_YOU A.
- v0.1.1 zip in Drive (`antariksh-v0.1.1-web.zip`, sha256 034c9ec7…).
- Scheduled task "Antariksh agent run (every 2 hours)" created with Rahul's OK: runs at :46 past every second hour UTC (02:16, 04:16 … IST) in this session. Reports go out in the 08:16 and 20:16 IST runs.

**Proof**
- `npm test`: 6 files, 34 tests passed (Kundali: ayanamsa within 0.01°, sunrise/sunset within 2 min, every tithi/nakshatra/yoga/karana change within ±3 min, masa Adhika Jyeshtha, VS 2083, Shaka 1948; Sun transit within 1 min of Kundali's madhyahna; Polaris circumpolar; Canopus transits 8–10° up from Delhi).
- `npm run build`: 686 KB single file. `npm run smoke`: passes on desktop and phone.

**Next**
1. Bottom bar and date/time picker as in Stellarium (1b).
2. Deep links with place, time and view.
3. 2–3 more Kundali days per run.

**Risks**
- None new. Launch still waits on the upload (NEEDS_YOU B).

## Run 1 · 4 Dec 2026, 00:20–00:55 IST · first run (with Rahul)
**Done**
- Explored: `RR0603/Sanatan` holds only the Living Sanatan Timeline (3 files, no Antariksh code, no tests or build). No Antariksh files or zip in Drive (rahul172sharma@gmail.com). The zip mentioned in the brief did not reach this session.
- Found the earlier sky app on WordPress at `/nakshatra/` (page 1776, a single embedded HTML app using Astronomy Engine and d3-celestial). Extracted all its content (27 nakshatras, 12 rashis, 9 grahas, 9 special stars, 16 places, star names, asterism patterns) into `scripts/legacy-content.json` → `src/content/content.json`.
- Rebuilt Antariksh from scratch in `antariksh/` on branch `claude/antariksh-v1`: Vite 8 + TypeScript 7, canvas renderer, Point (motion sensors) and Camera modes, Vedic / Western / Both, panchang, search, info sheets, places, time travel, layers, Plus "₹11 · Coming soon", PWA, offline.
- Aligned with Brand Guidelines v42 (Drive): palette, fonts, breathing ॐ, 44px tap targets, icon-only mobile toolbar, single-file build.
- `.htaccess` for `/antariksh/`, `DEPLOY.md`, CI workflow (`.github/workflows/antariksh-ci.yml`).
- Drive: created `livingsanatan/Antariksh/` with the web zip, the agent docs and a copy of the brand guidelines.

**Proof**
- `npm test`: 3 files, 14 tests passed (Ugadi 2025 = Chaitra Shukla Pratipada, VS 2082; Diwali 2025 = Amavasya, Ashvina amanta / Kartika purnimanta; Holi 2026 = Phalguna Purnima; Delhi sunrise 30 Mar 2025 ≈ 06:13; vara turns at sunrise; Lahiri ≈ 23.857° at J2000; sky frames match Astronomy Engine's Horizon; device-orientation maths).
- `npm run build`: one `index.html` of 680 KB (358 KB gzipped) with a hashed CSP.
- `npm run smoke`: passes on 1280×800 and 390×844; canvas draws, search, panchang, Western mode, layers, Plus, time travel, no console errors, all tap targets ≥ 44px. Screenshots in `smoke-shots/` (not committed).
- CI: GitHub Actions "Antariksh CI" passed (tests, build, smoke): https://github.com/RR0603/Sanatan/actions/runs/47183554198. Draft PR: https://github.com/RR0603/Sanatan/pull/3.
- Drive `livingsanatan/Antariksh/`: `antariksh-v0.1.0-web.zip` (brand build, 929,796 bytes, sha256 8c6029c7…), copies of `.agent/` in `agent-docs/`; the earlier pre-brand zip renamed "(early build, superseded)", not deleted.
- Spot check: Shani shows sidereal Meena 13°44′, Uttara Bhadrapada pada 4, retrograde, on 4 Dec 2026, consistent with Saturn's 2026 retrograde.

**Not done / blocked**
- Mac folder: no computer connected (NEEDS_YOU 8).
- KundaliMCP cross-check: needs sign-in (NEEDS_YOU 9).
- Point and Camera not yet tried on a real phone (headless browser has no sensors).
- Scheduled runs: waiting for Rahul's OK on the checklist.

**Next**
1. Rahul: answer NEEDS_YOU 1 and upload the zip (launch).
2. Agent: legal page drafts, deep links (place/time/view in the URL), Point-mode calibration hint, CI green on GitHub.

**Risks**
- Compass accuracy varies by phone; Camera field-of-view needs per-phone tuning (slider provided).
- Hostinger may add its own headers; check the live response headers after upload.
