# Playbook: how the agent works

## Every run (about 45 minutes)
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
- Never invent results. Check panchang and positions against published calendar dates and, when it is signed in, the KundaliMCP `panchang` tool. Record the source in the test.
- Lahiri ayanamsa is anchored to the Calendar Reform Committee value (23°15′00.658″ at 1956-03-21) with IAU 2006 precession.

## Reporting
Email rahul0963sharma@gmail.com every 12 hours (not 23:00–07:00 IST unless urgent) with: NEEDS YOU (max 3), DONE THIS RUN (with proof), NEXT, WHERE WE ARE / IN 1 WEEK, LAUNCH STATUS (X of Y, blocker, date). IST times, INR amounts, English.

## Lessons learned
- `npx vite preview` spawned from a script leaves Vite running when killed; the smoke test spawns Vite's bin directly.
- The bottom sheet covers the dock on phones; tests must close it before using the dock.
- `.plus` was used twice in CSS (dock button and Plus list): keep class names specific.
