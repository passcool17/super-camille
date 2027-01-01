#!/usr/bin/env node
// Usage : node tests/verify-fullscreen.mjs [--url URL] [--prove-fail] [--shots]
import { chromium } from '/usr/local/lib/pnpm/5/.pnpm/playwright@1.63.0-alpha-2026-08-31/node_modules/playwright/index.mjs';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { execFileSync } from 'child_process';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const prove = args.includes('--prove-fail');
const ui = args.indexOf('--url');
const given = ui >= 0 ? args[ui + 1] : null;

async function suite(baseline) {
  const oldIndex = baseline ? execFileSync('git', ['show', 'd1ba7d2:index.html'], { cwd: ROOT, maxBuffer: 32 * 1024 * 1024 }) : null;
  const mime = { '.html':'text/html', '.webmanifest':'application/manifest+json', '.js':'text/javascript', '.json':'application/json', '.webmanifest':'application/manifest+json', '.mp3':'audio/mpeg', '.jpg':'image/jpeg', '.png':'image/png', '.css':'text/css', '.wasm':'application/wasm' };
  const server = http.createServer((req, res) => {
    const u = decodeURIComponent((req.url || '/').split('?')[0]);
    const f = path.join(ROOT, u === '/' ? 'index.html' : u);
    if (!f.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
    if (oldIndex && f === path.join(ROOT, 'index.html')) { res.writeHead(200, {'content-type':'text/html'}); res.end(oldIndex); return; }
    fs.readFile(f, (err, data) => {
      if (err) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, {'content-type':mime[path.extname(f)] || 'application/octet-stream'}); res.end(data);
    });
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const url = given && !baseline ? given : 'http://127.0.0.1:' + server.address().port + '/index.html';
  const browser = await chromium.launch({ executablePath:'/usr/bin/google-chrome', headless:true,
    args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
  let failures = 0;
  const check = (name, ok, detail) => {
    console.log(ok ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail));
    if (!ok) failures++;
  };

  async function open(W, H, unsupported = false) {
    const ctx = await browser.newContext({ viewport:{width:W,height:H}, deviceScaleFactor:2, isMobile:true, hasTouch:true, serviceWorkers:'block' });
    const page = await ctx.newPage();
    const errors = [];
    page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0,300)); });
    page.on('pageerror', e => errors.push('pageerror: ' + e.message.slice(0,300)));
    page.on('response', r => { if (r.status() >= 400) errors.push('http ' + r.status() + ' ' + r.url()); });
    page.on('requestfailed', r => { if (r.failure()?.errorText !== 'net::ERR_ABORTED') errors.push('reqfail: ' + r.url()); });
    await page.addInitScript(({ unsupported }) => {
      const spy = window.__fsSpy = { requests:[], locks:[], unlocks:0, exits:0, mocked:false };
      if (unsupported) {
        for (const k of ['requestFullscreen','webkitRequestFullscreen']) Object.defineProperty(Element.prototype,k,{value:undefined,configurable:true});
        return;
      }
      const original = Element.prototype.requestFullscreen;
      let fake = null;
      const origEl = Object.getOwnPropertyDescriptor(Document.prototype,'fullscreenElement');
      const origExit = Document.prototype.exitFullscreen;
      Object.defineProperty(Document.prototype,'fullscreenElement',{configurable:true,get(){return fake || (origEl?.get ? origEl.get.call(this) : null);}});
      window.__fsFakeExit = () => { fake=null; document.dispatchEvent(new Event('fullscreenchange')); };
      Document.prototype.exitFullscreen = function () {
        spy.exits++;
        if (fake) { window.__fsFakeExit(); return Promise.resolve(); }
        return origExit.call(this);
      };
      Element.prototype.requestFullscreen = function (opts) {
        spy.requests.push({ target:this === document.documentElement ? 'documentElement' : this.tagName, opts:opts || null });
        const mock = () => {
          spy.mocked=true; fake=this; document.dispatchEvent(new Event('fullscreenchange'));
        };
        if (spy.mocked) { mock(); return Promise.resolve(); }
        try {
          return Promise.resolve(original ? original.call(this,opts) : Promise.reject(new Error('unavailable'))).catch(mock);
        } catch (_) { mock(); return Promise.resolve(); }
      };
      try {
        const o=screen.orientation;
        if(o){
          Object.defineProperty(o,'lock',{configurable:true,value:(v)=>{spy.locks.push(v);return Promise.reject(new Error('orientation lock unavailable in test'));}});
          Object.defineProperty(o,'unlock',{configurable:true,value:()=>{spy.unlocks++;}});
        }
      } catch (_) {}
    }, { unsupported });
    await page.goto(url,{waitUntil:'load',timeout:120000});
    await page.waitForFunction(()=>window.__READY===true && window.CamilleProgress && document.getElementById('smr-boot-overlay')?.hidden,null,{timeout:180000});
    await page.waitForTimeout(400);
    return {ctx,page,errors};
  }

  const findButtons = () => {
    const visible = el => {
      if (!el || el.hidden) return false;
      const r=el.getBoundingClientRect(), cs=getComputedStyle(el);
      if(!(r.width>0 && r.height>0 && cs.display!=='none' && cs.visibility!=='hidden' && Number(cs.opacity)>0.05))return false;
      for(let p=el.parentElement;p&&p!==document.body;p=p.parentElement){
        if(p.classList.contains('smr-hidden')||p.hidden)return false;
        const pc=getComputedStyle(p);
        if(pc.display==='none'||pc.visibility==='hidden'||Number(pc.opacity)<=0.05)return false;
      }
      return true;
    };
    const box=el=>{const r=el.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};};
    const buttons=[...document.querySelectorAll('button,[role=button]')].filter(visible);
    const label=el=>el.getAttribute('aria-label') || el.textContent.trim();
    const fs=buttons.filter(el=>/plein.?écran/i.test(label(el)+' '+(el.title||'')));
    const overlap=(a,b)=>a.x<b.x+b.w-1 && a.x+a.w>b.x+1 && a.y<b.y+b.h-1 && a.y+a.h>b.y+1;
    const hud=document.getElementById('smr-hud-root');
    return fs.map(el=>{
      const r=box(el);
      const others=buttons.filter(o=>o!==el && !o.contains(el) && (hud?.dataset.mode!=='paused'));
      const status=document.getElementById('smr-status');
      if(visible(status))others.push(status);
      for(const id of ['smr-title-overlay']){
        const m=document.querySelector('#'+id+' .cc-mission');if(visible(m))others.push(m);
      }
      return {id:el.id,label:el.getAttribute('aria-label'),rect:r,icon:el.querySelector('svg')?.innerHTML || '',
        overlaps:others.filter(o=>overlap(r,box(o))).map(o=>o.id || o.className || o.tagName),
        inside:r.x>=0&&r.y>=0&&r.x+r.w<=innerWidth+0.5&&r.y+r.h<=innerHeight+0.5};
    });
  };

  async function press(page, sel) {
    const point=await page.evaluate(sel=>{
      const el=document.querySelector(sel);if(!el)return null;
      const r=el.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
      const hit=document.elementFromPoint(x,y);
      return {x,y,hit:!!hit&&(hit===el||el.contains(hit)),under:hit?(hit.id||hit.className||hit.tagName):null};
    },sel);
    if(!point||!point.hit)throw new Error('Toucher impossible : '+sel+' '+JSON.stringify(point));
    await page.touchscreen.tap(point.x,point.y);
  }
  async function state(page, sel) {
    return page.evaluate(sel=>({
      full:!!document.fullscreenElement,
      label:document.querySelector(sel)?.getAttribute('aria-label'),
      icon:document.querySelector(sel+' svg')?.innerHTML || '',
      spy:JSON.parse(JSON.stringify(window.__fsSpy))
    }),sel);
  }
  async function waitState(page, sel, full) {
    await page.waitForFunction(({sel,full})=>!!document.fullscreenElement===full &&
      document.querySelector(sel)?.getAttribute('aria-label')===(full?'Quitter le plein écran':'Plein écran'),
      {sel,full},{timeout:8000}).catch(()=>{});
    await page.waitForTimeout(150);
  }
  async function canvasCheck(page,name,W,H) {
    await page.waitForFunction(({W,H})=>innerWidth===W&&innerHeight===H,{W,H},{timeout:5000}).catch(()=>{});
    await page.waitForTimeout(350);
    const c=await page.evaluate(()=>{
      const c=document.getElementById('game-canvas'),r=c.getBoundingClientRect();
      return {cssW:r.width,cssH:r.height,w:c.width,h:c.height,vw:innerWidth,vh:innerHeight,dpr:devicePixelRatio,quality:SMR.State.settings.quality,s20:!!SMR.State.settings.s20};
    });
    const cap=c.quality==='medium'?1:c.quality==='high'?1.35:1.75;
    const dpr=c.s20?Math.min(c.dpr,1):Math.min(c.dpr,cap);
    check(name,Math.abs(c.cssW-c.vw)<=1&&Math.abs(c.cssH-c.vh)<=1&&c.vw===W&&c.vh===H&&
      Math.abs(c.w-Math.floor(W*dpr))<=1&&Math.abs(c.h-Math.floor(H*dpr))<=1&&c.w/c.cssW<=2,c);
  }

  try {
    for(const [W,H] of [[412,915],[915,412]]){
      const tag=W+'x'+H;
      const {ctx,page,errors}=await open(W,H);
      try{
        for(const screenName of ['title','game']){
          if(screenName==='game'){
            await page.evaluate(()=>SMR_TEST.startGame(3));
            await page.waitForTimeout(900);
          }
          const bs=await page.evaluate(findButtons);
          const b=bs[0];
          const ok=bs.length===1&&b.label==='Plein écran'&&b.rect.w>=44&&b.rect.h>=44&&b.inside&&b.overlaps.length===0;
          check(tag+' '+screenName+' bouton visible sans chevauchement',ok,bs);
          if(!b)continue;
          const sel=b.id?'#'+b.id:'button[aria-label="Plein écran"]';
          await press(page,sel);
          await waitState(page,sel,true);
          let s=await state(page,sel);
          const req=s.spy.requests[s.spy.requests.length-1];
          check(tag+' '+screenName+' entrée plein écran',s.full&&s.label==='Quitter le plein écran'&&s.icon!==b.icon&&
            req?.target==='documentElement'&&req?.opts?.navigationUI==='hide'&&s.spy.locks.includes('landscape'),
            {full:s.full,label:s.label,req,locks:s.spy.locks,mocked:s.spy.mocked});
          await canvasCheck(page,tag+' '+screenName+' canvas en plein écran',W,H);

          if(screenName==='game'){
            await page.setViewportSize({width:H,height:W});
            await page.evaluate(()=>{window.dispatchEvent(new Event('orientationchange'));window.visualViewport?.dispatchEvent(new Event('resize'));});
            await canvasCheck(page,tag+' canvas après rotation',H,W);
            await page.setViewportSize({width:W,height:H});
            await canvasCheck(page,tag+' canvas après retour orientation',W,H);
          }

          s=await state(page,sel);
          if(s.full){
            await press(page,sel);
            await waitState(page,sel,false);
          }
          s=await state(page,sel);
          check(tag+' '+screenName+' sortie par le bouton',!s.full&&s.label==='Plein écran'&&s.icon===b.icon&&s.spy.unlocks>0&&s.spy.exits>0,
            {full:s.full,label:s.label,unlocks:s.spy.unlocks,exits:s.spy.exits});

          await press(page,sel);
          await waitState(page,sel,true);
          const before=await state(page,sel);
          await page.evaluate(async()=>{
            const spy=window.__fsSpy;
            if(spy.mocked)window.__fsFakeExit();
            else if(document.fullscreenElement)await document.exitFullscreen();
          });
          await waitState(page,sel,false);
          s=await state(page,sel);
          check(tag+' '+screenName+' sortie externe synchronisée',before.full&&!s.full&&s.label==='Plein écran'&&s.icon===b.icon,
            {full:s.full,label:s.label});
          await canvasCheck(page,tag+' '+screenName+' canvas après sortie',W,H);
        }
        if(args.includes('--shots')&&!baseline){
          fs.mkdirSync(path.join(ROOT,'previews'),{recursive:true});
          await page.screenshot({path:path.join(ROOT,'previews','fullscreen-btn-'+tag+'.png'),timeout:120000});
        }
        await page.evaluate(()=>SMR.Engine.setMode('paused'));
        await page.waitForTimeout(500);
        const paused=await page.evaluate(()=>{
          const b=document.getElementById('smr-fs-game'),card=document.getElementById('smr-modal-card');
          if(!b||b.hidden)return null;
          const a=b.getBoundingClientRect(),c=card.getBoundingClientRect();
          return {overlap:a.x<c.right-1&&a.right>c.x+1&&a.y<c.bottom-1&&a.bottom>c.y+1,top:[a.x,a.y,a.width,a.height],card:[c.x,c.y,c.width,c.height]};
        });
        if(paused)console.log('INFO',tag,'pause',JSON.stringify(paused));
        check(tag+' 0 erreur console/page/404',errors.filter(e=>!/favicon/.test(e)).length===0,errors);
      }finally{await ctx.close();}

      if(!baseline || failures===0){
        const o=await open(W,H,true);
        try{
          for(const screenName of ['title','game']){
            if(screenName==='game'){await o.page.evaluate(()=>SMR_TEST.startGame(3));await o.page.waitForTimeout(700);}
            const bs=await o.page.evaluate(findButtons);
            if(bs.length){
              await press(o.page,'#'+bs[0].id);
              const hint=await o.page.locator('#smr-fs-hint').textContent().catch(()=> '');
              check(tag+' '+screenName+' sans API : indication',/Ajoute à l.écran d.accueil pour le plein écran/.test(hint||''),hint);
            }else check(tag+' '+screenName+' sans API : bouton masqué',false);
          }
          if(screenCheck()){
            const m=await o.page.evaluate(async()=>{
              const l=document.querySelector('link[rel=manifest]');if(!l)return null;
              const r=await fetch(l.href);return r.ok?await r.json():{status:r.status};
            });
            check(tag+' manifeste',!!m&&m.display_override?.[0]==='fullscreen'&&m.display==='standalone'&&m.orientation!=='landscape',m);
          }
          check(tag+' sans API : 0 erreur',o.errors.filter(e=>!/favicon/.test(e)).length===0,o.errors);
        }finally{await o.ctx.close();}
      }
    }
  }finally{
    await browser.close();server.close();
  }
  return failures;
  function screenCheck(){return true;}
}

try{
  const failures=await suite(prove);
  if(prove){
    console.log(failures?'RESULT PROVE-FAIL OK : le test échoue sur d1ba7d2':'RESULT PROVE-FAIL BAD');
    process.exit(failures?0:1);
  }
  console.log(failures?'RESULT FAIL '+failures:'RESULT PASS');
  process.exit(failures?1:0);
}catch(e){console.error('RESULT ERROR',e&&e.stack||e);process.exit(1);}
