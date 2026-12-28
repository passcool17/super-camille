#!/usr/bin/env node
// Vérifie que les narines de Camille sont posées sur le dessous du nez (pas de narines qui flottent).
// Usage : node tests/verify-camille-nostrils.mjs [--url URL] [--prove-fail]
//   --url        vérifie aussi le index.html servi à cette URL (ex. GitHub Pages)
//   --prove-fail teste les anciennes coordonnées et réussit seulement si le contrôle les refuse
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const proveFail = args.includes('--prove-fail');
const urlFlag = args.indexOf('--url');
const givenUrl = urlFlag >= 0 ? args[urlFlag + 1] : null;

const OLD = [
  { name: 'aile extérieure (ancienne)', x: 0.018, y: -0.056, z: 0.268, rx: 0.007, ry: 0.0035, rz: 0.006 },
  { name: 'ombre intérieure (ancienne)', x: 0.016, y: -0.061, z: 0.273, rx: 0.005, ry: 0.0025, rz: 0.004 }
];

const NUM = '[-+]?(?:\\d+\\.?\\d*|\\.\\d+)(?:e[-+]?\\d+)?';
function nums(s) {
  return (s.match(new RegExp(NUM, 'gi')) || []).map(Number);
}
// Un argument comme ".018*i" : on garde la valeur absolue (le signe vient de i = ±1).
function argValue(a) {
  const v = nums(a);
  if (!v.length) return NaN;
  return Math.abs(v[0]);
}

function parseBallCalls(src) {
  const calls = [];
  const re = /\bball\(([^;]*?)\)\s*;/g;
  let m;
  while ((m = re.exec(src))) {
    const parts = m[1].split(',').map((s) => s.trim());
    if (parts.length < 7) continue;
    const color = parts[6];
    calls.push({
      raw: m[0].replace(/\s+/g, ' '),
      x: argValue(parts[0]), y: Number(parts[1]), z: Number(parts[2]),
      rx: Number(parts[3]), ry: Number(parts[4]), rz: Number(parts[5]),
      color,
      mirrored: /\*\s*i\b/.test(parts[0])
    });
  }
  return calls;
}

function findGeometry(src) {
  const start = src.indexOf("shape('face'");
  if (start < 0) throw new Error("shape('face') introuvable");
  const end = src.indexOf('// Lips', start);
  const block = src.slice(start, end > start ? end : start + 6000);
  const calls = parseBallCalls(block);
  const nose = calls.find((c) => c.color.toLowerCase() === '0xf3a272');
  const outer = calls.find((c) => c.color.toLowerCase() === '0xbd5e3e');
  const inner = calls.find((c) => c.color.toLowerCase() === '0xb3532e');
  if (!nose || !outer || !inner) throw new Error('nez ou narines introuvables : ' + JSON.stringify({ nose: !!nose, outer: !!outer, inner: !!inner }));
  outer.name = 'aile extérieure';
  inner.name = 'ombre intérieure';
  return { nose, nostrils: [outer, inner] };
}

function E(nose, p) {
  return ((p[0] - nose.x) / nose.rx) ** 2 + ((p[1] - nose.y) / nose.ry) ** 2 + ((p[2] - nose.z) / nose.rz) ** 2;
}

// Plus grande valeur E atteinte par la surface de la narine (point le plus « sorti » du nez).
function outerE(nose, n) {
  let best = -Infinity;
  const N = 72;
  for (let i = 0; i <= N; i++) {
    for (let j = 0; j <= N; j++) {
      const u = (i / N) * Math.PI * 2, v = (j / N - 0.5) * Math.PI;
      const p = [n.x + n.rx * Math.cos(u) * Math.cos(v), n.y + n.ry * Math.sin(v), n.z + n.rz * Math.sin(u) * Math.cos(v)];
      best = Math.max(best, E(nose, p));
    }
  }
  return best;
}

function validate(nose, nostrils) {
  const results = [];
  for (const n of nostrils) {
    const e = E(nose, [n.x, n.y, n.z]);
    const eo = outerE(nose, n);
    const problems = [];
    if (!(e <= 1.0)) problems.push('centre hors du nez (E > 1)');
    if (!(e >= 0.5)) problems.push('centre trop enfoncé (E < 0.5)');
    if (!(n.y < nose.y)) problems.push('pas sous le centre du nez');
    if (!(n.z > nose.z)) problems.push('pas devant le centre du nez');
    if (!(eo <= 1.35)) problems.push('la surface de la narine dépasse trop (E_outer > 1.35)');
    if (!(eo >= 1.0)) problems.push('narine entièrement cachée dans le nez (E_outer < 1)');
    results.push({ name: n.name, pos: [n.x, n.y, n.z], radii: [n.rx, n.ry, n.rz], E: e, Eouter: eo, ok: problems.length === 0, problems });
  }
  return results;
}

function printResults(label, nose, results) {
  console.log(label, 'nez centre', [nose.x, nose.y, nose.z].join(','), 'rayons', [nose.rx, nose.ry, nose.rz].join(','));
  for (const r of results) {
    console.log((r.ok ? 'PASS' : 'FAIL'), label, r.name, 'pos', r.pos.join(','), 'E=' + r.E.toFixed(3), 'E_outer=' + r.Eouter.toFixed(3), r.problems.join(' ; '));
  }
}

async function main() {
  const local = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const { nose } = findGeometry(local);

  if (proveFail) {
    const results = validate(nose, OLD);
    printResults('anciennes', nose, results);
    const allFail = results.every((r) => !r.ok && r.E > 1.0);
    console.log(allFail ? 'PROVE-FAIL OK : les anciennes narines sont refusées (elles flottent hors du nez).' : 'PROVE-FAIL ÉCHEC : les anciennes coordonnées ne sont pas toutes refusées.');
    process.exit(allFail ? 0 : 1);
  }

  let failed = false;
  const geo = findGeometry(local);
  const res = validate(geo.nose, geo.nostrils);
  printResults('local', geo.nose, res);
  if (res.some((r) => !r.ok)) failed = true;

  if (givenUrl) {
    const resp = await fetch(givenUrl, { cache: 'no-store' });
    console.log('URL', givenUrl, 'HTTP', resp.status);
    if (!resp.ok) failed = true;
    const live = await resp.text();
    const same = live === local;
    console.log(same ? 'PASS live identique au index.html local' : 'INFO live différent du index.html local (octets)');
    const g = findGeometry(live);
    const r2 = validate(g.nose, g.nostrils);
    printResults('live', g.nose, r2);
    if (r2.some((r) => !r.ok)) failed = true;
  }
  console.log(failed ? 'RÉSULTAT : ÉCHEC' : 'RÉSULTAT : OK');
  process.exit(failed ? 1 : 0);
}

main().catch((e) => { console.error('ERREUR', e.message); process.exit(1); });
