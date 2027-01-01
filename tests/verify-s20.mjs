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


const baselineReport = args.includes('--baseline-report');
const only = args.includes('--portrait') ? [[412,915]] : args.includes('--landscape') ? [[915,412]] : [[412,915],[915,412]];
const outArg = args.indexOf('--out');
const outFile = outArg >= 0 ? args[outArg+1] : null;

async function suite(baseline) {
  const oldIndex = baseline ? execFileSync('git',['show','d1ba7d2:index.html'],{cwd:ROOT,maxBuffer:32*1024*1024}) : null;
  const mime={'.html':'text/html','.webmanifest':'application/manifest+json','.js':'text/javascript','.json':'application/json','.mp3':'audio/mpeg','.jpg':'image/jpeg','.png':'image/png','.css':'text/css','.wasm':'application/wasm'};
  const server=http.createServer((req,res)=>{
    const u=decodeURIComponent((req.url||'/').split('?')[0]);
    const f=path.join(ROOT,u==='/'?'index.html':u);
    if(!f.startsWith(ROOT)){res.writeHead(403);res.end();return;}
    if(oldIndex&&f===path.join(ROOT,'index.html')){res.writeHead(200,{'content-type':'text/html'});res.end(oldIndex);return;}
    fs.readFile(f,(err,data)=>{
      if(err){res.writeHead(404);res.end();return;}
      res.writeHead(200,{'content-type':mime[path.extname(f)]||'application/octet-stream'});res.end(data);
    });
  });
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const base=given&&!baseline?given:'http://127.0.0.1:'+server.address().port+'/index.html';
  const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,
    args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  let failures=0;
  const results=[];
  const check=(name,ok,detail)=>{console.log(ok?'PASS':'FAIL',name,detail===undefined?'':JSON.stringify(detail));if(!ok)failures++;};
  function link(params={}){
    const u=new URL(base);
    u.searchParams.set('fps','1');
    for(const [k,v] of Object.entries(params))u.searchParams.set(k,v);
    return u.href;
  }
  async function open(W,H,params={},mobile=true){
    const ctx=await browser.newContext({viewport:{width:W,height:H},deviceScaleFactor:2,isMobile:mobile,hasTouch:mobile,serviceWorkers:'block'});
    const page=await ctx.newPage(),errors=[];
    page.on('console',m=>{if(m.type()==='error')errors.push('console: '+m.text().slice(0,400));});
    page.on('pageerror',e=>errors.push('pageerror: '+e.message.slice(0,400)));
    page.on('response',r=>{if(r.status()>=400)errors.push('http '+r.status()+' '+r.url());});
    await go(page,params);
    return {ctx,page,errors};
  }
  async function go(page,params={}){
    await page.goto(link(params),{waitUntil:'load',timeout:120000});
    await page.waitForFunction(()=>window.__READY===true&&window.CamilleProgress&&document.getElementById('smr-boot-overlay')?.hidden,null,{timeout:180000});
    await page.waitForTimeout(700);
  }
  async function sample(page){
    return page.evaluate(async()=>{
      const S=SMR.State,samples=[];
      const systems=SMR.Engine.systems||[];
      let last=null;
      for(const entry of systems){const sys=entry.sys||entry;if(sys&&typeof sys.render==='function')last=sys;}
      const original=last&&last.render;
      if(last)last.render=function(...args){
        const v=original.apply(this,args);
        // Record at the end of the current task, after all render systems.
        if(!window.__s20Queued){
          window.__s20Queued=true;
          queueMicrotask(()=>{window.__s20Queued=false;samples.push({draws:S.metrics.drawCalls,tris:S.metrics.triangles});});
        }
        return v;
      };
      try{
        const t0=performance.now();
        while(samples.length<4&&performance.now()-t0<10000)await new Promise(r=>setTimeout(r,100));
      }finally{if(last)last.render=original;}
      if(!samples.length)samples.push({draws:S.metrics.drawCalls,tris:S.metrics.triangles});
      const c=document.getElementById('game-canvas');
      return {draws:Math.max(...samples.map(x=>x.draws)),tris:Math.max(...samples.map(x=>x.tris)),
        s20:!!S.settings.s20,quality:S.settings.quality,mode:S.mode,canvas:[c.width,c.height],
        renderScale:S.metrics.renderScale,counter:document.getElementById('smr-fps')?.textContent||''};
    });
  }
  try{
    for(const [W,H] of only){
      const tag=W+'x'+H;
      const {ctx,page,errors}=await open(W,H);
      try{
        const scenes=[['Menu',-1],['Aqueduc',0],['Viaduc',1],['Fonderie',2],['Recif',3]];
        for(const [name,index] of scenes){
          if(index>=0){
            await page.evaluate(i=>{SMR_TEST.startGame(i);},index);
          }
          await page.waitForTimeout(1200);
          // Let incremental view updates finish.
          
          await page.waitForTimeout(550);
          const m=await sample(page);
          const row={viewport:tag,screen:name,...m};
          results.push(row);
          console.log('MEASURE',JSON.stringify(row));
          if(!baselineReport)check(tag+' '+name+' budget S20',m.s20&&m.draws>0&&m.draws<100&&m.tris>0&&m.tris<300000&&m.canvas[0]===W&&m.canvas[1]===H&&m.renderScale===0.7,
            {draws:m.draws,tris:m.tris,s20:m.s20,canvas:m.canvas,renderScale:m.renderScale});
          if(args.includes('--shots')&&W===412&&(name==='Menu'||name==='Aqueduc')){
            fs.mkdirSync(path.join(ROOT,'previews'),{recursive:true});
            const prefix=baseline?'before':'after';
            await page.screenshot({path:path.join(ROOT,'previews','s20-'+prefix+'-'+name.toLowerCase()+'.png'),timeout:120000});
          }
          if(args.includes('--details')){
            const groups=await page.evaluate(()=>{
              const out=[];
              SMR.RenderBatches.eachView((mesh,material,count,tris)=>out.push({mesh,material,count,tris:count*tris}));
              const dyn={};
              for(const k of ['opaque','transparent','instanced'])for(const it of SMR.State.renderQueue[k]||[]){
                const key=k+':'+(it.mesh||'?')+':'+(it.material||'');
                const mm=SMR.Meshes.get(it.mesh);
                dyn[key]=(dyn[key]||0)+(mm?.triCount||0)*(k==='instanced'?(it.count||1):1);
              }
              return {static:out.sort((a,b)=>b.tris-a.tris),dynamic:Object.entries(dyn).sort((a,b)=>b[1]-a[1]).slice(0,40),stats:SMR.Renderer._lastStats};
            });
            fs.writeFileSync('/workspace/super-camille-work/s20/details-'+tag+'-'+name+'.json',JSON.stringify(groups,null,1));
          }
        }
        if(!baseline&&!args.includes('--quick')){
          await page.evaluate(()=>SMR.Engine.setMode('playing'));
          const touch=async sel=>{
            const loc=page.locator(sel);
            await loc.waitFor({state:'visible',timeout:15000});
            await loc.scrollIntoViewIfNeeded({timeout:15000});
            const point=await page.evaluate(sel=>{
              const el=document.querySelector(sel),r=el.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
              const hit=document.elementFromPoint(x,y);
              return {x,y,ok:!!hit&&(hit===el||el.contains(hit))};
            },sel);
            if(!point.ok)throw new Error('Toucher impossible : '+sel);
            await page.touchscreen.tap(point.x,point.y);
          };
          await touch('#smr-btn-lab');
          const toggle=page.locator('#smr-s20-toggle');
          await toggle.waitFor({state:'visible',timeout:5000}).catch(()=>{});
          check(tag+' réglage Mode S20 visible',await toggle.isVisible().catch(()=>false));
          if(await toggle.count()){
            await page.waitForFunction(()=>document.querySelector('#smr-lab-drawer').getAnimations({subtree:true}).every(a=>a.playState!=='running'),null,{timeout:5000}).catch(()=>{});
            await touch('#smr-s20-toggle');
            await page.waitForFunction(()=>SMR.State.settings.s20===false,null,{timeout:10000}).catch(()=>{});
            await page.waitForTimeout(800);
            let st=await page.evaluate(()=>({s20:SMR.State.settings.s20,saved:localStorage.getItem('super-camille-s20'),width:document.getElementById('game-canvas').width,scale:SMR.State.metrics.renderScale}));
            check(tag+' désactivation mémorisée',!st.s20&&st.saved==='high'&&st.width>W,st);
            await go(page);
            check(tag+' choix conservé après rechargement',await page.evaluate(()=>SMR.State.settings.s20===false));
            await go(page,{q:'low'});
            check(tag+' URL ?q=low prioritaire',await page.evaluate(()=>SMR.State.settings.s20===true));
            await touch('#smr-btn-title-lab');
            await page.evaluate(()=>SMR.Engine.setS20(true,true));
            await page.waitForTimeout(200);
            await go(page,{q:'high'});
            check(tag+' URL ?q=high prioritaire',await page.evaluate(()=>SMR.State.settings.s20===false));
            await go(page);
            check(tag+' mode S20 conservé après rechargement',await page.evaluate(()=>SMR.State.settings.s20===true));
          }
        }
        check(tag+' 0 erreur console/page/404',errors.filter(e=>!/favicon/.test(e)).length===0,errors);
      }finally{await ctx.close();}
    }
    if(!baseline&&!args.includes('--quick')){
      const o=await open(1280,720,{},false);
      try{
        check('ordinateur : mode haute qualité par défaut',await o.page.evaluate(()=>SMR.State.settings.s20===false));
        check('ordinateur : 0 erreur',o.errors.filter(e=>!/favicon/.test(e)).length===0,o.errors);
      }finally{await o.ctx.close();}
    }
  }finally{
    if(outFile)fs.writeFileSync(outFile,JSON.stringify(results,null,2));
    await browser.close();server.close();
  }
  return failures;
}
try{
 const failures=await suite(prove||baselineReport);
 if(prove){
   console.log(failures?'RESULT PROVE-FAIL OK : le test échoue sur d1ba7d2':'RESULT PROVE-FAIL BAD');
   process.exit(failures?0:1);
 }
 console.log(failures?'RESULT FAIL '+failures:'RESULT PASS');
 process.exit(failures?1:0);
}catch(e){console.error('RESULT ERROR',e&&e.stack||e);process.exit(1);}
