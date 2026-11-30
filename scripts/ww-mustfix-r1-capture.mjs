/** ww mustfix r1 evidence capture.
 * Usage: node scripts/ww-mustfix-r1-capture.mjs before|after [scene]
 * Requires dist preview at :4173 built with VITE_DEMO_BAR=1 for scripted jumps.
 */
import { chromium } from '@playwright/test';
import fs from 'node:fs';

const phase = process.argv[2] ?? 'before';
const only = process.argv[3] ?? '';
const BASE = process.env.BASE ?? 'http://localhost:4173';
const OUT = `shots/ww-mustfix-r1/${phase}`;
fs.mkdirSync(OUT, { recursive: true });
const GL = ['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'];
const SAFE_CSS = ':root{--safe-t:20px !important;--safe-r:62px !important;--safe-b:20px !important;--safe-l:62px !important;}';
const sizes = {
  '667': { w: 667, h: 375, phone: true },
  '874': { w: 874, h: 402, phone: true },
  '1280': { w: 1280, h: 800, phone: false },
};
const results = {};
const browser = await chromium.launch({ args: GL });

function rectObj(r){ return r ? {x:+r.x.toFixed(1),y:+r.y.toFixed(1),w:+r.width.toFixed(1),h:+r.height.toFixed(1),l:+r.left.toFixed(1),t:+r.top.toFixed(1),r:+r.right.toFixed(1),b:+r.bottom.toFixed(1)} : null; }
function overlapArea(a,b){
  if (!a || !b) return 0;
  const x = Math.max(0, Math.min(a.r,b.r)-Math.max(a.l,b.l));
  const y = Math.max(0, Math.min(a.b,b.b)-Math.max(a.t,b.t));
  return +(x*y).toFixed(1);
}
async function settle(page, extraMs=250){
  if ((await page.locator('.popup').count()) > 0) {
    await page.waitForFunction(() => {
      const el = document.querySelector('.popup');
      return el && parseFloat(getComputedStyle(el).opacity) >= 0.999;
    }, null, { timeout: 8000 }).catch(() => {});
  }
  await page.waitForTimeout(extraMs);
}
async function shot(page, name){
  await settle(page);
  await page.screenshot({ path: `${OUT}/${name}.png`, timeout: 180000 });
  console.log('shot', `${OUT}/${name}.png`);
}
async function closeTransient(page, closeMarks=true){
  // Close guide first if present; then hide demo bar. Use DOM events so layering does not matter.
  for (let i=0;i<3;i++) {
    const close = page.locator('[data-testid="card-guide"] .popup-close').first();
    if ((await close.count()) === 0) break;
    await close.dispatchEvent('click').catch(()=>{});
    await page.waitForTimeout(150);
  }
  if (closeMarks && (await page.locator('[data-testid="market-marks-intro"]').count()) > 0) {
    await page.locator('[data-testid="market-marks-intro"] .popup-close').first().dispatchEvent('click').catch(()=>{});
    await page.waitForTimeout(150);
  }
  if ((await page.locator('[data-testid="demo-bar"]').count()) > 0) {
    const closeBtn = page.locator('[data-testid="demo-close"]');
    if ((await closeBtn.count()) > 0) await closeBtn.dispatchEvent('click').catch(()=>{});
    else await page.keyboard.press('d').catch(()=>{});
    await page.waitForTimeout(150);
  }
}
async function start(sizeKey, seed=1){
  const s = sizes[sizeKey];
  const ctx = await browser.newContext({ viewport:{width:s.w,height:s.h}, hasTouch:s.phone, isMobile:s.phone });
  await ctx.addInitScript(() => { try { localStorage.setItem('maicai-lang','en'); } catch {} });
  const page = await ctx.newPage();
  page.on('pageerror', e => console.log('pageerror', String(e)));
  await page.goto(`${BASE}/?board=3d&seed=${seed}&fast=1&demo=1`, { waitUntil:'load', timeout:30000 });
  if (s.phone) await page.addStyleTag({ content: SAFE_CSS }).catch(()=>{});
  await page.locator('[data-testid="action-primary"]').first().dispatchEvent('click');
  await page.locator('[data-testid^="action-char-"]').first().dispatchEvent('click');
  await page.locator('[data-testid="screen-game"]').waitFor({ state:'attached', timeout:120000 });
  await page.locator('.board3d-reset').waitFor({ state:'attached', timeout:60000 }).catch(() => {});
  await page.waitForTimeout(900);
  return { ctx, page };
}
async function waitPanel(page, testid, timeout=120000){
  const panel = page.locator(`[data-testid="${testid}"]`);
  const t0 = Date.now();
  while (Date.now()-t0 < timeout) {
    if ((await panel.count()) > 0) return true;
    const enter = page.locator('.phone-turn [data-testid="action-primary"], .board-enter[data-testid="action-primary"], [data-testid="action-primary"]').first();
    // Only click enter when no station/guide popup is open.
    if ((await page.locator('.popup').count()) === 0 && (await enter.count()) > 0) await enter.dispatchEvent('click').catch(()=>{});
    await page.waitForTimeout(250);
  }
  return false;
}
async function jump(page, station, testid, lap=1, closeMarks=true){
  // Close any auto guide before driving, then use demo jump and hide the bar again.
  await closeTransient(page, closeMarks);
  if ((await page.locator('[data-testid="demo-bar"]').count()) === 0) {
    await page.keyboard.press('d').catch(()=>{});
    await page.waitForTimeout(150);
  }
  if ((await page.locator('[data-testid="demo-bar"]').count()) > 0) {
    await page.locator(`[data-testid="demo-lap-${lap}"]`).dispatchEvent('click').catch(()=>{});
    await page.locator(`[data-testid="demo-station-${station}"]`).dispatchEvent('click');
    await page.locator('[data-testid="demo-jump"]').dispatchEvent('click');
  }
  await closeTransient(page, closeMarks);
  const ok = await waitPanel(page, testid);
  await settle(page, 500);
  return ok;
}
async function measureCommon(page){
  return await page.evaluate(() => {
    const R = el => { if (!el) return null; const r = el.getBoundingClientRect(); return {x:r.x,y:r.y,w:r.width,h:r.height,l:r.left,t:r.top,r:r.right,b:r.bottom}; };
    const vis = el => { if (!el) return false; const r=el.getBoundingClientRect(); const cs=getComputedStyle(el); return r.width>0&&r.height>0&&cs.display!=='none'&&cs.visibility!=='hidden'; };
    const firstBox = els => els.map(R).find(r => r && r.w > 0 && r.h > 0) ?? null;
    const ov = (a,b) => {
      if (!a || !b) return 0;
      const x = Math.max(0, Math.min(a.r,b.r)-Math.max(a.l,b.l));
      const y = Math.max(0, Math.min(a.b,b.b)-Math.max(a.t,b.t));
      return +(x*y).toFixed(1);
    };
    const hitCenter = el => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const x = r.left + r.width/2, y = r.top + r.height/2;
      const hit = document.elementFromPoint(x,y);
      return {x:+x.toFixed(1),y:+y.toFixed(1),self:!!hit&&(hit===el||el.contains(hit)),hitTag:hit?.tagName??null,hitClass:typeof hit?.className==='string'?hit.className:null,hitTestid:hit?.getAttribute?.('data-testid')??null};
    };
    const cardRows = [...document.querySelectorAll('.stall-hand .card-view, .store-shelf .card-view')].map(v=>{
      const r=R(v), art=R(v.querySelector('.card-view-art')), text=R(v.querySelector('.card-view-text'));
      return {testid:v.getAttribute('data-testid'), rect:r, artShare:art&&r?+(art.h/r.h).toFixed(3):null, textStart:text&&r?+((text.t-r.t)/r.h).toFixed(3):null};
    });
    const endTurnAll = [...document.querySelectorAll('button')].filter(b=>/(Done with this stop|All done)/i.test(b.textContent||'')).map(R).filter(r=>r&&r.w>0&&r.h>0);
    const endTurn = endTurnAll[0] ?? null;
    const resetEl = document.querySelector('.board3d-reset');
    const langEl = document.querySelector('.phone-rail-top .lang-toggle, .game-topbar .lang-toggle, .lang-toggle--corner');
    const guideEl = document.querySelector('.phone-guide-btn, [data-testid="btn-guide"]');
    const yesEl = document.querySelector('.choice-hand .card-view[data-testid="action-primary"], .choice-hand .card-view[data-primary="true"]');
    const reset = R(resetEl);
    const lang = R(langEl);
    const guideBtn = R(guideEl);
    const yesCard = R(yesEl);
    const footMath = firstBox([...document.querySelectorAll('.phone-rail .popup[data-testid="panel-market"] .panel-foot .cb-math--foot, .panel-foot .cb-math--foot')]);
    const inrowMath = firstBox([...document.querySelectorAll('.cb-math--inrow')]);
    return {
      viewport:{w:innerWidth,h:innerHeight},
      phoneLand:!!document.querySelector('.game-screen--phone-land'),
      popup:R(document.querySelector('.popup')),
      popupBody:R(document.querySelector('.popup-body')),
      panelFoot:R(document.querySelector('.panel-foot')),
      coinBar:R(document.querySelector('.popup .coin-bar')),
      endTurn,
      endTurnAll,
      dropRow:R(document.querySelector('.drop-row')),
      stallGuide:R(document.querySelector('.stall-guide')),
      cbMath:footMath ?? inrowMath,
      handCards:cardRows,
      handItems:[...document.querySelectorAll('.stall-hand .hand-item, .store-shelf .hand-item')].map(R),
      reset,
      resetHit:hitCenter(resetEl),
      toast:R(document.querySelector('.toast')),
      marksIntro:R(document.querySelector('[data-testid="market-marks-intro"]')),
      lang,
      langHit:hitCenter(langEl),
      guideBtn,
      guideHit:hitCenter(guideEl),
      yesCard,
      overlaps:{
        allDoneReset:ov(endTurn,reset),
        langGuide:ov(lang,guideBtn),
        langYes:ov(lang,yesCard),
        guideYes:ov(guideBtn,yesCard),
      },
      rbNext:R(document.querySelector('.rb-step-btn--next')),
      rbBack:R(document.querySelector('.rb-step-btn:not(.rb-step-btn--next)')),
      guideVisual:R(document.querySelector('.guide-visual')),
      guideNames:[...document.querySelectorAll('.guide-visual .card-view-name')].map(el=>({text:el.textContent,scrollWidth:el.scrollWidth,clientWidth:el.clientWidth,rect:R(el),visible:vis(el)})),
      reflectionCards:[...document.querySelectorAll('.reflection-card')].map(R),
      replay:R(document.querySelector('[data-testid="action-replay"]')),
      storeCards:[...document.querySelectorAll('.store-grid .card-view, .store-shelf .card-view')].map(v=>({testid:v.getAttribute('data-testid'),rect:R(v)})),
    };
  });
}
async function saveMeasure(name,page){
  const m = await measureCommon(page);
  results[name] = m;
  fs.writeFileSync(`${OUT}/${name}.json`, JSON.stringify(m,null,1));
  return m;
}

async function captureGuide(sizeKey){
  const {ctx,page} = await start(sizeKey);
  // Auto guide should be open at this point; if the demo bar opened over it, hide demo only.
  if ((await page.locator('[data-testid="demo-bar"]').count()) > 0) {
    const closeBtn=page.locator('[data-testid="demo-close"]');
    if ((await closeBtn.count())>0) await closeBtn.dispatchEvent('click').catch(()=>{});
    else await page.keyboard.press('d').catch(()=>{});
  }
  await page.locator('[data-testid="card-guide"]').waitFor({timeout:60000}).catch(()=>{});
  await settle(page,600);
  await saveMeasure(`guide-${sizeKey}`,page);
  await shot(page,`guide-${sizeKey}`);
  await ctx.close();
}
async function captureMarket(sizeKey){
  const {ctx,page} = await start(sizeKey);
  const ok = await jump(page,2,'panel-market',1);
  await page.waitForTimeout(500);
  const unselected = await saveMeasure(`market-${sizeKey}`,page);
  if (!unselected.reset) throw new Error(`market-${sizeKey} missing visible board3d reset control`);
  results[`market-${sizeKey}-unselected-alldone-reset-overlap`] = unselected.overlaps.allDoneReset;
  await shot(page,`market-${sizeKey}`);
  const card = page.locator('.phone-market-float [data-testid^="action-stall-"]:not([disabled]), .stall-hand [data-testid^="action-stall-"]:not([disabled])').first();
  if ((await card.count())>0) {
    await card.dispatchEvent('click');
    await page.waitForTimeout(500);
    const selected = await saveMeasure(`market-selected-${sizeKey}`,page);
    if (!selected.reset) throw new Error(`market-selected-${sizeKey} missing visible board3d reset control`);
    results[`market-${sizeKey}-selected-alldone-reset-overlap`] = selected.overlaps.allDoneReset;
    await shot(page,`market-selected-${sizeKey}`);
  }
  console.log('market',sizeKey,'ok',ok);
  await ctx.close();
}
async function captureSwap(){
  const {ctx,page} = await start('874');
  const ok = await jump(page,3,'panel-partner',1);
  await page.waitForTimeout(700);
  await saveMeasure('swap-874',page);
  await shot(page,'swap-874');
  console.log('swap ok',ok);
  await ctx.close();
}
async function captureStore(){
  const {ctx,page} = await start('1280');
  const ok = await jump(page,7,'panel-store',1);
  await page.waitForTimeout(700);
  await saveMeasure('store-1280',page);
  await shot(page,'store-1280');
  console.log('store ok',ok);
  await ctx.close();
}
async function captureReflection(){
  const {ctx,page} = await start('874');
  await jump(page,8,'panel-cook',3);
  let picked=false;
  const t0=Date.now();
  while(Date.now()-t0<90000){
    if ((await page.locator('[data-testid="action-replay"]').count())>0) break;
    const opt = page.locator('.reflection-options .reflection-hand .card-view:not([disabled])').first();
    if (!picked && (await opt.count())>0) {
      await opt.dispatchEvent('click'); await page.waitForTimeout(250);
      await opt.dispatchEvent('click').catch(()=>{}); picked=true; await page.waitForTimeout(500); continue;
    }
    const acted = await page.evaluate(() => {
      const vis=el=>el&&!el.disabled&&el.getClientRects().length>0;
      const pri=[...document.querySelectorAll('[data-testid="action-primary"]')].find(vis);
      const target=pri ?? [...document.querySelectorAll('[data-key]')].filter(vis).sort((a,b)=>Number(b.dataset.key)-Number(a.dataset.key))[0];
      if(target){target.dispatchEvent(new MouseEvent('click',{bubbles:true}));return true} return false;
    }).catch(()=>false);
    if (!acted) await page.waitForTimeout(250); else await page.waitForTimeout(180);
  }
  await page.locator('[data-testid="action-replay"]').waitFor({timeout:60000}).catch(()=>{});
  await page.waitForTimeout(600);
  await saveMeasure('reflection-874',page);
  await shot(page,'reflection-874');
  await ctx.close();
}
async function captureToast(sizeKey){
  // Partner station invite completion/failure is in the toast whitelist. Try several seeds.
  for (const seed of (process.env.TOAST_PROBE === '1' ? [] : [1,2,3,4,5])) {
    console.log('toast',sizeKey,'try seed',seed);
    const {ctx,page} = await start(sizeKey,seed);
    await jump(page,3,'panel-partner',1);
    console.log('toast',sizeKey,'entered seed',seed);
    // choose first available invite response, then wait briefly for the resolution toast
    const choice = page.locator('.choice-hand .card-view:not([disabled])').first();
    if ((await choice.count())>0) await choice.dispatchEvent('click').catch(()=>{});
    await page.waitForTimeout(350);
    const end = page.locator('[data-testid="popup-panel"] button').filter({ hasText: /All done|Done with this stop|走完这一站/i }).first();
    await end.waitFor({ timeout: 5000 }).catch(()=>{});
    await end.dispatchEvent('click').catch(()=>{});
    let found=false;
    for(let i=0;i<120;i++){
      if ((await page.locator('.toast').count())>0 && (await page.locator('.board3d-reset').count())>0) { found=true; break; }
      await page.waitForTimeout(250);
    }
    if (found) {
      const m=await saveMeasure(`toast-${sizeKey}`,page);
      const overlap = overlapArea(m.toast,m.reset);
      results[`toast-overlap-${sizeKey}`]=overlap;
      await shot(page,`toast-${sizeKey}`);
      console.log('toast',sizeKey,'seed',seed,'overlap',overlap);
      await ctx.close();
      return;
    }
    console.log('toast',sizeKey,'miss seed',seed);
    await ctx.close();
  }
  console.log('toast',sizeKey,'not reproduced; using geometry probe');
  const {ctx,page} = await start(sizeKey,1);
  await jump(page,3,'panel-partner',1);
  await page.evaluate(() => {
    const host = document.querySelector('[data-testid="screen-game"]');
    if (!host) return;
    const stack = document.createElement('div');
    stack.className = 'toast-stack';
    stack.dataset.testid = 'toast-log';
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'toast';
    b.innerHTML = '<span class="toast-text">Buy together did not work out. You got 1 coin back.</span><span class="toast-x" aria-hidden="true">×</span>';
    stack.appendChild(b);
    host.appendChild(stack);
  });
  // Acceptance fix: the probe toast enters with the toast-in keyframe (from
  // opacity 0). Wait for its own opacity to settle before measuring/shooting,
  // otherwise the shot catches it invisible (as the first after-shots did).
  await page.waitForFunction(() => {
    const el = document.querySelector('.toast');
    return el && parseFloat(getComputedStyle(el).opacity) >= 0.99;
  }, null, { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(300);
  // Acceptance fix 2: SwiftShader screenshots drop the toast-in compositor
  // animation layer at 667 (DOM state is provably correct — elementFromPoint
  // hits the toast text — but its pixels never land in the PNG). Strip the
  // entrance animation on the PROBE element only before shooting; geometry
  // (box, position) is unchanged.
  await page.evaluate(() => {
    const el = document.querySelector('.toast');
    if (!el) return;
    el.style.animation = 'none'; el.style.transform = 'none'; el.style.opacity = '1';
    void el.offsetWidth;
  });
  await page.waitForTimeout(300);
  const m = await saveMeasure(`toast-${sizeKey}`,page);
  const overlap = overlapArea(m.toast,m.reset);
  results[`toast-overlap-${sizeKey}`]=overlap;
  await shot(page,`toast-${sizeKey}`);
  console.log('toast',sizeKey,'geometry probe overlap',overlap);
  await ctx.close();
}
async function captureFirstMarket(sizeKey){
  // Post-fix scene: fresh run, first market entry, one-time marks explanation.
  const {ctx,page} = await start(sizeKey);
  await closeTransient(page, false);
  if ((await page.locator('[data-testid="demo-bar"]').count()) === 0) {
    await page.keyboard.press('d').catch(()=>{});
    await page.waitForTimeout(150);
  }
  if ((await page.locator('[data-testid="demo-bar"]').count()) > 0) {
    await page.locator('[data-testid="demo-lap-1"]').dispatchEvent('click').catch(()=>{});
    await page.locator('[data-testid="demo-station-2"]').dispatchEvent('click').catch(()=>{});
    await page.locator('[data-testid="demo-jump"]').dispatchEvent('click').catch(()=>{});
  }
  if ((await page.locator('[data-testid="demo-close"]').count()) > 0) {
    await page.locator('[data-testid="demo-close"]').dispatchEvent('click').catch(()=>{});
  }
  await page.locator('[data-testid="market-marks-intro"]').waitFor({timeout:60000}).catch(()=>{});
  await settle(page,600);
  await saveMeasure(`first-market-${sizeKey}`,page);
  await shot(page,`first-market-${sizeKey}`);
  await ctx.close();
}

const jobs = [];
const wanted = new Set(only ? only.split(',').filter(Boolean) : []);
const use = name => !only || wanted.has(name);
if (use('guide')) { for (const k of ['667','874']) jobs.push(['guide'+k,()=>captureGuide(k)]); }
if (use('market')) { for (const k of ['667','874']) jobs.push(['market'+k,()=>captureMarket(k)]); }
if (wanted.has('market667')) jobs.push(['market667',()=>captureMarket('667')]);
if (wanted.has('market874')) jobs.push(['market874',()=>captureMarket('874')]);
if (use('swap')) jobs.push(['swap',captureSwap]);
if (use('store')) jobs.push(['store',captureStore]);
if (use('reflection')) jobs.push(['reflection',captureReflection]);
if (use('toast')) { for (const k of ['667','874']) jobs.push(['toast'+k,()=>captureToast(k)]); }
if (wanted.has('toast667')) jobs.push(['toast667',()=>captureToast('667')]);
if (wanted.has('toast874')) jobs.push(['toast874',()=>captureToast('874')]);
if (use('firstmarket')) jobs.push(['firstmarket',()=>captureFirstMarket('874')]);
for (const [name,fn] of jobs) {
  try { await fn(); } catch(e) { console.log('JOB FAILED',name,e); results[`error-${name}`]=String(e); }
}
fs.writeFileSync(`${OUT}/summary.json`, JSON.stringify(results,null,1));
await browser.close();
