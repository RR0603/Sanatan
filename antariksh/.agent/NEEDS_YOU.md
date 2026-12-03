# Needs you

Answer under each question (a word is enough). The agent reads this file at the start of every run. Newest questions first.

## Open (asked 4 Dec 2026, 00:50 IST)

### 1. Hosting: put Antariksh at livingsanatan.com/antariksh/? (blocks launch)
**Recommendation:** yes. A plain folder `public_html/antariksh/` on your Hostinger plan, beside WordPress (which lives in `/wpnew/`). No cost, no change to WordPress, real URL, works offline and installs as an app. The camera and motion sensors work there, which they would not inside a WordPress page or an iframe. For tomorrow, upload the zip from Drive with File Manager (5 minutes, steps in `DEPLOY.md`); later, add an FTP login to GitHub so deploys are one click.
**Answer:**

### 2. Code location
Antariksh now lives in `RR0603/Sanatan` under `antariksh/`, on branch `claude/antariksh-v1`. I cannot create repositories.
**Recommendation:** create an empty private repo `RR0603/antariksh` and add it to this Claude environment; I will move the code there with its history. Otherwise it stays in Sanatan, which also works.
**Answer:**

### 3. Antariksh Plus (₹11)
It shows as "₹11 · Coming soon" with no payment code. My draft feature list: Janma Nakshatra, daily muhurta (Rahu Kaal, Choghadiya), tithi/nakshatra timings and reminders, grahana and graha events, deep sky, narration.
**Recommendation:** ₹11 per month, Razorpay (UPI) when you are ready; keep it "Coming soon" for launch. Payments, GST and bank set-up are yours.
**Answer (monthly / yearly / one-time; keep or change the list):**

### 4. Analytics and data
Antariksh collects nothing today: no account, no tracking, location and camera stay on the phone. Your main site uses Google Analytics and Microsoft Clarity.
**Recommendation:** launch with no analytics (simplest under the DPDP Act, no consent banner). If you want numbers, add privacy-friendly page counts later.
**Answer:**

### 5. The old /nakshatra/ page on WordPress
**Recommendation:** keep it for now and add a "Try the new Antariksh" link at the top; redirect it to `/antariksh/` once you are happy (all its content is already in Antariksh).
**Answer:**

### 6. Privacy notice and terms
The WordPress Privacy Policy page is still a draft. I will draft an Antariksh privacy notice, terms and credits page for you to approve.
**Recommendation:** approve the drafts in the next run; publishing is your call.
**Answer:**

### 7. Accounts and access I am using
- GitHub `RR0603/Sanatan` (push to branches, open PRs; never merge to `main` without you)
- WordPress livingsanatan.com via the Royal MCP connector (read only so far)
- Google Drive and Gmail: connected as **rahul172sharma@gmail.com**, not rahul0963sharma. The Drive folder `livingsanatan/Antariksh` is in that Drive; reports would be sent from that Gmail to rahul0963sharma@gmail.com.
**Recommendation:** fine as is, unless you want everything on rahul0963sharma (then connect that account in claude.ai connector settings).
**Answer:**

### 8. Your Mac folder (Documents/Livingsanatan/LivingSantanTimeline/Antariksh)
No computer is connected to this session, so I could not create it. To allow it: on the Mac, open the Claude desktop app → Settings → Claude Code → Remote Control, add that folder, and keep the app open. Until then, everything is in GitHub and Drive.
**Answer:**

### 9. Kundali engine sign-in
The KundaliMCP connector needs you to sign in again (claude.ai connector settings). I use it to cross-check our panchang on many dates. Until then I check against published calendar dates (Ugadi, Diwali, Holi: all correct).
**Answer:**

### 10. "Exactly like Stellarium"
Antariksh matches the Stellarium Web experience (full-screen live sky, point your phone, tap to learn, time travel, layers) with your Vedic layer added. It does not copy Stellarium's code, name or artwork: their engine is AGPL (we would have to publish all our code) and the name is theirs.
**Recommendation:** keep it this way. Tell me any specific Stellarium feature you want next.
**Answer:**

### 11. Brand
I followed your Brand Guidelines v42 (colours, Cinzel / Cormorant Garamond / IBM Plex Mono / Noto Sans Devanagari, breathing ॐ, 44px tap targets, one-file build). Header reads "ॐ LIVING SANATAN · Antariksh". New app icon: gold sky ring with the Sun (in Drive and `public/icons/`).
**Answer (OK / changes):**

### 12. Scope for v1 and what I must never change
**Recommendation:** v1 = what is built now plus deep links, Hindi labels and the legal pages. Never change without asking: your nakshatra and graha texts, the brand, prices, anything on the live WordPress site.
**Answer:**

## Answered
(none yet)
