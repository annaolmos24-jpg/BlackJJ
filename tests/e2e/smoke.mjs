// Quinn: browser smoke check (not part of `npm test`).
// Usage: npm run build && node tests/e2e/smoke.mjs
// Starts `vite preview`, injects the CSP + headers from netlify.toml on every
// response, blocks deckofcardsapi.com (forces the offline fallback), then
// checks Play (deal + settle by keyboard and buttons) and Lab (10k + timed 100k
// runs in the real Web Worker).
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

// playwright is installed globally in this sandbox (not a devDependency); resolve via require/NODE_PATH.
const { chromium } = createRequire(import.meta.url)('playwright');

const root = fileURLToPath(new URL('../../', import.meta.url));
const PORT = 4173 + Math.floor(Math.random() * 500);
const BASE = `http://localhost:${PORT}`;

// CSP from netlify.toml (the "/*" block).
const toml = readFileSync(root + 'netlify.toml', 'utf8');
const CSP = /Content-Security-Policy = "([^"]+)"/.exec(toml)?.[1];
if (!CSP) throw new Error('CSP not found in netlify.toml');

const results = [];
const record = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' - ' + detail : ''}`);
};

const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: root, stdio: 'pipe' });
await new Promise((res, rej) => {
  const t = setTimeout(() => rej(new Error('preview did not start')), 20000);
  server.stdout.on('data', (d) => { if (String(d).includes(String(PORT))) { clearTimeout(t); res(); } });
  server.on('exit', (c) => rej(new Error('preview exited ' + c)));
});

const browser = await chromium.launch();
try {
  const ctx = await browser.newContext();
  // Block the card API (sandbox has no access anyway; make it fail fast and deterministic).
  await ctx.route(/deckofcardsapi\.com/, (r) => r.abort('internetdisconnected'));
  // Add Netlify headers to same-origin responses so CSP is enforced like production.
  await ctx.route(`${BASE}/**`, async (r) => {
    const resp = await r.fetch();
    await r.fulfill({ response: resp, headers: { ...resp.headers(), 'content-security-policy': CSP } });
  });

  const watch = (page) => {
    const errs = [];
    page.on('console', (m) => {
      if (m.type() !== 'error') return;
      const t = m.text();
      if (/deckofcardsapi|ERR_INTERNET_DISCONNECTED|Failed to load resource/.test(t)) return; // blocked network
      errs.push(t);
    });
    page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
    page.on('console', (m) => { if (/Content Security Policy|Refused to/.test(m.text())) errs.push('CSP: ' + m.text()); });
    return errs;
  };

  // ------------------------------------------------------------ Play
  {
    const page = await ctx.newPage();
    const errs = watch(page);
    const resp = await page.goto(BASE + '/');
    record('Play: GET / 200', resp?.status() === 200, String(resp?.status()));

    // Offline fallback: either automatic banner or an error with a "Play offline" button.
    const banner = page.locator('.messages').getByText(/Offline shoe in use|Could not start the table/);
    await banner.first().waitFor({ timeout: 20000 });
    const bannerText = (await banner.first().textContent()) ?? '';
    if (/Could not start/.test(bannerText)) await page.getByRole('button', { name: 'Play offline' }).first().click();
    await page.getByText('Offline shoe in use').first().waitFor({ timeout: 10000 });
    record('Play: offline fallback banner shown', true, bannerText.trim().slice(0, 100));

    const deal = page.getByRole('button', { name: /^Deal/ });
    const settleOne = async (useKeys) => {
      await deal.waitFor();
      await page.waitForFunction(() => {
        const b = [...document.querySelectorAll('button')].find((x) => x.textContent?.startsWith('Deal'));
        return b && !b.disabled;
      }, null, { timeout: 10000 });
      const before = await page.locator('.stat__value').first().textContent();
      if (useKeys) { await page.locator('body').click({ position: { x: 1, y: 1 } }); await page.keyboard.press('n'); }
      else await deal.click();
      // Act until the round settles (Deal enabled again).
      for (let i = 0; i < 20; i++) {
        await page.waitForTimeout(150);
        const state = await page.evaluate(() => {
          const btns = [...document.querySelectorAll('button')];
          const find = (p) => btns.find((x) => x.textContent?.startsWith(p));
          const ins = document.querySelector('.insurance');
          return {
            dealEnabled: !find('Deal')?.disabled,
            insurance: ins && !ins.hidden,
            hit: !find('Hit')?.disabled,
            stand: !find('Stand')?.disabled,
          };
        });
        if (state.insurance) { useKeys ? await page.keyboard.press('x') : await page.getByRole('button', { name: /^Decline/ }).click(); continue; }
        if (state.stand) {
          // Hit once on the first decision, then stand.
          const key = i === 0 && state.hit ? 'h' : 's';
          if (useKeys) await page.keyboard.press(key);
          else await page.getByRole('button', { name: key === 'h' ? /^Hit/ : /^Stand/ }).click();
          continue;
        }
        if (state.dealEnabled) break;
      }
      const after = await page.locator('.stat__value').first().textContent();
      const live = await page.locator('[aria-live]').first().textContent();
      return { before, after, live: (live ?? '').trim().slice(-160) };
    };

    const k = await settleOne(true);
    const dealEnabled = await page.evaluate(() => ![...document.querySelectorAll('button')].find((x) => x.textContent?.startsWith('Deal'))?.disabled);
    record('Play: keyboard round dealt and settled', dealEnabled && !!k.live, `bankroll ${k.before} -> ${k.after}; live: "${k.live}"`);
    const b = await settleOne(false);
    record('Play: button round dealt and settled', !!b.live, `bankroll ${b.before} -> ${b.after}`);
    const cardImgs = await page.locator('.cards img').count();
    record('Play: card elements rendered', cardImgs > 0 || (await page.locator('.cards > *').count()) > 0, `${cardImgs} <img> in .cards`);
    record('Play: no console errors (excluding blocked network)', errs.length === 0, errs.join(' | '));
    await page.close();
  }

  // ------------------------------------------------------------ Lab
  {
    const page = await ctx.newPage();
    const errs = watch(page);
    const resp = await page.goto(BASE + '/lab.html');
    record('Lab: GET /lab.html 200', resp?.status() === 200, String(resp?.status()));
    for (const cb of await page.locator('input[name="strategy"]').all()) await cb.check();
    const nStrats = await page.locator('input[name="strategy"]').count();
    await page.locator('#seed').fill('12345');

    const runLab = async (rounds) => {
      await page.locator(`#rounds-${rounds}`).check();
      const t0 = Date.now();
      await page.getByRole('button', { name: 'Run simulation' }).click();
      // Responsiveness probe: main thread must answer while the worker runs.
      const probe = await page.evaluate(() => new Promise((r) => { const t = performance.now(); setTimeout(() => r(performance.now() - t), 0); }));
      await page.waitForFunction((n) => {
        const t = document.querySelector('table.results');
        const btn = [...document.querySelectorAll('button')].find((x) => x.textContent === 'Run simulation');
        return t && t.caption?.textContent?.includes(n) && t.querySelectorAll('tbody tr').length >= 1 && btn;
      }, rounds.toLocaleString('en-US'), { timeout: 120000 });
      const ms = Date.now() - t0;
      const rows = await page.locator('table.results tbody tr').allTextContents();
      return { ms, rows, probe };
    };

    const r10 = await runLab(10000);
    record('Lab: 10k run completes in Web Worker, table has all strategies', r10.rows.length === nStrats && nStrats === 4,
      `${r10.rows.length}/${nStrats} rows, ${r10.ms} ms`);
    for (const r of r10.rows) console.log('      ' + r.replace(/\s+/g, ' ').slice(0, 140));
    const r100 = await runLab(100000);
    record('Lab: 100k x 4 strategies under 40 s (M3: <10 s per strategy)', r100.ms < 40000,
      `${r100.ms} ms total (~${Math.round(r100.ms / 4)} ms/strategy); main-thread setTimeout(0) probe ${r100.probe.toFixed(1)} ms`);
    const workerUsed = await page.evaluate(() => performance.getEntriesByType('resource').some((e) => /worker/.test(e.name)));
    record('Lab: worker script loaded from /assets (same-origin, CSP worker-src self)', workerUsed);
    record('Lab: no console errors / CSP violations', errs.length === 0, errs.join(' | '));
    await page.close();
  }

  // /lab pretty URL is a Netlify rewrite; vite preview may not serve it. Informational only.
  const lab = await (await ctx.newPage()).goto(BASE + '/lab');
  console.log(`INFO  /lab on vite preview -> ${lab?.status()} (Netlify rewrite handles this in prod)`);
} finally {
  await browser.close();
  server.kill();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
