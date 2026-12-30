#!/usr/bin/env node
// Verification automatisee du Recif des lucioles (Super Camille).
// Usage : node tests/verify-sea.mjs [--url URL] [--prove-fail] [--shots-prefix PREFIX]
// --prove-fail : teste chaque mutation (nage, draws, eau, passage bas, vie marine) et verifie que le check associe echoue.
import { chromium } from '/usr/local/lib/pnpm/5/.pnpm/playwright@1.63.0-alpha-2026-08-31/node_modules/playwright/index.mjs';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const proveFail = args.includes('--prove-fail');
const urlFlag = args.indexOf('--url');
const givenUrl = urlFlag >= 0 ? args[urlFlag + 1] : null;
const prefixFlag = args.indexOf('--shots-prefix');
const shotsPrefix = prefixFlag >= 0 ? args[prefixFlag + 1] : 'sea-p1';
const PREVIEW = path.join(ROOT, 'previews');
fs.mkdirSync(PREVIEW, { recursive: true });

const MUTATIONS = {
  swim: [
    'p.vy = Math.max(p.vy, SWIM.stroke);',
    'p.vy = Math.min(p.vy, -SWIM.stroke);',
    'nage vers le haut'
  ],
  draws: [
    'if(L.underwater){orchard.clear();}',
    'if(false && L.underwater){orchard.clear();}',
    'draws < 100'
  ],
  water: [
    '_target.fogDensity = 0.022;',
    '_target.fogDensity = 0.075;',
    'eau claire (brouillard)'
  ],
  passage: [
    "{ kind: 'jelly', x: 32.5, y: 8.2, amp: 1.1 },\n        { kind: 'fish', x: 38, y: 8.5, min: 35, max: 41 },\n        { kind: 'jelly', x: 43.2, y: 7.9, amp: 1.3 },",
    "{ kind: 'jelly', x: 33, y: 5.0, amp: 1.8 },\n        { kind: 'fish', x: 38, y: 6.5, min: 35, max: 41 },\n        { kind: 'jelly', x: 42.5, y: 5.5, amp: 2.0 },",
    'passage bas x30-42 survivable'
  ],
  debug: [
    "  if (!/[?&]debug=1(&|$)/.test(location.search)) return;",
    "  if (false) return;",
    'lil-gui seulement avec ?debug=1'
  ],
  sealife: [
    'let ambDrawn = 0;',
    'let ambDrawn = 0; schools.length = 0;',
    'vie marine ambiance instanciee'
  ]
};

function startServer(mutationKey = null) {
  const mime = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.mp3': 'audio/mpeg', '.jpg': 'image/jpeg', '.png': 'image/png', '.css': 'text/css', '.wasm': 'application/wasm' };
  const server = http.createServer((req, res) => {
    const u = decodeURIComponent((req.url || '/').split('?')[0]);
    let file = path.join(ROOT, u === '/' ? 'index.html' : u);
    if (!file.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
    fs.readFile(file, (err, buf) => {
      if (err) { res.writeHead(404); res.end('missing'); return; }
      if (mutationKey && /index\.html$/.test(file)) {
        const [from, to] = MUTATIONS[mutationKey];
        const src = buf.toString('utf8');
        let broken = src.replace(from, to);
        if (mutationKey === 'draws') {
          broken = broken.replace('li === 3 ? 0 : Math.floor(x / CH)', 'Math.floor(x / CH)');
          broken = broken.replace('if(State.level?.underwater)return;', 'if(false && State.level?.underwater)return;').replace('if (state.level && state.level.underwater) {\n        if (!this._seaShadowCleared)', 'if (false && state.level && state.level.underwater) {\n        if (!this._seaShadowCleared)');
        }
        if (broken === src) { res.writeHead(500); res.end('prove-fail: motif introuvable pour ' + mutationKey); return; }
        buf = Buffer.from(broken);
      }
      res.writeHead(200, { 'content-type': mime[path.extname(file)] || 'application/octet-stream' });
      res.end(buf);
    });
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

async function launch() {
  return chromium.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: true,
    args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
  });
}

function attachLogs(page, bag) {
  page.on('console', (m) => { if (m.type() === 'error') bag.push('console: ' + m.text().slice(0, 240)); });
  page.on('pageerror', (e) => bag.push('pageerror: ' + e.message.slice(0, 240)));
  page.on('requestfailed', (r) => { const err = r.failure()?.errorText || ''; if (err === 'net::ERR_ABORTED') return; bag.push('reqfail: ' + r.url() + ' ' + err); });
  page.on('response', (r) => { if (r.status() >= 400) bag.push('http ' + r.status() + ' ' + r.url()); });
}

async function ready(page, url) {
  await page.goto(url, { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => window.__READY === true && window.CamilleProgress && document.getElementById('smr-boot-overlay')?.hidden, null, { timeout: 180000 });
}

async function shot(cdp, name) {
  const sh = await cdp.send('Page.captureScreenshot', { format: 'png' });
  const dest = path.join(PREVIEW, name);
  fs.writeFileSync(dest, Buffer.from(sh.data, 'base64'));
  return dest;
}

async function runLowPassageBot(page) {
  return page.evaluate(() => {
    SMR_TEST.startGame(3);
    const S = SMR.State, I = SMR.Input, E = SMR.Engine;
    S.powerState = 0;
    SMR_TEST.teleport(30, 5.2, 0);
    S.player.vx = 0; S.player.vy = 0; S.player.invulnTimer = 0;
    // Let enemies settle cleanly and keep all enemies alive
    for (const e of SMR.Gameplay.getSeaCreatures()) e.alive = true;
    const coinsBefore = S.coins;
    let steps = 0, died = false, minY = 99;
    while (steps < 60 * 14 && S.mode === 'playing' && S.player.x < 42.2) {
      const p = S.player;
      if (p.dead) { died = true; break; }
      minY = Math.min(minY, p.y);
      // Swim gently along the low coin arc l3_c3 (x 36.2..39.8, y 4.2..5.4)
      const needStroke = p.y < 4.35 && p.vy < 0.1;
      E.stepFixed(1, () => {
        I.moveX = 1;
        I.jumpHeld = needStroke;
        I.jumpPressed = needStroke && (steps % 12 === 0);
      });
      steps++;
    }
    I.moveX = 0; I.jumpHeld = false; I.jumpPressed = false;
    return {
      ok: !died && !S.player.dead && S.mode === 'playing' && S.player.x >= 42.0,
      x: +S.player.x.toFixed(2),
      y: +S.player.y.toFixed(2),
      dead: !!S.player.dead,
      mode: S.mode,
      coinsGained: S.coins - coinsBefore,
      minY: +minY.toFixed(2)
    };
  });
}

async function runFullSuite(browser, url, takeShots) {
  const failures = [];
  const check = (name, cond, detail) => {
    if (cond) console.log('PASS', name);
    else { console.log('FAIL', name, detail === undefined ? '' : JSON.stringify(detail)); failures.push(name); }
  };
  const logs = [];

  // --- Portrait 412x915 ---
  const ctxP = await browser.newContext({ viewport: { width: 412, height: 915 } });
  const page = await ctxP.newPage();
  const cdp = await ctxP.newCDPSession(page);
  attachLogs(page, logs);
  await ready(page, url);

  const order = await page.evaluate(() => [...document.querySelectorAll('[data-start-zone]')].map(b => b.dataset.startZone + ':' + b.innerText.replace(/\s+/g, ' ').trim()));
  check('ordre du titre', order.map(o => o[0]).join(',') === '0,3,1,2', order);

  const info = await page.evaluate(() => {
    SMR_TEST.startGame(3);
    const S = SMR.State, L = S.level;
    return {
      idx: S.levelIndex, mode: S.mode, name: L.name, under: !!L.underwater, power: S.powerState,
      coins: L.collectibles.filter(c => c.type === 'coin').length,
      cores: L.collectibles.filter(c => c.type === 'core').length,
      foes: SMR.Gameplay.getSeaCreatures().map(e => e.kind)
    };
  });
  console.log('INFO', JSON.stringify(info));
  check('zone mer chargée', info.idx === 3 && info.mode === 'playing' && info.under, info);
  check('pas de feu au départ', info.power === 0, info.power);
  check('pièces et noyau', info.coins >= 40 && info.cores === 1, info);
  check('3 créatures', ['fish', 'jelly', 'squid'].every(k => info.foes.includes(k)), info.foes);

  const swim = await page.evaluate(() => {
    const S = SMR.State, I = SMR.Input, E = SMR.Engine;
    E.stepFixed(20);
    const p = S.player, y0 = p.y;
    E.stepFixed(1, () => { I.jumpPressed = true; I.jumpHeld = true; });
    E.stepFixed(40, () => { I.jumpHeld = true; });
    const y1 = p.y, strokes = p.swimStrokes || 0;
    I.jumpHeld = false;
    let peak = y1;
    for (let i = 0; i < 60; i++) { E.stepFixed(1); peak = Math.max(peak, p.y); }
    const yA = p.y;
    E.stepFixed(60);
    const yB = p.y;
    const x0 = p.x;
    E.stepFixed(30, () => { I.moveX = 1; });
    const v1 = p.vx; I.moveX = 0;
    E.stepFixed(10);
    return { y0, y1, strokes, peak, yA, yB, v1, v2: p.vx, moved: p.x - x0 };
  });
  check('nage vers le haut', swim.y1 > swim.y0 + 1.5 && swim.strokes >= 2, swim);
  check('redescend lentement', swim.yB < swim.yA && swim.yA - swim.yB < 3.5, swim);
  check('élan horizontal', swim.v1 > 1 && swim.v2 > 0.3 && swim.v2 < swim.v1, swim);

  // Check 1 (portrait): draw calls < 100 at x=19, 60, 95 + Check 2 (water clarity) + Check 4 (ambient sea life)
  const pDraws = {};
  let waterInfo = null;
  let ambCount = 0;
  for (const x of [19, 60, 95]) {
    await page.evaluate((x) => {
      for (const e of SMR.Gameplay.getSeaCreatures()) e.alive = true;
      SMR_TEST.teleport(x, 6.2, 0);
      SMR.Engine.stepFixed(6);
    }, x);
    await page.waitForTimeout(2200);
    const m = await page.evaluate(() => {
      const S = SMR.State, w = S.weather;
      return {
        draws: S.metrics.drawCalls,
        tris: S.metrics.triangles,
        fogDensity: w.fogDensity,
        fogColor: Array.from(w.fogColor || []),
        mistMotes: w.mistMotes,
        amb: SMR._seaAmbientCount || 0
      };
    });
    pDraws['x' + x] = { draws: m.draws, tris: m.tris };
    if (x === 19) {
      waterInfo = { fogDensity: m.fogDensity, fogColor: m.fogColor, mistMotes: m.mistMotes };
      ambCount = m.amb;
      if (takeShots) await shot(cdp, shotsPrefix + '-412x915.png');
    }
  }
  console.log('DRAWS_PORTRAIT', JSON.stringify(pDraws));
  const pMax = Math.max(...Object.values(pDraws).map(v => v.draws));
  check('draws < 100 portrait (x=19,60,95)', pMax < 100 && pMax > 0, pDraws);

  // Water clarity check: low fogDensity, deep blue fogColor, no milky mistMotes, crisp gradient
  console.log('WATER', JSON.stringify(waterInfo));
  check(
    'eau claire (brouillard)',
    waterInfo && waterInfo.fogDensity > 0 && waterInfo.fogDensity <= 0.035 && (waterInfo.mistMotes ?? 0) <= 0.15 && waterInfo.fogColor[2] > waterInfo.fogColor[0] * 3,
    waterInfo
  );

  // Ambient sea-life check
  console.log('AMBIENT_FISH', ambCount);
  check('vie marine ambiance instanciee', ambCount >= 5, { ambCount });

  // Check 3: fairer low passage at x 30-42 with enemies ON
  const passRes = await runLowPassageBot(page);
  console.log('LOW_PASSAGE', JSON.stringify(passRes));
  check('passage bas x30-42 survivable', passRes.ok && passRes.coinsGained >= 2, passRes);

  // Contact damage + full traversal + medal
  const hit = await page.evaluate(() => {
    const S = SMR.State, e = SMR.Gameplay.getSeaCreatures()[0];
    S.powerState = 1; S.player.invulnTimer = 0;
    SMR_TEST.teleport(e.x - S.player.w / 2, e.y - S.player.h / 2, 0);
    SMR.Engine.stepFixed(2);
    return { power: S.powerState, dead: S.player.dead };
  });
  check('contact = dégâts', hit.power === 0 || hit.dead, hit);

  const run = await page.evaluate(() => {
    SMR_TEST.startGame(3);
    const S = SMR.State, I = SMR.Input, E = SMR.Engine;
    for (const e of SMR.Gameplay.getSeaCreatures()) e.alive = false;
    let n = 0;
    while (S.mode === 'playing' && n < 60 * 120) {
      const p = S.player;
      E.stepFixed(1, () => { I.moveX = 1; I.jumpHeld = p.y < 10.2; });
      n++;
    }
    I.moveX = 0; I.jumpHeld = false;
    return { mode: S.mode, t: S.levelTime, x: S.player.x };
  });
  check('traversée jusqu’au but', run.mode === 'level_clear', run);

  const saved = await page.evaluate(() => CamilleProgress.load().zones[3]);
  check('médaille mer enregistrée', saved.cleared && saved.medals.clear, saved);
  await ctxP.close();

  // --- Landscape 915x412 ---
  const ctxL = await browser.newContext({ viewport: { width: 915, height: 412 } });
  const pageL = await ctxL.newPage();
  const cdpL = await ctxL.newCDPSession(pageL);
  attachLogs(pageL, logs);
  await ready(pageL, url);
  await pageL.evaluate(() => SMR_TEST.startGame(3));
  const lDraws = {};
  for (const x of [19, 60, 95]) {
    await pageL.evaluate((x) => {
      for (const e of SMR.Gameplay.getSeaCreatures()) e.alive = true;
      SMR_TEST.teleport(x, 6.2, 0);
      SMR.Engine.stepFixed(6);
    }, x);
    await pageL.waitForTimeout(2200);
    const m = await pageL.evaluate(() => ({ draws: SMR.State.metrics.drawCalls, tris: SMR.State.metrics.triangles }));
    lDraws['x' + x] = m;
    if (x === 19 && takeShots) await shot(cdpL, shotsPrefix + '-915x412.png');
  }
  console.log('DRAWS_LANDSCAPE', JSON.stringify(lDraws));
  const lMax = Math.max(...Object.values(lDraws).map(v => v.draws));
  check('draws < 100 landscape (x=19,60,95)', lMax < 100 && lMax > 0, lDraws);

  const dbg = await debugCheck(browser, url);
  console.log('DEBUG_GUI', JSON.stringify(dbg));
  check('lil-gui seulement avec ?debug=1', dbg.ok, dbg);

  const realErrors = logs.filter(l => !/favicon/.test(l));
  check('0 erreur console/page/404', realErrors.length === 0, realErrors);
  await ctxL.close();
  return failures;
}

async function debugCheck(browser, url) {
  const out = { noDebugReqs: null, panel: 0, before: null, after: null, ok: false };
  for (const q of ['', '?debug=1']) {
    const ctx = await browser.newContext({ viewport: { width: 412, height: 915 } });
    const page = await ctx.newPage(); const reqs = [];
    page.on('request', (r) => reqs.push(r.url()));
    await ready(page, url + q);
    await page.evaluate(() => { SMR_TEST.startGame(3); });
    await page.waitForTimeout(1500);
    if (!q) out.noDebugReqs = reqs.filter((u) => /lil-gui/.test(u)).length;
    else {
      out.loaded = reqs.filter((u) => /lil-gui/.test(u)).length;
      out.panel = await page.locator('#sea-debug-gui').count();
      if (out.panel) {
        out.before = await page.evaluate(() => SMR.State.weather.fogDensity);
        const inp = page.locator('#sea-debug-gui .lil-controller.lil-number input').nth(1);
        await inp.click({ timeout: 5000 }); await inp.fill('0.08', { timeout: 5000 }); await inp.press('Enter');
        await page.waitForTimeout(2500);
        out.after = await page.evaluate(() => SMR.State.weather.fogDensity);
      }
    }
    await ctx.close();
  }
  out.ok = out.noDebugReqs === 0 && out.panel === 1 && out.after !== null && out.after > out.before + 0.005;
  return out;
}

async function runProveFail(browser) {
  let allProven = true;
  for (const key of Object.keys(MUTATIONS)) {
    const expectedSubstr = MUTATIONS[key][2];
    const srv = await startServer(key);
    const url = 'http://127.0.0.1:' + srv.address().port + '/index.html';
    const ctx = await browser.newContext({ viewport: { width: 412, height: 915 } });
    const page = await ctx.newPage();
    let failed = false, detail = null;
    try {
      await ready(page, url);
      await page.evaluate(() => SMR_TEST.startGame(3));
      if (key === 'swim') {
        const sw = await page.evaluate(() => {
          const S = SMR.State, I = SMR.Input, E = SMR.Engine;
          E.stepFixed(20); const p = S.player, y0 = p.y;
          E.stepFixed(1, () => { I.jumpPressed = true; I.jumpHeld = true; });
          E.stepFixed(40, () => { I.jumpHeld = true; });
          I.jumpHeld = false;
          return { y0, y1: p.y, strokes: p.swimStrokes || 0 };
        });
        failed = !(sw.y1 > sw.y0 + 1.5 && sw.strokes >= 2);
        detail = sw;
      } else if (key === 'draws') {
        await page.evaluate(() => { SMR_TEST.teleport(60, 6.2, 0); SMR.Engine.stepFixed(6); });
        await page.waitForTimeout(2200);
        const d = await page.evaluate(() => SMR.State.metrics.drawCalls);
        failed = !(d < 100);
        detail = { draws: d };
      } else if (key === 'water') {
        await page.evaluate(() => { SMR.Engine.stepFixed(240); });
        const w = await page.evaluate(() => ({ fogDensity: SMR.State.weather.fogDensity }));
        failed = !(w.fogDensity <= 0.035);
        detail = w;
      } else if (key === 'passage') {
        const pr = await runLowPassageBot(page);
        failed = !(pr.ok && pr.coinsGained >= 2);
        detail = pr;
      } else if (key === 'debug') {
        const d = await debugCheck(browser, url);
        failed = !d.ok;
        detail = d;
      } else if (key === 'sealife') {
        await page.evaluate(() => { SMR_TEST.teleport(19, 6.2, 0); SMR.Engine.stepFixed(6); });
        await page.waitForTimeout(1800);
        const amb = await page.evaluate(() => SMR._seaAmbientCount || 0);
        failed = !(amb >= 5);
        detail = { amb };
      }
    } finally {
      await ctx.close();
      srv.close();
    }
    console.log(failed ? 'PROVE-FAIL OK' : 'PROVE-FAIL BAD', key, '(' + expectedSubstr + ')', JSON.stringify(detail));
    if (!failed) allProven = false;
  }
  return allProven;
}

async function main() {
  const browser = await launch();
  try {
    if (proveFail) {
      const ok = await runProveFail(browser);
      if (ok) { console.log('RESULT PROVE-FAIL OK (tous les checks echouent sans leur correctif)'); process.exit(0); }
      console.log('RESULT PROVE-FAIL BAD'); process.exit(1);
    }
    let server = null, url = givenUrl;
    if (!url) { server = await startServer(); url = 'http://127.0.0.1:' + server.address().port + '/index.html'; }
    try {
      const failures = await runFullSuite(browser, url, true);
      if (failures.length) { console.log('RESULT FAIL', failures.join(' | ')); process.exit(1); }
      console.log('RESULT PASS'); process.exit(0);
    } finally { if (server) server.close(); }
  } finally { await browser.close(); }
}

main().catch(err => { console.error('RESULT ERROR', err && err.stack || err); process.exit(1); });
