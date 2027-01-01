#!/usr/bin/env node
// Vérifie les expressions animées du visage de Camille (clignements, joyeuse, coup, concentrée).
// Usage : node tests/verify-camille-expressions.mjs [--url URL] [--prove-fail]
//   --prove-fail : fige le crochet CamilleFace (poids à 0, aucun clignement) et réussit seulement si le contrôle échoue.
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
const failures = [];
function check(name, cond, detail) {
  if (cond) console.log('PASS', name);
  else { console.log('FAIL', name, detail === undefined ? '' : JSON.stringify(detail)); failures.push(name); }
}
function startServer() {
  const mime = { '.html': 'text/html', '.webmanifest':'application/manifest+json', '.js': 'text/javascript', '.json': 'application/json', '.mp3': 'audio/mpeg', '.jpg': 'image/jpeg', '.png': 'image/png', '.css': 'text/css' };
  const server = http.createServer((req, res) => {
    const u = decodeURIComponent((req.url || '/').split('?')[0]);
    const file = path.join(ROOT, u === '/' ? 'index.html' : u);
    if (!file.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
    fs.readFile(file, (err, buf) => {
      if (err) { res.writeHead(404); res.end('missing'); return; }
      res.writeHead(200, { 'content-type': mime[path.extname(file)] || 'application/octet-stream' });
      res.end(buf);
    });
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}


async function main() {
  let server = null;
  let url = givenUrl;
  if (!url) { server = await startServer(); url = 'http://127.0.0.1:' + server.address().port + '/index.html'; }
  console.log('URL', url, proveFail ? 'prove-fail' : 'normal');
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const logs = [], missing = [];
  try {
    const page = await browser.newPage({ viewport: { width: 206, height: 458 } });
    page.on('pageerror', (e) => logs.push('pageerror: ' + e.message.slice(0, 200)));
    page.on('console', (m) => { if (m.type() === 'error') logs.push('console: ' + m.text().slice(0, 200)); });
    page.on('response', (r) => { if (r.status() === 404) missing.push(r.url()); });
    if (proveFail) {
      // Disable the expression system in the served page: every update returns neutral weights.
      await page.route('**/*', async (route) => {
        const req = route.request();
        if (req.resourceType() !== 'document') return route.continue();
        const resp = await route.fetch();
        let body = await resp.text();
        body = body.replace('const fx=Face.update(t,p,w,u);', 'const fx={hurt:0,happy:0,focused:0,blink:0,neutral:1};');
        await route.fulfill({ response: resp, body });
      });
    }
    await page.goto(url, { waitUntil: 'load', timeout: 120000 });
    await page.waitForFunction(() => window.__READY === true && window.SMR && window.SMR_TEST && document.getElementById('smr-boot-overlay')?.hidden, null, { timeout: 240000 });

    const result = await page.evaluate(() => {
      const out = [];
      const add = (name, ok, detail) => out.push({ name, ok: !!ok, detail });
      const F = window.CamilleFace;
      const hook = F && ['state', 'weights', 'blinkCount', 'force'].every((k) => typeof F[k] === 'function');
      add('crochet window.CamilleFace présent', hook);
      if (!hook) return out;

      // Advance the real hero pose without GPU rendering, on a controlled 60 Hz clock.
      const realNow = performance.now.bind(performance);
      let clock = realNow();
      performance.now = () => clock;
      let lids = null;
      const push = SMR.Engine.pushDraw;
      SMR.Engine.pushDraw = function (d) {
        if (d && (d.mesh === 'smr3_upperLid' || d.mesh === 'smr3_lowerLid')) {
          lids = lids || {};
          lids[d.mesh] = d.mossBoost;
        }
        return push.apply(this, arguments);
      };
      const tick = (seconds, input) => {
        const n = Math.max(1, Math.round(seconds * 60));
        let peak = { blink: 0, happy: 0, hurt: 0, focused: 0 };
        for (let k = 0; k < n; k++) {
          clock += 1000 / 60;
          if (input) SMR.Engine.stepFixed(1, () => input(k));
          SMR.Engine.clearFrameQueues();
          SMR.Meshes.drawMario(SMR.State.player, SMR.Motion.time);
          const w = F.weights();
          for (const key of Object.keys(peak)) peak[key] = Math.max(peak[key], w[key] || 0);
        }
        SMR.Engine.clearFrameQueues();
        return peak;
      };
      try {
        const b0 = F.blinkCount();
        let blinkPeak = 0, lidClosed = 0;
        for (let k = 0; k < 16; k++) {
          const p = tick(0.5);
          blinkPeak = Math.max(blinkPeak, p.blink);
        }
        const b1 = F.blinkCount();
        add('titre : clignements naturels en 8 s', b1 > b0 && blinkPeak > 0.9, { b0, b1, blinkPeak });
        for (let k = 0; k < 10 && F.weights().blink > 0.05; k++) tick(0.1);
        add('titre : yeux rouverts après clignement', F.weights().blink < 0.1, F.weights());

        for (const name of ['happy', 'hurt', 'focused', 'blink', 'neutral']) {
          F.force(name, 1.2);
          tick(1);
          const w = F.weights();
          add('force ' + name + ' : poids > 0,95', w[name] > 0.95 && (name === 'blink' || w.blink < 0.05), { w, lids });
          if (name === 'blink') lidClosed = lids ? -lids.smr3_upperLid - 5.4 : null;
        }
        add('clignement : paupière supérieure réellement fermée', lidClosed > 0.9, { lidClosed });
        add('force refuse un nom inconnu', F.force('inconnu', 1) === false);
        tick(1.5);

        SMR_TEST.startGame(0);
        SMR.State.enemies.length = 0;
        tick(1.2);
        add('zone 1 : visage neutre au départ', F.weights().neutral > 0.95 && !F.weights().forced, F.weights());

        const jump = tick(0.6, (k) => { SMR.Input.jumpPressed = k === 0; SMR.Input.jumpHeld = k < 20; });
        SMR.Input.jumpPressed = false; SMR.Input.jumpHeld = false;
        add('saut réel -> joyeuse', jump.happy > 0.5, { jump, y: SMR.State.player.y });
        tick(2);

        const sprint = tick(1, () => { SMR.Input.moveX = 1; SMR.Input.sprintHeld = true; });
        add('course réelle -> concentrée', sprint.focused > 0.5, { sprint, vx: SMR.State.player.vx, mode: SMR.State.mode });
        SMR.Input.moveX = 0; SMR.Input.sprintHeld = false;
        tick(1.5);

        SMR.Events.emit('coin:collected', { type: 'core', coins: 2500, score: 2500, pos: [0, 0, 0] });
        tick(0.8);
        add('événement noyau -> joyeuse', F.weights().happy > 0.95, F.weights());

        SMR_TEST.setPower(1);
        SMR.State.player.invulnTimer = 0;
        SMR.Gameplay.damagePlayer(-1);
        tick(0.5);
        add('dégâts réels -> grimace, prioritaire sur joyeuse', F.weights().hurt > 0.9 && F.state() === 'hurt', F.weights());

        SMR_TEST.startGame(0);
        SMR.State.enemies.length = 0;
        tick(1.5);
        SMR_TEST.setPower(2); tick(3);
        const fire = tick(0.5, (k) => { SMR.Input.firePressed = k === 0; SMR.Input.fireHeld = k === 0; });
        SMR.Input.firePressed = false; SMR.Input.fireHeld = false;
        add('tir réel de boule de feu -> concentrée', fire.focused > 0.5, fire);

        SMR_TEST.startGame(0);
        tick(1.5);
        const g = SMR.State.level.goal.pos;
        SMR_TEST.teleport(g[0], g[1] + 0.2, 0);
        tick(1.5, () => {});
        tick(0.5);
        add('fin de zone réelle -> joyeuse', SMR.State.mode === 'level_clear' && F.weights().happy > 0.95, { mode: SMR.State.mode, w: F.weights() });
      } finally {
        SMR.Engine.pushDraw = push;
        delete performance.now;
        if (performance.now() === clock) performance.now = realNow;
      }
      return out;
    });
    for (const r of result) check(r.name, r.ok, r.detail);
    check('0 erreur console/page', logs.length === 0, logs);
    check('0 réponse 404', missing.length === 0, missing);
  } catch (e) {
    console.log('FAIL exception', e.message); failures.push('exception');
  } finally {
    await browser.close(); if (server) server.close();
  }
  if (proveFail) {
    const proved = failures.length > 0 && !failures.includes('exception');
    console.log(proved ? 'PROVE-FAIL OK : ' + failures.length + ' contrôle(s) en échec avec le système désactivé.' : 'PROVE-FAIL ÉCHEC.');
    process.exit(proved ? 0 : 1);
  }
  console.log(failures.length ? 'RÉSULTAT : ÉCHEC (' + failures.length + ')' : 'RÉSULTAT : OK');
  process.exit(failures.length ? 1 : 0);
}
main();
