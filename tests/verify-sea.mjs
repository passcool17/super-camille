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
const onlyFlag = args.indexOf('--only');
const only = onlyFlag >= 0 ? args[onlyFlag + 1].split(',') : null;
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
    "{ kind: 'jelly', x: 33.4, y: 10.1, amp: 0.7 },\n        { kind: 'fish', x: 38, y: 9.0, min: 35, max: 41 },\n        { kind: 'jelly', x: 43.2, y: 10.0, amp: 0.7 },",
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
  ],
  coins: ["      rock('r1', 28, 2, 2.6, 2.4),", "      rock('r1', 28, 2, 2.6, 3.6),", "toutes les pièces basses x26-44", [["    [[27.0, 5.6], [28.4, 5.7], [29.8, 5.7], [31.2, 5.5]].forEach(([x, y], i) => collectibles.push(makeCoin('l3_c2_' + i, x, y, i * 0.45)));", "    addCoinArc(collectibles, 'l3_c2', 27, 31.6, 6.6, 1.0, 4);"], ["    [[36.2, 5.1], [37.4, 5.2], [38.6, 5.2], [39.8, 5.1]].forEach(([x, y], k) => collectibles.push(makeCoin('l3_c3_' + k, x, y, k * 0.45)));", "    addCoinArc(collectibles, 'l3_c3', 36.2, 39.8, 4.2, 1.2, 4);"], ["        { kind: 'fish', x: 23, y: 4.2, min: 21, max: 24.6 },", "        { kind: 'fish', x: 24, y: 4.2, min: 21, max: 27 },"], ["        { kind: 'jelly', x: 33.4, y: 10.1, amp: 0.7 },", "        { kind: 'jelly', x: 32.5, y: 8.2, amp: 1.1 },"], ["        { kind: 'fish', x: 38, y: 9.0, min: 35, max: 41 },", "        { kind: 'fish', x: 38, y: 8.5, min: 35, max: 41 },"], ["        { kind: 'jelly', x: 43.2, y: 10.0, amp: 0.7 },", "        { kind: 'jelly', x: 43.2, y: 7.9, amp: 1.3 },"]]],
  light: ["if (uSeaHeroFill > 0.5 && uClimate.x < -0.5) {", "if (false && uSeaHeroFill > 0.5 && uClimate.x < -0.5) {", "Camille lisible sous plateforme x60"],
  fps: ["if (new URLSearchParams(location.search).get('fps') !== '1') return;", "if (true) return;", "compteur ?fps=1"],
  fpsAlways: ["if (new URLSearchParams(location.search).get('fps') !== '1') return;", "if (false) return; // always show fps", "compteur ?fps=1"],
};

function startServer(mutationKey = null) {
  const mime = { '.html': 'text/html', '.webmanifest':'application/manifest+json', '.js': 'text/javascript', '.json': 'application/json', '.mp3': 'audio/mpeg', '.jpg': 'image/jpeg', '.png': 'image/png', '.css': 'text/css', '.wasm': 'application/wasm' };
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
        for (const [f, t] of (MUTATIONS[mutationKey][3] || [])) {
          if (!broken.includes(f)) { res.writeHead(500); res.end('prove-fail: motif introuvable pour ' + mutationKey); return; }
          broken = broken.replace(f, () => t);
        }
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
  // Keep the original high-quality regression checks; --low tests Mode S20.
  { const u = new URL(url); if (!u.searchParams.has('q')) { u.searchParams.set('q', args.includes('--low') ? 'low' : 'high'); url = u.href; } }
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

async function runAllLowCoinsBot(page) {
  return page.evaluate(() => {
    const S = SMR.State, I = SMR.Input, E = SMR.Engine;
    const runs = [];
    let hits = 0;
    const positions = [];
    const onHit = () => { hits++; positions.push([+S.player.x.toFixed(2), +S.player.y.toFixed(2)]); };
    const listened = !!(SMR.Events && SMR.Events.on && SMR.Events.off);
    if (listened) SMR.Events.on('player:hurt', onHit);
    try {
      // qa: only right + swim, decision every 6 frames (same policy as QA).
      // controlled: swims toward each coin centre and dives when too high.
      for (const policy of ['qa', 'controlled']) for (const phase of [0, 120]) {
        SMR_TEST.startGame(3);
        S.powerState = 0;
        E.stepFixed(phase);
        SMR.Gameplay.getSeaCreatures().forEach((e, i) => { e.t = i * 0.73 + phase / 60; e.alive = true; });
        SMR_TEST.teleport(26, 5.0, 0);
        const p = S.player;
        p.vx = 0; p.vy = 0; p.invulnTimer = 0;
        const route = S.level.collectibles.filter(c => c.type === 'coin' && c.x >= 26 && c.x <= 44);
        let deaths = 0, steps = 0, maxY = p.y, stroke = false, dive = false;
        hits = 0; positions.length = 0;
        const lives = S.lives;
        while (steps < 60 * 12 && S.mode === 'playing' && p.x + p.w / 2 < 44.5) {
          const cx = p.x + p.w / 2;
          const c = route.filter(c => !c.collected && c.x >= cx - 0.4 && c.x - cx < 5).sort((a, b) => a.x - b.x)[0];
          if (policy === 'qa') {
            if (steps % 6 === 0) {
              let target = c ? c.y - 0.6 : 3.2;
              if (cx > 35 && cx < 41) target = Math.max(target, 4.2);
              stroke = p.y < target; dive = false;
            }
          } else {
            let target = c ? c.y - p.h / 2 : 4.4;
            if (cx > 35 && cx < 41) target = Math.max(target, 4.2);
            stroke = p.y < target - 0.15 && p.vy <= 0.3;
            dive = (p.y > target + 0.05 && p.vy > 0.0) || p.y > target + 0.25;
          }
          E.stepFixed(1, () => { I.moveX = 1; I.jumpHeld = stroke; I.jumpPressed = false; I.crouchHeld = dive; });
          steps++;
          maxY = Math.max(maxY, p.y);
          if (S.player.dead || S.powerState !== 0 || hits > 0 || S.lives < lives) {
            deaths = Math.max(1, hits);
            if (!positions.length) positions.push([+S.player.x.toFixed(2), +S.player.y.toFixed(2)]);
            break;
          }
        }
        I.moveX = 0; I.jumpHeld = false; I.jumpPressed = false; I.crouchHeld = false;
        const collected = route.filter(c => c.collected).length;
        const safe = deaths === 0 && !S.player.dead && S.mode === 'playing' && S.player.x + S.player.w / 2 >= 44.5 && route.length === 8;
        // The simple QA pilot (right + swim only) must survive the whole route;
        // the pilot aiming at each coin with swim and dive must collect every coin.
        const ok = safe && (policy === 'qa' || collected === route.length);
        runs.push({ policy, phase, ok, x: +S.player.x.toFixed(2), maxY: +maxY.toFixed(2), deaths, collected, total: route.length,
          missed: route.filter(c => !c.collected).map(c => c.x), hurt: positions.map(v => v.slice()) });
      }
    } finally {
      if (listened) SMR.Events.off('player:hurt', onHit);
      I.moveX = 0; I.jumpHeld = false; I.jumpPressed = false; I.crouchHeld = false;
    }
    return { ok: runs.length === 4 && runs.every(r => r.ok), runs };
  });
}

async function characterLightCheck(browser, page) {
  await page.evaluate(() => { SMR_TEST.startGame(3); SMR_TEST.teleport(60, 2.05, 0); });
  await page.waitForTimeout(1200);
  await page.evaluate(() => { SMR_TEST.teleport(60, 2.05, 0); });
  await page.waitForTimeout(3000);
  const pos = await page.evaluate(() => {
    const P = SMR.State.player, v = Array.from(SMR.State.camera.viewProj);
    const pr = (X, Y, Z) => {
      const a = v[0] * X + v[4] * Y + v[8] * Z + v[12], b = v[1] * X + v[5] * Y + v[9] * Z + v[13], w = v[3] * X + v[7] * Y + v[11] * Z + v[15];
      return [(a / w + 1) / 2 * innerWidth, (1 - b / w) / 2 * innerHeight];
    };
    return { x: P.x, y: P.y, dead: !!P.dead, top: pr(P.x + P.w / 2, P.y + P.h, P.z || 0), bottom: pr(P.x + P.w / 2, P.y, P.z || 0), draws: SMR.State.metrics.drawCalls };
  });
  const png = await page.screenshot({ timeout: 120000 });
  const decoder = await browser.newPage();
  let result;
  try {
    result = await decoder.evaluate(async ({ data, pos }) => {
      const img = new Image();
      img.src = 'data:image/png;base64,' + data;
      await img.decode();
      const canvas = document.createElement('canvas');
      canvas.width = img.width; canvas.height = img.height;
      const g = canvas.getContext('2d'); g.drawImage(img, 0, 0);
      // Regions calibrated on the QA portrait capture (projected character height 87.7 px).
      const k = (pos.bottom[1] - pos.top[1]) / 87.72;
      const mean = (rx0, ry0, rx1, ry1) => {
        const x0 = Math.round(pos.top[0] + rx0 * k), y0 = Math.round(pos.top[1] + ry0 * k);
        const w = Math.max(1, Math.round((rx1 - rx0) * k)), h = Math.max(1, Math.round((ry1 - ry0) * k));
        const d = g.getImageData(x0, y0, w, h).data;
        let sum = 0;
        for (let i = 0; i < d.length; i += 4) sum += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
        return +(sum / (w * h)).toFixed(1);
      };
      return { hair: mean(-11.93, 6.63, 6.07, 39.63), shirt: mean(-2.93, 37.63, 12.07, 63.63) };
    }, { data: png.toString('base64'), pos });
  } finally { await decoder.close(); }
  return { ok: !pos.dead && Math.abs(pos.x - 60) < 1 && result.hair >= 150 && result.shirt >= 75 && pos.draws > 0 && pos.draws < 100, ...result, draws: pos.draws };
}

async function readFpsOverlay(page) {
  return page.evaluate(() => {
    const el = document.getElementById('smr-fps');
    if (!el) return { present: false };
    const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
    return { present: true, visible: r.width > 0 && r.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden' && Number(cs.opacity) > 0,
      text: el.textContent, inside: r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight,
      clickThrough: cs.pointerEvents === 'none' };
  });
}

function fpsTextOk(o) {
  if (!o || !o.present || !o.visible || !o.inside || !o.clickThrough) return false;
  const m = /^(\d+) fps · ([\d.]+) ms\n(\d+) draws · (\d+) tris(?:\nGPU tier [\d.]+)?$/.exec(o.text || '');
  return !!m && Number(m[2]) > 0 && Number(m[3]) > 0 && Number(m[4]) > 0;
}

async function fpsCheck(browser, url, existingPlain = null) {
  const plain = existingPlain ? (existingPlain.plain || await readFpsOverlay(existingPlain)) : null;
  const out = { without: plain, with: null };
  for (const enabled of (existingPlain ? [true] : [false, true])) {
    const ctx = await browser.newContext({ viewport: { width: 412, height: 915 } });
    const page = await ctx.newPage();
    try {
      const u = new URL(url);
      if (enabled) u.searchParams.set('fps', '1');
      await ready(page, u.toString());
      await page.evaluate(() => SMR_TEST.startGame(3));
      if (enabled) {
        await page.waitForFunction(() => /draws/.test(document.getElementById('smr-fps')?.textContent || ''), null, { timeout: 8000 }).catch(() => {});
        out.with = await readFpsOverlay(page);
      } else {
        await page.waitForTimeout(800);
        out.without = await readFpsOverlay(page);
      }
    } finally { await ctx.close(); }
  }
  out.ok = !!out.without && !out.without.present && fpsTextOk(out.with);
  return out;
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

  const allCoinsP = await runAllLowCoinsBot(page);
  console.log('ALL_LOW_COINS_PORTRAIT', JSON.stringify(allCoinsP));
  check('toutes les pièces basses x26-44 portrait', allCoinsP.ok, allCoinsP);

  const light = await characterLightCheck(browser, page);
  console.log('CHARACTER_LIGHT', JSON.stringify(light));
  check('Camille lisible sous plateforme x60', light.ok, light);

  const fpsWithout = await readFpsOverlay(page);
  await page.evaluate(() => SMR_TEST.startGame(3));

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
  const allCoinsL = await runAllLowCoinsBot(pageL);
  console.log('ALL_LOW_COINS_LANDSCAPE', JSON.stringify(allCoinsL));
  check('toutes les pièces basses x26-44 landscape', allCoinsL.ok, allCoinsL);
  const lMax = Math.max(...Object.values(lDraws).map(v => v.draws));
  check('draws < 100 landscape (x=19,60,95)', lMax < 100 && lMax > 0, lDraws);

  // Close the landscape game first: one WebGL game at a time loads faster on a busy machine.
  await ctxL.close();
  const dbg = await debugCheck(browser, url, true, logs);
  console.log('DEBUG_GUI', JSON.stringify(dbg));
  check('lil-gui seulement avec ?debug=1', dbg.ok, dbg);
  const fps = { without: fpsWithout, debugWithout: dbg.fpsWithout, with: dbg.fpsWith };
  fps.ok = !fpsWithout.present && !!dbg.fpsWithout && !dbg.fpsWithout.present && fpsTextOk(dbg.fpsWith);
  console.log('FPS_OVERLAY', JSON.stringify(fps));
  check('compteur ?fps=1', fps.ok, fps);

  const realErrors = logs.filter(l => !/favicon/.test(l));
  check('0 erreur console/page/404', realErrors.length === 0, realErrors);
  if (!pageL.isClosed()) await ctxL.close();
  return failures;
}

async function debugCheck(browser, url, withFps = false, logs = null) {
  const out = { noDebugReqs: null, panel: 0, before: null, after: null, ok: false };
  for (const q of ['', '?debug=1']) {
    const ctx = await browser.newContext({ viewport: { width: 412, height: 915 } });
    const page = await ctx.newPage(); const reqs = [];
    if (logs) attachLogs(page, logs);
    page.on('request', (r) => reqs.push(r.url()));
    await ready(page, url + q + (q && withFps ? '&fps=1' : ''));
    await page.evaluate(() => { SMR_TEST.startGame(3); });
    await page.waitForTimeout(1500);
    if (withFps) {
      if (q) await page.waitForFunction(() => /draws/.test(document.getElementById('smr-fps')?.textContent || ''), null, { timeout: 8000 }).catch(() => {});
      out[q ? 'fpsWith' : 'fpsWithout'] = await readFpsOverlay(page);
    }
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
  for (const key of Object.keys(MUTATIONS).filter(k => !only || only.includes(k))) {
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
      } else if (key === 'coins') {
        await page.evaluate(() => SMR.Engine.stop());
        const portrait = await runAllLowCoinsBot(page);
        await page.setViewportSize({ width: 915, height: 412 });
        const landscape = await runAllLowCoinsBot(page);
        detail = { portrait: portrait.runs, landscape: landscape.runs };
        failed = !portrait.ok && !landscape.ok && [...portrait.runs, ...landscape.runs].some(r => r.deaths > 0);
      } else if (key === 'light') {
        detail = await characterLightCheck(browser, page);
        failed = !detail.ok && (detail.hair < 150 || detail.shirt < 75);
      } else if (key === 'fps' || key === 'fpsAlways') {
        await page.waitForTimeout(800);
        const plain = await readFpsOverlay(page);
        await ctx.close();
        detail = await fpsCheck(browser, url, { plain });
        failed = !detail.ok;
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
