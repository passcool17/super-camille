#!/usr/bin/env node
// Vérifie la sauvegarde localStorage et les 3 médailles par zone de Super Camille.
// Usage : node tests/verify-progress.mjs [--url URL] [--prove-fail]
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
  const mime = { '.html': 'text/html', '.webmanifest':'application/manifest+json', '.js': 'text/javascript', '.json': 'application/json', '.mp3': 'audio/mpeg', '.jpg': 'image/jpeg', '.png': 'image/png', '.css': 'text/css', '.wasm': 'application/wasm' };
  const server = http.createServer((req, res) => {
    const u = decodeURIComponent((req.url || '/').split('?')[0]);
    let file = path.join(ROOT, u === '/' ? 'index.html' : u);
    if (!file.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
    fs.readFile(file, (err, buf) => {
      if (err) { res.writeHead(404); res.end('missing'); return; }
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

async function overflow(page) {
  return page.evaluate(() => ({
    sw: document.documentElement.scrollWidth,
    cw: document.documentElement.clientWidth,
    iw: innerWidth,
    ok: document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1
  }));
}

const EXPECT = [
  { cores: 1, coins: 40, time: 150 },
  { cores: 1, coins: 40, time: 160 },
  { cores: 1, coins: 35, time: 240 },
  { cores: 1, coins: 35, time: 80 }
];

async function main() {
  let server = null;
  let url = givenUrl;
  if (!url) {
    server = await startServer();
    url = 'http://127.0.0.1:' + server.address().port + '/index.html';
  }
  console.log('URL', url, proveFail ? 'prove-fail' : 'normal');
  const browser = await launch();
  const logs = [];
  try {
    const ctx = await browser.newContext({ viewport: { width: 412, height: 915 } });
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    attachLogs(page, logs);
    await ready(page, url);

    const api = await page.evaluate(() => ({
      key: window.CamilleProgress && CamilleProgress.KEY,
      methods: window.CamilleProgress ? ['load', 'save', 'getZoneTargets', 'evaluateMedals', 'recordZoneClear', 'reset'].filter((k) => typeof CamilleProgress[k] === 'function') : []
    }));
    check('API CamilleProgress', api.key === 'super_camille_progress_v1' && api.methods.length === 6, api);

    const targets = await page.evaluate(() => [0, 1, 2, 3].map((i) => CamilleProgress.getZoneTargets(i)));
    for (let i = 0; i < 4; i++) {
      check('cibles zone ' + (i + 1), targets[i].cores === EXPECT[i].cores && targets[i].coins === EXPECT[i].coins && targets[i].time === EXPECT[i].time, targets[i]);
    }

    if (proveFail) {
      await page.evaluate(() => {
        const orig = CamilleProgress.evaluateMedals.bind(CamilleProgress);
        CamilleProgress.evaluateMedals = function (z, stats) {
          const r = orig(z, stats);
          r.chrono = true; // seuil chrono cassé : toujours vrai
          r.collector = true;
          return r;
        };
        const save = CamilleProgress.save.bind(CamilleProgress);
        CamilleProgress.save = function (data) {
          const clean = save(data);
          try { localStorage.setItem(CamilleProgress.KEY, '{broken'); } catch (e) {}
          return clean;
        };
      });
    }

    const medals = await page.evaluate(() => {
      const out = [];
      for (let z = 0; z < 4; z++) {
        const t = CamilleProgress.getZoneTargets(z);
        out.push({
          z,
          clearOnly: CamilleProgress.evaluateMedals(z, { cleared: true, cores: 0, coins: 0, time: t.time + 5 }),
          notCleared: CamilleProgress.evaluateMedals(z, { cleared: false, cores: 1, coins: 99, time: 1 }),
          collectorPass: CamilleProgress.evaluateMedals(z, { cleared: true, cores: t.cores, coins: t.coins, time: t.time + 9 }),
          collectorCoinsLow: CamilleProgress.evaluateMedals(z, { cleared: true, cores: t.cores, coins: t.coins - 1, time: 1 }),
          collectorCoreLow: CamilleProgress.evaluateMedals(z, { cleared: true, cores: t.cores - 1, coins: t.coins + 5, time: 1 }),
          chronoPass: CamilleProgress.evaluateMedals(z, { cleared: true, cores: 0, coins: 0, time: t.time - 0.01 }),
          chronoEqual: CamilleProgress.evaluateMedals(z, { cleared: true, cores: 0, coins: 0, time: t.time }),
          chronoSlow: CamilleProgress.evaluateMedals(z, { cleared: true, cores: 0, coins: 0, time: t.time + 1 })
        });
      }
      return out;
    });
    for (const m of medals) {
      const z = m.z + 1;
      check('zone ' + z + ' clear seul', m.clearOnly.clear === true && m.clearOnly.collector === false && m.clearOnly.chrono === false, m.clearOnly);
      check('zone ' + z + ' non terminée', m.notCleared.clear === false && m.notCleared.collector === false && m.notCleared.chrono === false, m.notCleared);
      check('zone ' + z + ' collectionneur limite OK', m.collectorPass.collector === true, m.collectorPass);
      check('zone ' + z + ' collectionneur pièces -1', m.collectorCoinsLow.collector === false, m.collectorCoinsLow);
      check('zone ' + z + ' collectionneur sans noyau', m.collectorCoreLow.collector === false, m.collectorCoreLow);
      check('zone ' + z + ' chrono sous la cible', m.chronoPass.chrono === true, m.chronoPass);
      check('zone ' + z + ' chrono égal à la cible', m.chronoEqual.chrono === false, m.chronoEqual);
      check('zone ' + z + ' chrono trop lent', m.chronoSlow.chrono === false, m.chronoSlow);
    }

    // Save, monotonic bests, OR medals, reload
    await page.evaluate(() => CamilleProgress.reset());
    const saved = await page.evaluate(() => {
      CamilleProgress.recordZoneClear(0, { score: 4200, time: 80, coins: 42, cores: 1 });
      CamilleProgress.recordZoneClear(0, { score: 900, time: 140, coins: 5, cores: 0 });
      return { data: CamilleProgress.load(), raw: localStorage.getItem(CamilleProgress.KEY) };
    });
    const z0 = saved.data.zones[0];
    check('bestScore monotone', z0.bestScore === 4200, z0);
    check('bestTime monotone', z0.bestTime === 80, z0);
    check('bestCoins monotone', z0.bestCoins === 42, z0);
    check('médailles conservées (OU)', z0.medals.clear && z0.medals.collector && z0.medals.chrono, z0.medals);
    check('zone mer (3) débloquée après zone 0', saved.data.zones[3].unlocked === true && saved.data.zones[1].unlocked === false && saved.data.zones[2].unlocked === false, saved.data.zones.map((z) => z.unlocked));
    check('JSON sauvegardé lisible', (() => { try { JSON.parse(saved.raw); return true; } catch (e) { return false; } })(), saved.raw);

    await page.reload({ waitUntil: 'load' });
    await page.waitForFunction(() => window.__READY === true && window.CamilleProgress && document.getElementById('smr-boot-overlay')?.hidden, null, { timeout: 180000 });
    const reloaded = await page.evaluate(() => CamilleProgress.load());
    check('persistance après rechargement', reloaded.zones[0].bestScore === 4200 && reloaded.zones[0].bestTime === 80 && reloaded.zones[0].medals.collector && reloaded.zones[3].unlocked && !reloaded.zones[1].unlocked && !reloaded.zones[2].unlocked, reloaded);

    const legacy = await page.evaluate(() => {
      const z = (o) => Object.assign({ unlocked: true, cleared: false, bestScore: 0, bestTime: null, bestCoins: 0, bestCores: 0, medals: { clear: false, collector: false, chrono: false } }, o);
      localStorage.setItem(CamilleProgress.KEY, JSON.stringify({ version: 1, zones: [
        z({ cleared: true, bestScore: 100, bestTime: 90, medals: { clear: true, collector: false, chrono: true } }),
        z({ cleared: true, bestScore: 200, bestTime: 100, medals: { clear: true, collector: true, chrono: false } }),
        z({ cleared: true, bestScore: 300, bestTime: 200, medals: { clear: true, collector: false, chrono: false } })
      ] }));
      const a = CamilleProgress.load();
      localStorage.setItem(CamilleProgress.KEY, JSON.stringify({ version: 1, zones: [
        z({ cleared: true, medals: { clear: true, collector: false, chrono: false } }), z({}), z({ unlocked: false })
      ] }));
      const b = CamilleProgress.load();
      return { a, b };
    });
    check('migration v1 : médailles gardées aux bonnes zones', legacy.a.version === 2 && legacy.a.zones.length === 4 && legacy.a.zones[1].bestScore === 200 && legacy.a.zones[1].medals.collector && legacy.a.zones[2].bestScore === 300 && legacy.a.zones[2].medals.clear && legacy.a.zones[3].unlocked && !legacy.a.zones[3].cleared, legacy.a);
    check('migration v1 : viaduc déjà ouvert reste ouvert', legacy.b.zones[1].unlocked && legacy.b.zones[3].unlocked && !legacy.b.zones[2].unlocked, legacy.b);

    const corrupt = await page.evaluate(() => {
      localStorage.setItem(CamilleProgress.KEY, '{pas du json');
      const a = CamilleProgress.load();
      localStorage.setItem(CamilleProgress.KEY, JSON.stringify({ zones: 'nope' }));
      const b = CamilleProgress.load();
      localStorage.setItem(CamilleProgress.KEY, JSON.stringify({ version: 1, zones: [{ bestScore: 'x', medals: null }, null, 4] }));
      const c = CamilleProgress.load();
      return { a, b, c };
    });
    const sane = (d) => d && Array.isArray(d.zones) && d.zones.length === 4 && d.zones[0].unlocked === true && d.zones[1].unlocked === false && d.zones[0].bestScore === 0;
    check('JSON corrompu : repli sûr', sane(corrupt.a), corrupt.a);
    check('forme invalide : repli sûr', sane(corrupt.b), corrupt.b);
    check('champs invalides : repli sûr', corrupt.c.zones[0].unlocked === true && corrupt.c.zones[0].bestScore === 0, corrupt.c);

    // Title UI with earned medals
    await page.evaluate(() => {
      CamilleProgress.reset();
      CamilleProgress.recordZoneClear(0, { score: 4200, time: 72, coins: 42, cores: 1 });
      CamilleProgress.recordZoneClear(1, { score: 3100, time: 95, coins: 12, cores: 0 });
      CamilleProgress.refreshTitle();
    });
    await page.waitForTimeout(300);

    async function titleState() {
      return page.evaluate(() => {
        const total = document.getElementById('cc-medal-total');
        const btns = [...document.querySelectorAll('[data-start-zone]')].map((b) => {
          const r = b.getBoundingClientRect();
          return {
            text: b.innerText.replace(/\s+/g, ' ').trim(),
            locked: b.classList.contains('is-locked'),
            medals: b.querySelectorAll('.cc-medal').length,
            earned: b.querySelectorAll('.cc-medal.is-earned').length,
            svg: b.querySelectorAll('.cc-medal svg').length,
            bottom: Math.round(r.bottom),
            right: Math.round(r.right),
            top: Math.round(r.top)
          };
        });
        return { total: total && total.textContent, btns, ih: innerHeight, iw: innerWidth };
      });
    }

    const sizes = [
      { w: 412, h: 915, name: 'medals-title-412x915.png' },
      { w: 915, h: 412, name: 'medals-title-915x412.png' },
      { w: 1280, h: 720, name: 'medals-title-1280x720.png' }
    ];
    for (const s of sizes) {
      await page.setViewportSize({ width: s.w, height: s.h });
      await page.waitForTimeout(500);
      await page.evaluate(() => CamilleProgress.refreshTitle());
      const st = await titleState();
      const ov = await overflow(page);
      check('titre ' + s.w + 'x' + s.h + ' total médailles', st.total === '5 / 12 médailles', st.total);
      check('titre ' + s.w + 'x' + s.h + ' 3 icônes SVG par zone', st.btns.length === 4 && st.btns.every((b) => b.medals === 3 && b.svg === 3), st.btns);
      check('titre ' + s.w + 'x' + s.h + ' records visibles', /1:12/.test(st.btns[0].text) && /4\s?200/.test(st.btns[0].text), st.btns[0]);
      check('titre ' + s.w + 'x' + s.h + ' dans l’écran', st.btns.every((b) => b.bottom <= s.h + 1 && b.right <= s.w + 1 && b.top >= 0), st.btns);
      check('titre ' + s.w + 'x' + s.h + ' sans débordement horizontal', ov.ok, ov);
      await shot(cdp, s.name);
    }

    // Locked zone click does not start; unlocked zone click starts.
    await page.setViewportSize({ width: 412, height: 915 });
    await page.evaluate(() => {
      CamilleProgress.reset();
      CamilleProgress.refreshTitle();
    });
    const lockedClick = await page.evaluate(() => {
      const btn = document.querySelector('[data-start-zone="2"]');
      btn.click();
      return { mode: SMR.State.mode, locked: btn.classList.contains('is-locked') };
    });
    check('zone verrouillée non lancée', lockedClick.locked && lockedClick.mode === 'title', lockedClick);
    await page.evaluate(() => document.querySelector('[data-start-zone="0"]').click());
    await page.waitForFunction(() => SMR.State.mode === 'playing' && SMR.State.levelIndex === 0, null, { timeout: 30000 });
    check('zone 1 lançable depuis le titre', true);

    // Lab warp chips still start a locked zone
    await page.evaluate(() => {
      SMR.Engine.setMode('title');
      SMR.Engine.loadLevel(0, { keepMode: true });
    });
    await page.waitForTimeout(400);
    const warp = await page.evaluate(() => {
      const chips = [...document.querySelectorAll('[data-warp]')].map((b) => b.dataset.warp);
      const btn = document.querySelector('[data-warp="2"]');
      if (btn) btn.click();
      return { chips, mode: SMR.State.mode, level: SMR.State.levelIndex };
    });
    check('pastilles warp du labo présentes', warp.chips.join(',') === '0,3,1,2', warp);
    check('warp labo zone 3 fonctionne même verrouillée', warp.level === 2 && (warp.mode === 'playing' || warp.mode === 'boss_intro'), warp);

    // Real clear of zone 0
    await page.setViewportSize({ width: 412, height: 915 });
    await page.evaluate(() => { CamilleProgress.reset(); SMR_TEST.startGame(0); });
    await page.waitForFunction(() => SMR.State.mode === 'playing');
    await page.evaluate(() => {
      const c = (SMR.State.level.collectibles || []).find((c) => c.type === 'coin' && !c.disabled);
      SMR_TEST.teleport(c.x, c.y, c.z || 0);
    });
    await page.evaluate(() => { SMR.Engine.stepFixed(30); });
    const runCoins = await page.evaluate(() => CamilleProgress.getRun());
    check('pièces de la zone comptées', runCoins.coins >= 1, runCoins);

    await page.evaluate(() => {
      const g = SMR.State.level.goal.pos;
      SMR_TEST.teleport(g[0], g[1] + 0.2, 0);
      SMR.Engine.stepFixed(8);
    });
    await page.waitForFunction(() => SMR.State.mode === 'level_clear', null, { timeout: 30000 });
    await page.evaluate(() => { SMR.Engine.stepFixed(90); });
    await page.waitForFunction(() => {
      const back = document.getElementById('smr-modal-backdrop');
      return SMR.State.mode === 'level_clear' && back && !back.classList.contains('cc-wait') && Number(getComputedStyle(back).opacity) > 0.5;
    }, null, { timeout: 180000 });
    const held = await page.evaluate(() => ({ mode: SMR.State.mode, ct: SMR.State.curtainTime, fade: SMR.State.curtainFade }));
    check('fin de zone reste affichée (pas d’avance auto)', held.mode === 'level_clear' && held.fade === 0, held);

    async function summaryState() {
      return page.evaluate(() => {
        const card = document.querySelector('.smr-modal-card');
        const back = document.getElementById('smr-modal-backdrop');
        const sum = card && card.querySelector('.cc-medal-summary');
        const r = card.getBoundingClientRect();
        return {
          mode: SMR.State.mode,
          visible: back && getComputedStyle(back).visibility !== 'hidden' && Number(getComputedStyle(back).opacity) > 0.5,
          text: card ? card.innerText.replace(/\s+/g, ' ').trim() : '',
          medals: sum ? sum.querySelectorAll('.cc-medal').length : 0,
          svg: sum ? sum.querySelectorAll('svg').length : 0,
          card: { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right) }
        };
      });
    }
    const clear412 = await summaryState();
    const ovClear = await overflow(page);
    check('résumé médailles fin de zone visible', clear412.visible && clear412.medals === 3 && clear412.svg === 3, clear412);
    check('résumé fin de zone en français', /Terminer la zone/.test(clear412.text) && /Collectionneur/.test(clear412.text) && /Chrono/.test(clear412.text) && /Pièces/i.test(clear412.text), clear412.text);
    check('fin de zone 412x915 dans l’écran', clear412.card.bottom <= 916 && clear412.card.left >= -1 && clear412.card.right <= 413, clear412.card);
    check('fin de zone sans débordement horizontal', ovClear.ok, ovClear);
    await shot(cdp, 'medals-clear-412x915.png');

    for (const s of [{ w: 915, h: 412 }, { w: 1280, h: 720 }]) {
      await page.setViewportSize({ width: s.w, height: s.h });
      await page.waitForTimeout(400);
      const st = await summaryState();
      const ov = await overflow(page);
      check('fin de zone ' + s.w + 'x' + s.h + ' visible', st.visible && st.medals === 3, st);
      check('fin de zone ' + s.w + 'x' + s.h + ' dans l’écran', st.card.bottom <= s.h + 2 && st.card.right <= s.w + 2 && st.card.left >= -2, st.card);
      check('fin de zone ' + s.w + 'x' + s.h + ' sans débordement', ov.ok, ov);
    }

    // Next button advances
    await page.setViewportSize({ width: 412, height: 915 });
    await page.evaluate(() => document.querySelector('.smr-modal-card [data-act="next"]').click());
    await page.waitForFunction(() => SMR.State.mode === 'playing' && SMR.State.levelIndex === 3, null, { timeout: 30000 });
    check('bouton Suivant passe à la zone 2 (mer)', true);

    // Victory summary
    await page.evaluate(() => {
      SMR_TEST.startGame(2);
      const L = SMR.State.level;
      if (L.bossArena) L.bossArena.defeated = true;
      if (SMR.State.boss) SMR.State.boss.defeated = true;
      const core = (L.collectibles || []).find((c) => c.type === 'core');
      if (core) SMR_TEST.teleport(core.x, core.y, 0);
      SMR.Engine.stepFixed(20);
    });
    await page.waitForFunction(() => SMR.State.mode === 'victory', null, { timeout: 30000 });
    await page.evaluate(() => {
      for (let i = 0; i < 40; i++) SMR.Engine.stepFixed(30);
      if (SMR.State.boss) SMR.State.boss.finalClock = 99;
      SMR.State.curtainTime = Math.max(SMR.State.curtainTime || 0, 2);
    });
    await page.waitForFunction(() => {
      const back = document.getElementById('smr-modal-backdrop');
      return SMR.State.mode === 'victory' && back && !back.classList.contains('cc-wait') && Number(getComputedStyle(back).opacity) > 0.5;
    }, null, { timeout: 180000 });
    const vic = await summaryState();
    const ovVic = await overflow(page);
    check('résumé médailles victoire visible', vic.mode === 'victory' && vic.visible && vic.medals === 3, vic);
    check('victoire mentionne les médailles', /Terminer la zone/.test(vic.text) && /Chrono/.test(vic.text), vic.text);
    check('victoire 412x915 dans l’écran', vic.card.bottom <= 916 && vic.card.right <= 413, vic.card);
    check('victoire sans débordement horizontal', ovVic.ok, ovVic);
    const z2 = await page.evaluate(() => CamilleProgress.load().zones[2]);
    check('victoire enregistrée pour la zone 3', z2.cleared === true && z2.medals.clear === true, z2);
    await shot(cdp, 'medals-victory-412x915.png');

    for (const s of [{ w: 915, h: 412 }, { w: 1280, h: 720 }]) {
      await page.setViewportSize({ width: s.w, height: s.h });
      await page.waitForTimeout(400);
      const st = await summaryState();
      const ov = await overflow(page);
      check('victoire ' + s.w + 'x' + s.h + ' visible', st.visible && st.medals === 3, { visible: st.visible, medals: st.medals, mode: st.mode, card: st.card });
      check('victoire ' + s.w + 'x' + s.h + ' sans débordement', ov.ok, ov);
    }

    const realErrors = logs.filter((l) => !/favicon/.test(l));
    check('0 erreur console/page/404', realErrors.length === 0, realErrors);
    await ctx.close();
  } finally {
    await browser.close();
    if (server) server.close();
  }

  if (failures.length) {
    console.log('RESULT FAIL', failures.length, failures.join(' | '));
    process.exit(1);
  }
  console.log('RESULT PASS');
  process.exit(0);
}

main().catch((err) => {
  console.error('RESULT ERROR', err && err.stack || err);
  process.exit(1);
});
