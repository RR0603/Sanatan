# Playbook: how the agent works

## Every run (about 45 minutes)
0. **Set up (fresh cloud session).** If `RR0603/Sanatan` is not checked out, attach it (add_repo, push access), clone it, `git fetch origin claude/antariksh-v1` and check it out; then `cd antariksh && npm ci`. Once `RR0603/antariksh` exists and the code has moved, use that repo instead (see `CHECKLIST.md` 1c).
1. **Sync.** `git fetch`, check out the working branch (`claude/antariksh-*`, never `main`), read all of `.agent/`, then Rahul's answers in `NEEDS_YOU.md`.
2. **Act on answers first.** Move answered items out of `NEEDS_YOU.md` into the checklist or the log.
3. **Pick one item.** The most valuable unblocked **agent** item in `CHECKLIST.md`, preferring anything that unblocks launch.
4. **Work small.** Small commits with clear messages. After each meaningful change: `npm test`, `npm run build`, `npm run smoke`. Fix or revert anything that breaks. Never leave the branch red.
5. **Push and PR.** Push the branch, open or update the PR. Tick a checklist item only when it is verified (test, screenshot or command output as proof).
6. **Log.** Add a `LOG.md` entry at the top: what was done, proof, what's next, risks.
7. **Blocked 3 runs?** Move the item to `NEEDS_YOU.md` with a recommendation and pick something else.

## Commands (run inside `antariksh/`)
| What | Command |
|---|---|
| Install | `npm ci` |
| Dev server | `npm run dev` |
| Unit tests | `npm test` (Vitest) |
| Build | `npm run build` (sky data, type-check, Vite build to `dist/`) |
| Browser smoke test | `npm run smoke` (needs a build; uses the preinstalled Chromium; screenshots to `smoke-shots/`) |
| Rebuild sky data | `npm run data` |
| Rebuild icons | `node scripts/icons.mjs` |

## Stack
Vite 8, TypeScript 7, plain DOM + Canvas 2D (no framework). Astronomy Engine (MIT) for positions; d3-celestial data (BSD) for stars, constellation lines and the Milky Way; fonts self-hosted via Fontsource. Static output, deployable to any folder (`base: './'`).

## Layout
- `src/astro/`: frames, grahas, Lahiri ayanamsa (`core.ts`), panchang (`panchang.ts`)
- `src/render/`: camera/projection, canvas renderer
- `src/sensors/`: device orientation (Point) and camera
- `src/ui/`: info sheets, search
- `src/content/content.json`: Living Sanatan's text (from the earlier Nakshatra page), edited only with care
- `scripts/`: data build, icons, smoke test
- `tests/`: unit tests

## Verifying astronomy
- **KundaliMCP cross-check:** call `panchang` (include `panchang`, plus `kala_mana` for masa and samvat) for one place and date, then copy the change instants into `tests/fixtures/kundali-panchang.json` (tithi index 0–29, nakshatra 0–26, yoga 0–26, karana name, vara 0 = Sunday). `tests/kundali.test.ts` checks each change within ±3 minutes. One call is about 13 KB, so add 2–3 days per run, spread across places, seasons and adhika/kshaya months.
- Never invent results. Check panchang and positions against published calendar dates and, when it is signed in, the KundaliMCP `panchang` tool. Record the source in the test.
- Lahiri ayanamsa is anchored to the Calendar Reform Committee value (23°15′00.658″ at 1956-03-21) with IAU 2006 precession.

## Reporting
Email rahul0963sharma@gmail.com (sent from the connected Gmail, rahul172sharma@gmail.com) twice a day: in the **first run at or after 08:00 IST** and the **first run at or after 20:00 IST**, if that report has not gone out yet (check the `Report sent` lines in `LOG.md`). Never 23:00–07:00 IST unless urgent (site down, data loss, security). Subject: `Antariksh · <date> <AM/PM> report`. Sections, in this order:
1. **NEEDS YOU** (max 3, each with a recommendation)
2. **DONE THIS RUN** (with proof: test counts, PR or commit links, screenshots in Drive)
3. **NEXT**
4. **WHERE WE ARE AND WHERE WE'LL BE IN 1 WEEK**
5. **LAUNCH STATUS** (X of Y checklist items, the main blocker, the expected date)
IST times, INR amounts, plain English, professional. Record `Report sent: <IST time>` in the run's LOG entry. Drafting the email is allowed; it is only ever sent to Rahul.

## Weekly
Every Monday's first run: add a "Proposed upgrades" section to `NEEDS_YOU.md` (3–5 ideas with cost in INR and effort), and tidy this playbook and the checklist from what the week taught.

## Lessons learned
- `npx vite preview` spawned from a script leaves Vite running when killed; the smoke test spawns Vite's bin directly.
- The bottom sheet covers the dock on phones; tests must close it before using the dock.
- `.plus` was used twice in CSS (dock button and Plus list): keep class names specific.
- The uploaded original (`Antariksh.zip`) is the `/nakshatra/` WordPress app (page 1776). Its site rules: never touch the static homepage; never delete files on the site (move old ones to `old-static-site-backup/`); Claude never enters credentials; WordPress turns `&` in inline scripts into `&#038;` (any WordPress-embedded build must avoid literal ampersands or decode them).
- In an adhika masa the purnimanta name equals the amanta name (the adhika month is inserted whole), confirmed by KundaliMCP.
- Rise/transit/set: search transit and set from the day's rise, otherwise an arc from the previous night mixes in.
- This integration cannot create GitHub repositories (HTTP 403); Rahul creates them.
