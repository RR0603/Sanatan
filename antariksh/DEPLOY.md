# Deploying Antariksh to livingsanatan.com/antariksh/

Antariksh is a static site. It goes in its own folder beside WordPress on the existing Hostinger hosting. WordPress is not touched: Apache serves a real folder before WordPress's rewrite rules apply.

**Publishing is Rahul's call (RULES.md: anything public needs approval).** The agent prepares the package; Rahul uploads, or approves an automated deploy.

## What gets uploaded
The contents of `dist/` after `npm run build` (also in Drive as `livingsanatan/Antariksh/antariksh-vX.Y.Z-web.zip`):

```
index.html              the whole app (code, styles, fonts, star data), about 680 KB
sw.js                   offline cache
manifest.webmanifest    install as an app
icons/                  app icons and share image
.htaccess               security headers, caching, camera and sensor permissions
```

## Option A: Hostinger File Manager (first launch)
1. hPanel → Websites → livingsanatan.com → File Manager.
2. Open `public_html/`. You will see the `wpnew/` folder (WordPress) and the site files. Do not change anything there.
3. Create a folder named `antariksh` (lowercase).
4. Open it, upload the zip, then right-click → Extract into this folder. Delete only the uploaded zip file afterwards, not the extracted files.
5. Check that `public_html/antariksh/index.html` and `public_html/antariksh/.htaccess` exist (turn on "show hidden files" to see `.htaccess`).
6. Open https://www.livingsanatan.com/antariksh/ on your phone. Tap **Point**, allow motion, and point at the sky.

If the page shows WordPress's "page not found" instead, the folder name or location is wrong (it must be directly inside `public_html`).

## Option B: automatic deploy from GitHub (after launch)
Add these as GitHub repository secrets (Settings → Secrets and variables → Actions): `HOSTINGER_FTP_HOST`, `HOSTINGER_FTP_USER`, `HOSTINGER_FTP_PASSWORD` (create a separate FTP account in hPanel limited to `public_html/antariksh`). The agent then adds a deploy workflow that runs only when you start it by hand.

## Updating
Upload the new zip over the old files. The page and the service worker are served with `no-cache`, so phones pick up the new version on their next visit.

## Rollback
Keep the previous zip in Drive. To roll back, extract the previous zip over the folder.

## Optional
- `/Antariksh` (capital A) → `/antariksh/` redirect: one line in the root `.htaccess`, above the WordPress block: `RedirectMatch 301 ^/Antariksh/?$ /antariksh/`. This changes the main site's config, so it needs Rahul's approval.
- Link from the WordPress menu or the old `/nakshatra/` page.
