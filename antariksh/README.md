# Antariksh (अन्तरिक्ष)

A live sky map for Living Sanatan: point your phone at the sky and see the nakshatras, rashis and grahas above you, with the Western constellations alongside. By Rahul S.

```bash
npm ci
npm run dev      # local dev server
npm test         # unit tests
npm run build    # dist/: one self-contained index.html + PWA files
npm run smoke    # browser smoke test on the build (screenshots in smoke-shots/)
```

- Stack and layout: `.agent/PLAYBOOK.md`
- Deploying to livingsanatan.com/antariksh/: `DEPLOY.md`
- Mission, checklist, log and open questions: `.agent/`

Credits: positions by Astronomy Engine (MIT, Don Cross); stars, constellation lines and the Milky Way from the Hipparcos catalogue via d3-celestial (BSD, © Olaf Frohn); fonts Cinzel, Cormorant Garamond, IBM Plex Mono and Noto Sans Devanagari (SIL Open Font Licence). Nakshatra, rashi and graha texts © Living Sanatan.
