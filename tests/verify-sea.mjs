#!/usr/bin/env node
// Smoke test de la zone sous-marine de Super Camille.
// Usage : node tests/verify-sea.mjs [--url URL] [--prove-fail]
// --prove-fail : sert la page avec la brasse cassee (poussee vers le haut inversee) ; le test doit echouer. Sortie 0 seulement si un controle echoue.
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
const PREVIEW = path.join(ROOT, 'previews');
fs.mkdirSync(PREVIEW, { recursive: true });

const failures = [];
const notes = [];
function check(name, cond, detail) {
  if (cond) console.log('PASS', name);
  else {
    console.log('FAIL', name, detail === undefined ? '' : JSON.stringify(detail));
    failures.push(name);
  }
}

function startServer() {
  const mime = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.mp3': 'audio/mpeg', '.jpg': 'image/jpeg', '.png': 'image/png', '.css': 'text/css', '.wasm': 'application/wasm' };
  const server = http.createServer((req, res) => {
    const u = decodeURIComponent((req.url || '/').split('?')[0]);
    let file = path.join(ROOT, u === '/' ? 'index.html' : u);
    if (!file.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
    fs.readFile(file, (err, buf) => {
      if (err) { res.writeHead(404); res.end('missing'); return; }
      if (proveFail && /index\.html$/.test(file)) {
        const src = buf.toString('utf8');
        const broken = src.replace('p.vy = Math.max(p.vy, SWIM.stroke);', 'p.vy = Math.min(p.vy, -SWIM.stroke);');
        if (broken === src) { res.writeHead(500); res.end('prove-fail: motif introuvable'); return; }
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
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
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


async function main() {
  let server = null, url = givenUrl;
  if (!url) { server = await startServer(); url = 'http://127.0.0.1:' + server.address().port + '/index.html'; }
  const browser = await launch();
  const logs = [];
  try {
    const ctx = await browser.newContext({ viewport: { width: 412, height: 915 } });
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    attachLogs(page, logs);
    await ready(page, url);
    const order = await page.evaluate(() => [...document.querySelectorAll('[data-start-zone]')].map(b => b.dataset.startZone + ':' + b.innerText.replace(/\s+/g, ' ').trim()));
    check('ordre du titre', order.map(o => o[0]).join(',') === '0,3,1,2', order);
    const info = await page.evaluate(() => {
      SMR_TEST.startGame(3);
      const S = SMR.State, L = S.level;
      return { idx: S.levelIndex, mode: S.mode, name: L.name, under: !!L.underwater, power: S.powerState,
        coins: L.collectibles.filter(c => c.type === 'coin').length, cores: L.collectibles.filter(c => c.type === 'core').length,
        foes: SMR.Gameplay.getSeaCreatures().map(e => e.kind) };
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
    console.log('SWIM', JSON.stringify(swim));
    check('nage vers le haut', swim.y1 > swim.y0 + 1.5 && swim.strokes >= 2, swim);
    check('redescend lentement', swim.yB < swim.yA && swim.yA - swim.yB < 3.5, swim);
    check('élan horizontal', swim.v1 > 1 && swim.v2 > 0.3 && swim.v2 < swim.v1, swim);
    await page.evaluate(() => { SMR_TEST.teleport(19, 7.5, 0); SMR.Engine.stepFixed(5); });
    await page.waitForTimeout(4000);
    const m = await page.evaluate(() => ({ draws: SMR.State.metrics.drawCalls, tris: SMR.State.metrics.triangles, set: SMR.SetDressing.stats() }));
    console.log('METRICS', JSON.stringify(m));
    await shot(cdp, 'sea-p1-412x915.png');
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
    console.log('RUN', JSON.stringify(run));
    check('traversée jusqu’au but', run.mode === 'level_clear', run);
    const saved = await page.evaluate(() => CamilleProgress.load().zones[3]);
    check('médaille mer enregistrée', saved.cleared && saved.medals.clear, saved);
    const realErrors = logs.filter(l => !/favicon/.test(l));
    check('0 erreur console/page/404', realErrors.length === 0, realErrors);
    await ctx.close();
  } finally { await browser.close(); if (server) server.close(); }
  if (proveFail) {
    if (failures.length) { console.log('RESULT PROVE-FAIL OK (le test a bien echoue) :', failures.join(' | ')); process.exit(0); }
    console.log('RESULT PROVE-FAIL BAD (le test passe alors que la nage est cassee)'); process.exit(1);
  }
  if (failures.length) { console.log('RESULT FAIL', failures.join(' | ')); process.exit(1); }
  console.log('RESULT PASS'); process.exit(0);
}
main().catch(err => { console.error('RESULT ERROR', err && err.stack || err); process.exit(1); });
