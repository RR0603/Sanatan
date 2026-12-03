# Production and rollout checklist

Owner: **agent** (Claude) or **me** (Rahul). `[x]` = done and verified, with proof in `LOG.md`.
Website first; Android and iOS follow.

## 1. Code complete (v1 website)
- [x] agent · Rebuild from scratch: Vite + TypeScript, canvas sky renderer (branch `claude/antariksh-v1`)
- [x] agent · Live sky for any place and time: stars to magnitude 6.5, Milky Way, ground, daylight sky, horizon and 8 directions with Sanskrit names
- [x] agent · Vedic layer: 27 nakshatras with asterisms and sector marks, 12 sidereal rashis (Lahiri), 9 grahas with Moon phase and ℞, special stars (Saptarishi, Arundhati, Dhruva, Agastya, Lubdhaka, Brahmahridaya, Ishu, Trishanku, Abhijit)
- [x] agent · Western layer: IAU constellation lines and names, Western star names, tropical zodiac; Vedic / Western / Both switch
- [x] agent · Point mode (phone orientation, iOS and Android compass handling) and Camera overlay with field-of-view match
- [x] agent · Panchang: tithi, vara, nakshatra and pada, yoga, karana, masa (amanta and purnimanta, adhika), Vikram and Shaka samvat, sun and moon rise/set
- [x] agent · Search, tap-to-learn info sheets with Living Sanatan links, places (16 Indian + 8 world + my location + manual), time travel and speed
- [x] agent · All content from the earlier `/nakshatra/` page carried over (27 nakshatras, rashis, grahas, special stars, places)
- [x] agent · Antariksh Plus shown as "₹11 · Coming soon" (no payment code)
- [ ] agent · Deep links: share a view or object (URL hash works for objects; add place/time/view)
- [ ] agent · Hindi interface option (draft; needs your OK on wording)
- [ ] agent · Better Point mode guidance: calibration hint, compass accuracy indicator, arrow to selected object (arrow done)
- [ ] agent · Moon and planet rise/set and next-event list in the Graha sheet (rise/set done)
- [ ] me · Decide what v1 must include vs later (NEEDS_YOU D; default: the recommendation)

## 1b. Stellarium-style experience (Rahul: "exactly like Stellarium, safe and mine")
Our own code, artwork and data only. No Stellarium code (AGPL), name, artwork or landscapes.
- [x] agent · Object panel with planetarium details: RA/Dec (J2000 and of date), azimuth/altitude, rise · transit · set, distance, apparent size, angle from the Sun, colour index and temperature
- [ ] agent · Bottom bar as in Stellarium: place and date/time at the left (tap to change), layer toggles at the right on desktop, field-of-view readout, fullscreen
- [ ] agent · Date and time picker with sliders (scrub minutes, hours, days, months)
- [ ] agent · Lock on a selected object (the view follows it while time runs); zoom in/out buttons
- [ ] agent · Grids and lines: equatorial grid, meridian, ecliptic and celestial equator toggles
- [ ] agent · Realistic atmosphere: twilight colours by Sun altitude, fainter stars near the horizon (extinction), refraction
- [ ] agent · Own landscape: an original horizon panorama (Himalayan ridge or temple silhouettes) with ground fog; needs your OK on the look
- [ ] agent · Deep-sky objects: Messier and bright NGC objects (open data) with info sheets
- [ ] agent · Close-up Moon and planets when zoomed in: real phase and size (public-domain imagery only)
- [ ] agent · More stars as you zoom (to about magnitude 8) without slowing phones
- [ ] me · Approve the look of the landscape and any nakshatra artwork before it ships

## 1c. Repository
- [ ] me · Create empty private `RR0603/antariksh` and give Claude access (NEEDS_YOU A)
- [ ] agent · Move `antariksh/` there with full history; CI and PR there

## 2. Quality and tests
- [x] agent · Unit tests: panchang against published dates (Ugadi 2025, Diwali 2025, Holi 2026), Lahiri ayanamsa, sky frames vs Astronomy Engine, sensor maths (14 tests)
- [x] agent · Browser smoke test on desktop and phone sizes: loads, draws, search, panchang, Western mode, Plus, time travel; no console errors
- [ ] agent · Cross-check panchang for 30+ dates and 3 places against KundaliMCP (2 of 30 days in `tests/fixtures/kundali-panchang.json`; add a few each run)
- [x] agent · CI on GitHub Actions: tests, build, smoke on every push (green on `claude/antariksh-v1`)
- [ ] agent · Performance budget: 60 fps on a mid-range phone profile, first view under 2.5 s on 4G; measure with Lighthouse
- [ ] agent · Accessibility pass (keyboard, screen reader labels, contrast, reduced motion)
- [ ] me · Try Point and Camera on your iPhone and an Android phone and tell me what feels off

## 3. Security and privacy
- [x] agent · No trackers, no third-party requests; fonts self-hosted; Content Security Policy in the page
- [x] agent · Location, camera and motion used only on the device; location rounded to about 1 km; settings in local storage only
- [ ] agent · Server security headers for `/antariksh/` (.htaccess draft: CSP, HSTS, Permissions-Policy allowing camera and sensors for self)
- [x] me · Decide on analytics: none for v1 (4 Dec 2026)
- [ ] agent · DPDP Act review of the final data flows (draft note)

## 4. Payments (Antariksh Plus, ₹11)
- [x] agent · "Coming soon" card and sheet, clearly not on sale
- [ ] me · Price period (monthly, yearly or one-time), final feature list, payment provider (Razorpay recommended for India), GST registration
- [ ] agent · Build Plus features behind a flag once approved (no payment code until you say so)

## 5. Hosting setup
- [ ] me · Approve hosting at `livingsanatan.com/antariksh/` (static folder on Hostinger, beside WordPress)
- [x] agent · Deployment package (zip of `dist/` + `.htaccess`, in Drive) and step-by-step upload guide (`DEPLOY.md`)
- [ ] me · First upload to Hostinger (File Manager) or add FTP/SSH deploy secrets to GitHub
- [ ] agent · GitHub Actions deploy workflow (manual trigger only) once secrets exist
- [ ] agent · Verify live: HTTPS, service worker, offline, camera and sensors on the live URL
- [x] me · Old `/nakshatra/` page: keep, add a "Try the new Antariksh" link, redirect later (4 Dec 2026)
- [ ] agent · Draft the link text and redirect for `/nakshatra/` (publishing needs Rahul's OK)

## 6. Legal pages
- [ ] agent · Draft Antariksh privacy notice (DPDP Act), terms of use, credits and licences page
- [ ] me · Approve and publish (the WordPress Privacy Policy page is still a draft)

## 7. Listing and assets
- [x] agent · App icon (SVG, 192, 512, maskable) and social share image
- [ ] agent · Screenshots (phone and desktop) and short description for the Living Sanatan site and stores
- [ ] agent · Draft announcement post and WordPress page copy
- [x] me · Approve branding (OK, 4 Dec 2026)

## 8. Launch
- [ ] me · Merge `claude/antariksh-v1` to `main`
- [ ] me · Publish on livingsanatan.com and add it to the site's navigation
- [ ] agent · Launch-day checks: live URL, phones, offline, errors
- [ ] me · Announce

## 9. After launch
- [ ] agent · Watch for errors and feedback; fix within a day
- [ ] agent · Android and iOS app plan (wrap the web app with Capacitor or a TWA; store accounts are yours)
- [ ] agent · Weekly "proposed upgrades" in NEEDS_YOU
