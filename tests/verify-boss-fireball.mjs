#!/usr/bin/env node
// Vérifie que le boss encaisse deux fois plus de boules de feu qu'avant (12 PV, 0,5 par boule).
// Usage : node tests/verify-boss-fireball.mjs [--url URL] [--prove-fail]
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
  else {
    console.log('FAIL', name, detail === undefined ? '' : JSON.stringify(detail));
    failures.push(name);
  }
}

function startServer() {
  const mime = { '.html': 'text/html', '.webmanifest':'application/manifest+json', '.js': 'text/javascript', '.json': 'application/json', '.mp3': 'audio/mpeg', '.jpg': 'image/jpeg', '.png': 'image/png' };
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
  if (!url) {
    server = await startServer();
    url = 'http://127.0.0.1:' + server.address().port + '/index.html';
  }
  console.log('URL', url, proveFail ? 'prove-fail' : 'normal');
  const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: true,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
  });
  const logs = [];
  try {
    const page = await browser.newPage({ viewport: { width: 412, height: 915 } });
    page.on('pageerror', (e) => logs.push('pageerror: ' + e.message.slice(0, 200)));
    page.on('console', (m) => { if (m.type() === 'error') logs.push('console: ' + m.text().slice(0, 200)); });
    await page.goto(url, { waitUntil: 'load', timeout: 120000 });
    await page.waitForFunction(() => window.__READY === true && window.SMR && SMR.Gameplay && document.getElementById('smr-boot-overlay')?.hidden, null, { timeout: 180000 });

    const result = await page.evaluate((prove) => {
      function arm() {
        SMR_TEST.startGame(2);
        SMR_TEST.teleportToBoss();
        const boss = SMR.State.boss;
        const arena = SMR.State.level && SMR.State.level.bossArena;
        if (arena) { arena.active = true; arena.defeated = false; }
        boss.active = true;
        boss.defeated = false;
        boss.hp = boss.maxHp;
        boss.phase = 1;
        boss.phaseGuard = 0;
        boss.hurtCooldown = 0;
        SMR.Engine.setMode('playing');
        return boss;
      }
      function hit(cause, amount) {
        const boss = SMR.State.boss;
        boss.phaseGuard = 0;
        boss.hurtCooldown = 0;
        const before = boss.hp;
        const ok = SMR.Gameplay.damageBoss(amount, cause, [boss.x, boss.y + 1, 0]);
        if (prove && cause === 'fireball' && ok && !boss.defeated) {
          // Simule l'ancien dégât : 1 PV par boule au lieu de 0,5.
          boss.hp = Math.max(0, boss.hp - 0.5);
          if (boss.hp <= 0) SMR.Gameplay.triggerBossDefeat('combat');
        }
        return { ok, before, after: SMR.State.boss.hp, phase: SMR.State.boss.phase, defeated: !!SMR.State.boss.defeated };
      }

      const boss0 = arm();
      const maxHp = boss0.maxHp;
      const fire = [];
      let guard = 0;
      while (!SMR.State.boss.defeated && SMR.State.boss.hp > 0 && guard < 80) {
        fire.push(hit('fireball', 1));
        guard++;
      }
      const fireHits = fire.length;
      const firstDrop = fire[0] ? +(fire[0].before - fire[0].after).toFixed(3) : null;
      const phases = fire.map((h, i) => ({ hit: i + 1, hp: h.after, phase: h.phase, defeated: h.defeated }));

      const stompBoss = arm();
      const stompBefore = stompBoss.hp;
      hit('stomp', 2);
      const stompDrop = +(stompBefore - SMR.State.boss.hp).toFixed(3);

      const shellBoss = arm();
      const shellBefore = shellBoss.hp;
      hit('shell', 3);
      const shellDrop = +(shellBefore - SMR.State.boss.hp).toFixed(3);

      const steamBoss = arm();
      const steamBefore = steamBoss.hp;
      hit('steam', 1);
      const steamDrop = +(steamBefore - SMR.State.boss.hp).toFixed(3);

      const barBoss = arm();
      hit('fireball', 1);
      const hpPct = +(((SMR.State.boss.hp || 0) / Math.max(1, SMR.State.boss.maxHp || 12)) * 100).toFixed(2);

      return { maxHp, fireHits, firstDrop, phases, stompDrop, shellDrop, steamDrop, hpAfterOne: barBoss.hp, hpPct, defeated: fire[fire.length - 1] && fire[fire.length - 1].defeated };
    }, proveFail);

    console.log(JSON.stringify({ maxHp: result.maxHp, fireHits: result.fireHits, firstDrop: result.firstDrop, stompDrop: result.stompDrop, shellDrop: result.shellDrop, steamDrop: result.steamDrop, hpPct: result.hpPct }));
    check('PV max du boss = 12', result.maxHp === 12, result.maxHp);
    check('une boule de feu retire 0,5 PV', result.firstDrop === 0.5, result.firstDrop);
    check('il faut 24 boules de feu (2 × 12)', result.fireHits === 24, result.fireHits);
    check('le boss est vaincu à la 24e boule', result.defeated === true, result.defeated);
    const phase2 = result.phases.find((p) => p.phase >= 2);
    const phase3 = result.phases.find((p) => p.phase >= 3);
    check('phase 2 quand les PV passent à 8 ou moins', phase2 && phase2.hp <= 8 && phase2.hit === 8, phase2);
    check('phase 3 quand les PV passent à 4 ou moins', phase3 && phase3.hp <= 4 && phase3.hit === 16, phase3);
    check('barre de vie après 1 boule ≈ 95,8 %', Math.abs(result.hpPct - 95.83) < 0.2, result.hpPct);
    check('saut sur la tête retire toujours 2 PV', result.stompDrop === 2, result.stompDrop);
    check('carapace retire toujours 3 PV', result.shellDrop === 3, result.shellDrop);
    check('vapeur retire toujours 1 PV', result.steamDrop === 1, result.steamDrop);
    check('0 erreur de page', logs.length === 0, logs);
  } finally {
    await browser.close();
    if (server) server.close();
  }
  if (failures.length) {
    console.log('RESULT FAIL', failures.length, failures.join(' | '));
    process.exit(1);
  }
  console.log('RESULT PASS');
}
main().catch((err) => {
  console.error('RESULT ERROR', err && err.stack || err);
  process.exit(1);
});
