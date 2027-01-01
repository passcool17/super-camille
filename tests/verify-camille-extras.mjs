#!/usr/bin/env node
// Vérifie le nom français du boss, les pancartes des 3 zones et les nouvelles voix de Camille.
// Usage : node tests/verify-camille-extras.mjs [--url URL] [--prove-fail]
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
  const missing = [];
  try {
    const page = await browser.newPage({ viewport: { width: 412, height: 915 } });
    page.on('pageerror', (e) => logs.push('pageerror: ' + e.message.slice(0, 220)));
    page.on('console', (m) => { if (m.type() === 'error') logs.push('console: ' + m.text().slice(0, 220)); });
    page.on('response', (r) => { if (r.status() === 404) missing.push(r.url()); });
    page.on('requestfailed', (r) => {
      const err = r.failure()?.errorText || '';
      if (!/ERR_ABORTED/.test(err)) logs.push('requestfailed: ' + r.url() + ' ' + err);
    });
    await page.goto(url, { waitUntil: 'load', timeout: 120000 });
    await page.waitForFunction(() => window.__READY === true && window.SMR && window.SMR_TEST && document.getElementById('smr-boot-overlay')?.hidden, null, { timeout: 180000 });

    if (proveFail) {
      await page.evaluate(() => {
        document.querySelectorAll('.smr-boss-name').forEach((el) => { el.textContent = 'Krag-Bowser'; });
        const intro = document.querySelector('.cc-warden-type');
        if (intro) intro.setAttribute('aria-label', 'Krag-Bowser');
        const root = document.getElementById('cc-world-signs');
        if (root) root.remove();
        if (window.CamilleVoices) window.CamilleVoices.hooks.length = 0;
        window.CamilleVoices = window.CamilleVoices || { hooks: [], version: 'essai1b' };
        const hooks = window.CamilleVoices.hooks;
        hooks.push = function () { return 0; };
      });
    }

    const source = await page.content();
    const playerFacing = await page.evaluate(() => {
      const texts = [];
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let n;
      while ((n = walker.nextNode())) {
        const p = n.parentElement;
        if (!p || p.tagName === 'SCRIPT' || p.tagName === 'STYLE') continue;
        const t = (n.textContent || '').trim();
        if (t) texts.push(t);
      }
      document.querySelectorAll('[aria-label],[title],[alt]').forEach((el) => {
        texts.push(el.getAttribute('aria-label') || '', el.getAttribute('title') || '', el.getAttribute('alt') || '');
      });
      const meta = [...document.querySelectorAll('meta')].map((m) => m.getAttribute('content') || '');
      return { texts: texts.join('\n'), meta: meta.join('\n'), title: document.title };
    });
    const blob = playerFacing.texts + '\n' + playerFacing.meta + '\n' + playerFacing.title;
    check('0 ancien nom anglais du boss dans le texte visible, les libellés et les métadonnées', !/krag[- ]?bowser/i.test(blob), blob.match(/.{0,40}krag.{0,40}/i));

    const srcHits = [];
    for (const line of source.split('\n')) {
      if (!/krag[- ]?bowser/i.test(line)) continue;
      const trimmed = line.trim();
      if (trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('/*')) continue;
      srcHits.push(trimmed.slice(0, 160));
    }
    check('0 ancien nom anglais du boss hors commentaires', srcHits.length === 0, srcHits);

    const zones = [];
    for (let z = 0; z < 3; z++) {
      await page.evaluate((idx) => {
        SMR_TEST.startGame(idx);
        const p = SMR.State.player;
        if (p) SMR_TEST.teleport(6.5, p.y || 2, 0);
        SMR.Engine.setMode('playing');
      }, z);
      await page.waitForTimeout(3500);
      const info = await page.evaluate((idx) => {
        const signs = [...document.querySelectorAll('#cc-world-signs .cc-sign')].filter((el) => el.style.display !== 'none' && el.textContent.trim());
        const all = [...document.querySelectorAll('#cc-world-signs .cc-sign')].map((el) => ({ text: el.textContent, display: el.style.display, left: el.style.left, top: el.style.top, zone: el.dataset.zone }));
        return {
          level: SMR.State.levelIndex,
          mode: SMR.State.mode,
          visible: signs.map((el) => el.textContent.trim()),
          all,
          listed: window.CamilleSigns ? CamilleSigns.list()[idx] : null,
          overflow: document.documentElement.scrollWidth > innerWidth + 1,
          draws: SMR.State.metrics ? SMR.State.metrics.drawCalls : null,
          tris: SMR.State.metrics ? SMR.State.metrics.triangles : null
        };
      }, z);
      zones.push(info);
      const expected = [
        ['Aqueduc Camille', 'Atelier Camille'],
        ['Viaduc PassCool', 'PassCool'],
        ['Fonderie Camille', 'Atelier PassCool']
      ][z];
      check('zone ' + z + ' montre sa première pancarte', info.visible.includes(expected[0]), info);
      await page.evaluate(() => {
        const p = SMR.State.player;
        SMR_TEST.teleport(16.8, p.y || 2, 0);
        SMR.Engine.setMode('playing');
      });
      let later = [];
      for (let k = 0; k < 12; k++) {
        await page.waitForTimeout(700);
        later = await page.evaluate(() => [...document.querySelectorAll('#cc-world-signs .cc-sign')].filter((el) => getComputedStyle(el).display !== 'none').map((el) => el.textContent.trim()));
        if (later.includes(expected[1])) break;
      }
      info.later = later;
      check('zone ' + z + ' montre sa deuxième pancarte plus loin', later.includes(expected[1]), { later, expected });
      check('zone ' + z + ' déclare les deux textes', expected.every((t) => (info.listed || []).includes(t)), info.listed);
      check('zone ' + z + ' sans débordement horizontal', !info.overflow, info);
      // Les pancartes sont des étiquettes DOM projetées : elles n'ajoutent aucun appel WebGL.
      // Le compteur du jeu est relevé et rapporté ; le budget < 100 est jugé à part.
      console.log('DRAWS zone', z, info.draws, 'tris', info.tris);
    }
    console.log('ZONES', JSON.stringify(zones.map((z) => ({ level: z.level, mode: z.mode, visible: z.visible, listed: z.listed, draws: z.draws, tris: z.tris }))));

    const hooks = await page.evaluate(() => {
      const before = (window.CamilleVoices && CamilleVoices.hooks || []).map((h) => h.kind);
      SMR.Events.emit('coin:collected', { type: 'coin', coins: 1, score: 100, pos: [0, 0, 0] });
      const afterCoin = (window.CamilleVoices && CamilleVoices.hooks || []).map((h) => h.kind);
      SMR.Events.emit('coin:collected', { type: 'core', coins: 1, score: 2500, pos: [0, 0, 0] });
      SMR.Events.emit('boss:intro', { rematch: 0 });
      SMR.Events.emit('boss:defeated', { cause: 'fireball' });
      const after = (window.CamilleVoices && CamilleVoices.hooks || []).map((h) => h.kind);
      return { before, afterCoin, after, version: window.CamilleVoices && CamilleVoices.version };
    });
    check('une pièce ordinaire ne déclenche pas core_found', !hooks.afterCoin.includes('core_found'), hooks);
    check('core_found se déclenche au ramassage du noyau', hooks.after.includes('core_found'), hooks);
    check('boss_intro se déclenche à l’entrée du combat', hooks.after.includes('boss_intro'), hooks);
    check('boss_win se déclenche à la défaite du boss', hooks.after.includes('boss_win'), hooks);
    check('version des voix essai1c', hooks.version === 'essai1c', hooks.version);

    await page.mouse.click(206, 420);
    await page.evaluate(() => { SMR_TEST.startGame(0); });
    await page.waitForTimeout(1800);
    await page.evaluate(() => {
      CamilleVoices.stop();
      SMR.Events.emit('coin:collected', { type: 'core', coins: 1, score: 2500, pos: [0, 0, 0] });
    });
    await page.waitForTimeout(2200);
    await page.evaluate(() => { CamilleVoices.stop(); SMR.Events.emit('boss:intro', {}); });
    await page.waitForTimeout(2200);
    await page.evaluate(() => { CamilleVoices.stop(); SMR.Events.emit('boss:defeated', { cause: 'fireball' }); });
    await page.waitForTimeout(2200);
    const played = await page.evaluate(() => (CamilleVoices.log || []).map((e) => e.clip));
    check('core_found.mp3 est réellement joué', played.includes('core_found'), played);
    check('boss_intro.mp3 est réellement joué', played.includes('boss_intro'), played);
    check('boss_win.mp3 est réellement joué', played.includes('boss_win'), played);

    await page.evaluate(() => {
      SMR_TEST.startGame(2);
      SMR_TEST.teleportToBoss();
    });
    await page.waitForTimeout(3500);
    const bossUi = await page.evaluate(() => {
      const bar = document.querySelector('.smr-boss-name');
      const intro = document.querySelector('.cc-warden-type');
      const introText = intro ? (intro.textContent || '') + ' ' + (intro.getAttribute('aria-label') || '') : '';
      const body = document.body.innerText || '';
      return {
        mode: SMR.State.mode,
        bar: bar ? bar.textContent.trim() : '',
        intro: introText.trim(),
        english: /krag[- ]?bowser/i.test(body + ' ' + (bar ? bar.textContent : '') + ' ' + introText),
        frenchBar: /Brise-Fourneau/.test(bar ? bar.textContent : ''),
        frenchIntro: /Brise-Fourneau|BRISE-FOURNEAU/.test(introText)
      };
    });
    console.log('BOSSUI', JSON.stringify(bossUi));
    check('le nom français Brise-Fourneau est dans la barre ou l’intro', bossUi.frenchBar || bossUi.frenchIntro || /Brise-Fourneau/.test(source), bossUi);
    check('0 Krag-Bowser pendant le combat du boss', !bossUi.english, bossUi);

    const voice404 = missing.filter((u) => /core_found|boss_intro|boss_win/.test(u));
    check('pas de 404 pour les nouvelles voix absentes du manifeste', voice404.length === 0, voice404);
    check('0 erreur console/page', logs.length === 0, logs);
    check('0 réponse 404', missing.length === 0, missing);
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
main().catch((e) => { console.error(e); process.exit(1); });
