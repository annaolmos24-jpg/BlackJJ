# Deploying BlackJJ to Netlify

Owner: Nettie. Config lives in `netlify.toml` at the repo root (build command,
publish folder, Node version, headers, the `/lab` URL). You do not need to type
any build settings into the Netlify UI; the file wins over the UI.

What gets deployed: the static files in `dist/` produced by `npm run build`.
Two pages: `/` (Play) and `/lab` (Lab). No serverless functions, no database,
no environment variables, no secrets.

You need: a free Netlify account (https://app.netlify.com) and, for option A,
access to the BlackJJ GitHub repository.

---

## Option A (recommended): Git-connected deploy from `main`

Every push to `main` then deploys automatically, every pull request gets its own
preview URL, and rollback is one click.

1. Make sure the code you want live is merged into the `main` branch on GitHub,
   including `netlify.toml`.
2. Log in at https://app.netlify.com.
3. Click **Add new site** (or **Add new project**) and choose **Import an existing project**.
4. Choose **GitHub**. If asked, authorize Netlify and grant it access to the
   BlackJJ repository (you can limit access to just this one repo).
5. Pick the **BlackJJ** repository.
6. On the settings screen check that Netlify has read `netlify.toml`:
   - Branch to deploy: `main`
   - Build command: `npm run build`
   - Publish directory: `dist`
   - Leave environment variables empty.
7. Optional: change the site name (for example `blackjj-lab`) so the URL becomes
   `https://blackjj-lab.netlify.app`. You can also do this later under
   **Site configuration > General > Site details > Change site name**.
8. Click **Deploy**. Watch **Deploys** > the running deploy > **Deploy log**.
   A good build ends with "Site is live".
9. Open the site URL and run the smoke test below.

Deploy previews for pull requests are on by default. Leave them on; send the
preview URL to the team so it can be checked before merging.

## Option B: Drag-and-drop of `dist/` (no Git connection)

Good for a quick one-off look. There are no automatic redeploys or previews.

1. On your computer, in the BlackJJ folder, with Node 22 installed:
   ```bash
   npm install
   npm run build
   ```
   The build must finish without errors and create a `dist/` folder containing
   `index.html`, `lab.html` and an `assets/` folder.
2. Copy `netlify.toml` into `dist/` so the headers and the `/lab` URL can apply
   (drag-and-drop only sees the folder you drop, not the repo root):
   ```bash
   cp netlify.toml dist/
   ```
   Not yet verified that Netlify Drop honours a `netlify.toml` inside the
   dropped folder. Smoke test steps 5 and 8 tell you: if `/lab` 404s or the
   headers are missing, the site still works via `/lab.html`; tell Nettie and
   use option A for the real deploy.
3. Log in at https://app.netlify.com and open **Sites** (or **Projects**).
4. Drag the **`dist` folder itself** (not the BlackJJ folder, not a zip of the
   repo) onto the drop area that says "drag and drop your site output folder".
5. Wait for the upload. Netlify gives you a random `*.netlify.app` URL; rename it
   under **Site configuration > Change site name** if you like.
6. Run the smoke test below.

To update later: rebuild, copy `netlify.toml` again, open the site, go to
**Deploys**, and drag the new `dist/` folder onto that site's deploy drop area
(not the "new site" area, which would create a second site).

---

## After deploy: smoke test

Do these on the live URL, ideally in a private/incognito window, with the
browser's developer tools open (F12 > Console and Network tabs).

1. `/` loads the Play page. Title "BlackJJ - Play". No red errors in the Console.
2. Deal a round. Cards appear with images. In Network you see requests to
   `deckofcardsapi.com/api/deck/...` returning 200.
3. If instead the page shows "Offline shoe in use", the game still works with
   text card faces. Note it and see "API and CORS" below.
4. Play a few rounds: hit, stand, double; bankroll changes after each round.
5. `/lab` loads the Lab page (title "BlackJJ - Lab"). `/lab.html` works too.
6. Start a small simulation. The progress updates and a results table appears.
   No Console error mentioning "Content Security Policy" or "Worker".
7. A made-up path such as `/does-not-exist` shows Netlify's 404 page (expected;
   there is no catch-all).
8. Headers check: Network tab > click the document request > Response Headers
   include `content-security-policy`, `x-content-type-options: nosniff`.
   A file under `/assets/` has `cache-control: public, max-age=31536000, immutable`.
9. The address shows `https://` with a padlock (Netlify provides HTTPS automatically).

If a Console error says something was "blocked by Content Security Policy",
copy the full message and send it to Nettie; the fix goes in `netlify.toml`.

## If the build fails (option A)

Open the failed deploy's log and look near the bottom. Most common causes:
- Wrong Node version: the log should say Node 22 (set in `netlify.toml`).
- TypeScript errors: `npm run build` runs `tsc --noEmit` first; the same error
  shows locally with `npm run build`.
- Wrong publish folder: must be `dist`.
A failed build never replaces the live site; the previous deploy stays up.

## Rolling back

Option A and B both keep every past deploy.

1. In Netlify open the site > **Deploys**.
2. Click an earlier deploy that you know worked.
3. Click **Publish deploy**. The site switches to that version within seconds.

Note (option A): while a rolled-back deploy is published, Netlify stops
auto-publishing new pushes until you publish again or re-enable auto publishing
(**Deploys > Deploy settings** / the "Auto publishing" banner). Fix the problem
on `main`, then re-enable it.

## API and CORS (unverified)

The site calls https://deckofcardsapi.com straight from the browser. Whether
that API sends the CORS headers browsers require has **not yet been verified**
from our deployed origin. (ADR 0007 describes the API as CORS-enabled; treat
that as an assumption until the smoke test confirms it.)

- If it works: smoke test step 2 shows 200 responses and card images.
- If it is blocked or the API is down/slow (5 s timeout): the Play page switches
  to the built-in **offline shoe** for the rest of the session and shows
  "Offline shoe in use". The game stays playable with text card faces. The Lab
  never uses the API, so it is unaffected.
- Card images are plain `<img>` loads, which are not subject to CORS, but they
  will also fail if the API host is unreachable.

Please report which case you saw so the team can record it.

## Custom domain (optional, later)

The free `*.netlify.app` address is enough for the POC. To use your own domain:
**Domain management > Add a domain**, then follow Netlify's DNS steps. HTTPS
is issued automatically.
