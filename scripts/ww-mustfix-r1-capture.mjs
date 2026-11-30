/** ww mustfix r1 evidence capture.
 * Usage: node scripts/ww-mustfix-r1-capture.mjs before|after [scene]
 * Requires dist preview at :4173 built with VITE_DEMO_BAR=1 for scripted jumps.
 *
 * Five-size sweep addition: 667×375 and 874×402 are phone-landscape
 * (SAFE_CSS injected); 1024×768, 1280×800 and 1440×900 are desktop.
 * The sweep writes new evidence files only; guide pages use guide-pN-size
 * names so the earlier guide-size p1 evidence is not overwritten.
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
  '1024': { w: 1024, h: 768, phone: false },
  '1280': { w: 1280, h: 800, phone: false },
  '1440': { w: 1440, h: 900, phone: false },
};
const SIZE_KEYS = Object.keys(sizes);
const REFLECTION_SIZES = ['667','1024','1440']; // 874 already exists
const TOAST_SIZES = ['1280','1440']; // 667/874 already exist
const MARKET_SIZES = ['1024','1280','1440']; // 667/874 already exist
const WET_SEEDS = [5, 16, 55, 59, 64, 76];
const GRANDMA_SEEDS = [3, 37, 54, 57, 90, 92];
const results = {};
const browser = await chromium.launch({ args: GL });

function rectObj(r){ return r ? {x:+r.x.toFixed(1),y:+r.y.toFixed(1),w:+r.width.toFixed(1),h:+r.height.toFixed(1),l:+r.left.toFixed(1),t:+r.top.toFixed(1),r:+r.right.toFixed(1),b:+r.bottom.toFixed(1)} : null; }
function overlapArea(a,b){
  if (!a || !b) return null;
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
async function makeContext(sizeKey, opts={}){
  const s = sizes[sizeKey];
  const ctx = await browser.newContext({ viewport:{width:s.w,height:s.h}, hasTouch:s.phone, isMobile:s.phone });
  await ctx.addInitScript(() => { try { localStorage.setItem('maicai-lang','en'); } catch {} });
  if (opts.disableWebGL) {
    await ctx.addInitScript(() => {
      const proto = HTMLCanvasElement.prototype;
      const orig = proto.getContext;
      Object.defineProperty(proto, 'getContext', {
        configurable: true,
        writable: true,
        value: function getContext(type, ...rest) {
          if (typeof type === 'string' && type.toLowerCase().includes('webgl')) return null;
          return orig.apply(this, [type, ...rest]);
        },
      });
    });
  }
  return ctx;
}
async function start(sizeKey, seed=1, opts={}){
  const s = sizes[sizeKey];
  const ctx = await makeContext(sizeKey, opts);
  const page = await ctx.newPage();
  page.on('pageerror', e => console.log('pageerror', String(e)));
  await page.goto(`${BASE}/?board=3d&seed=${seed}&fast=1&demo=1`, { waitUntil:'load', timeout:30000 });
  if (s.phone) await page.addStyleTag({ content: SAFE_CSS }).catch(()=>{});
  await page.locator('[data-testid="action-primary"]').first().dispatchEvent('click');
  await page.locator('[data-testid^="action-char-"]').first().dispatchEvent('click');
  await page.locator('[data-testid="screen-game"]').waitFor({ state:'attached', timeout:120000 });
  if (!opts.disableWebGL) {
    await page.locator('.board3d-reset').waitFor({ state:'attached', timeout:60000 }).catch(() => {});
  }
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
      if (!a || !b) return null;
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
    const textMeas = el => {
      if (!el) return null;
      const cs = getComputedStyle(el);
      const clamp = cs.webkitLineClamp || cs.getPropertyValue('-webkit-line-clamp') || null;
      return {
        text: el.textContent,
        rect: R(el),
        visible: vis(el),
        scrollWidth: el.scrollWidth,
        clientWidth: el.clientWidth,
        scrollHeight: el.scrollHeight,
        clientHeight: el.clientHeight,
        truncatedX: el.scrollWidth > el.clientWidth + 1,
        truncatedY: el.scrollHeight > el.clientHeight + 1,
        lineClamp: clamp,
        overflow: cs.overflow,
        textOverflow: cs.textOverflow,
      };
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
    const splash = document.querySelector('#app-splash');
    const splashError = document.querySelector('.splash-error');
    const splashRetry = document.querySelector('.splash-retry');
    const boardRetry = document.querySelector('.board-retry');
    const reflectionListEl = document.querySelector('.reflection-list');
    const reflectionListBox = R(reflectionListEl);
    const reflectionDetails = [...document.querySelectorAll('.reflection-card')].map(card => {
      const textEl = card.querySelector('.reflection-text');
      const tm = textMeas(textEl);
      const cr = R(card);
      const visibleHeight = cr && reflectionListBox
        ? Math.max(0, Math.min(cr.b, reflectionListBox.b) - Math.max(cr.t, reflectionListBox.t))
        : null;
      return {
        testid: card.getAttribute('data-testid'),
        rect: cr,
        text: tm,
        truncated: !!tm && (tm.truncatedY || tm.truncatedX),
        visibleHeightInList: visibleHeight === null ? null : +visibleHeight.toFixed(1),
        clippedByList: !!(cr && visibleHeight !== null && visibleHeight < cr.h - 1),
      };
    });
    return {
      viewport:{w:innerWidth,h:innerHeight},
      phoneLand:!!document.querySelector('.game-screen--phone-land'),
      screenTestid:document.querySelector('[data-testid^="screen-"]')?.getAttribute('data-testid') ?? null,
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
      board3d:R(document.querySelector('[data-testid="board3d"]')),
      boardCanvas:R(document.querySelector('[data-testid="board3d"] canvas')),
      boardOverlay:R(document.querySelector('.board3d-overlay')),
      phoneRail:R(document.querySelector('.phone-rail')),
      phoneRailTop:R(document.querySelector('.phone-rail-top')),
      gameTopbar:R(document.querySelector('.game-topbar')),
      boardError:R(document.querySelector('.board-error')),
      boardErrorText:textMeas(document.querySelector('.board-error-text')),
      boardRetry:R(boardRetry),
      boardRetryHit:hitCenter(boardRetry),
      reset,
      resetHit:hitCenter(resetEl),
      toast:R(document.querySelector('.toast')),
      toastHit:hitCenter(document.querySelector('.toast')),
      marksIntro:R(document.querySelector('[data-testid="market-marks-intro"]')),
      demoBar:R(document.querySelector('[data-testid="demo-bar"]')),
      splash:R(splash),
      splashCard:R(document.querySelector('.splash-card')),
      splashBar:R(document.querySelector('.splash-bar')),
      splashFill:R(document.querySelector('.splash-bar-fill')),
      splashNote:textMeas(document.querySelector('.splash-note')),
      splashError:R(splashError),
      splashErrorText:textMeas(document.querySelector('.splash-error-text')),
      splashRetry:R(splashRetry),
      splashRetryHit:hitCenter(splashRetry),
      splashState:{
        present:!!splash,
        controlled:splash?.getAttribute('data-ctl') ?? null,
        progressAria:document.querySelector('.splash-bar')?.getAttribute('aria-valuenow') ?? null,
        noteText:document.querySelector('.splash-note')?.textContent ?? null,
        errorHidden:splashError ? splashError.hidden : null,
        retryVisible:vis(splashRetry),
      },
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
        boardErrorTextRail:ov(R(document.querySelector('.board-error-text')),R(document.querySelector('.phone-rail'))),
        splashErrorTextRail:ov(R(document.querySelector('.splash-error-text')),R(document.querySelector('.phone-rail'))),
      },
      rbNext:R(document.querySelector('.rb-step-btn--next')),
      rbBack:R(document.querySelector('.rb-step-btn:not(.rb-step-btn--next)')),
      guideVisual:R(document.querySelector('.guide-visual')),
      guideNames:[...document.querySelectorAll('.guide-visual .card-view-name')].map(el=>({text:el.textContent,scrollWidth:el.scrollWidth,clientWidth:el.clientWidth,truncated:el.scrollWidth>el.clientWidth+1,rect:R(el),visible:vis(el)})),
      eventStory:R(document.querySelector('.event-story')),
      eventStoryArt:R(document.querySelector('.event-story-art')),
      eventStoryText:textMeas(document.querySelector('.event-story-text')),
      eventStoryNext:R(document.querySelector('.event-story-next')),
      eventCardName:document.querySelector('.event-story-art .card-view-name')?.textContent ?? null,
      eventWeather:R(document.querySelector('[data-testid="event-weather"]')),
      weatherCard:R(document.querySelector('[data-testid="weather-card"]')),
      deck:R(document.querySelector('.deck')),
      reflectionCards:[...document.querySelectorAll('.reflection-card')].map(R),
      reflectionList:reflectionListBox,
      reflectionListScroll:reflectionListEl ? {scrollHeight:reflectionListEl.scrollHeight,clientHeight:reflectionListEl.clientHeight,scrollTop:reflectionListEl.scrollTop,overflowY:getComputedStyle(reflectionListEl).overflowY} : null,
      reflectionDetails,
      reflectionTruncatedCount:reflectionDetails.filter(x=>x.truncated).length,
      replay:R(document.querySelector('[data-testid="action-replay"]')),
      storeCards:[...document.querySelectorAll('.store-grid .card-view, .store-shelf .card-view')].map(v=>({testid:v.getAttribute('data-testid'),rect:R(v)})),
    };
  });
}
async function saveMeasure(name,page,extra={}){
  const m = await measureCommon(page);
  const out = { ...m, capture: { name, phase, ...extra } };
  results[name] = out;
  fs.writeFileSync(`${OUT}/${name}.json`, JSON.stringify(out,null,1));
  return out;
}

/* —— loading splash —— */
async function captureLoading(sizeKey){
  const ctx = await makeContext(sizeKey);
  const page = await ctx.newPage();
  page.on('pageerror', e => console.log('pageerror', String(e)));
  let releaseHold = () => {};
  const hold = new Promise(resolve => { releaseHold = resolve; });
  await ctx.route('**/models/display-fruit.glb', async route => {
    await hold;
    await route.continue().catch(() => {});
  });
  const nav = page.goto(`${BASE}/?board=3d&seed=1&fast=1&demo=1`, { waitUntil:'domcontentloaded', timeout:30000 }).catch(e => console.log('loading nav', String(e)));
  await page.locator('#app-splash').waitFor({ state:'attached', timeout:10000 });
  if (sizes[sizeKey].phone) await page.addStyleTag({ content: SAFE_CSS }).catch(()=>{});
  // Wait for real progress (not a staged full bar): at least one manifest task done.
  await page.waitForFunction(() => {
    const fill = document.querySelector('.splash-bar-fill');
    const note = document.querySelector('.splash-note')?.textContent ?? '';
    const pct = fill?.style.width ?? '';
    return /Getting ready…/.test(note) && pct !== '' && pct !== '0%';
  }, null, { timeout:15000 }).catch(() => {});
  await page.waitForTimeout(100);
  await saveMeasure(`loading-${sizeKey}`,page,{scene:'loading',throttledAsset:'models/display-fruit.glb',note:'real splash while a boot GLB request is delayed'});
  await shot(page,`loading-${sizeKey}`);
  releaseHold();
  await nav;
  await ctx.close().catch(() => {});
}
async function captureLoadingFailure(sizeKey){
  const ctx = await makeContext(sizeKey);
  const page = await ctx.newPage();
  page.on('pageerror', e => console.log('pageerror', String(e)));
  await ctx.route('**/models/display-fruit.glb', route => route.abort());
  await page.goto(`${BASE}/?board=3d&seed=1&fast=1&demo=1`, { waitUntil:'load', timeout:30000 }).catch(() => {});
  if (sizes[sizeKey].phone) await page.addStyleTag({ content: SAFE_CSS }).catch(()=>{});
  const error = page.locator('.splash-error');
  await error.waitFor({ state:'visible', timeout:35000 });
  await page.waitForTimeout(350);
  await saveMeasure(`loading-fail-${sizeKey}`,page,{scene:'loading-failure',forcedFailure:'aborted models/display-fruit.glb'});
  await shot(page,`loading-fail-${sizeKey}`);
  await page.locator('.splash-retry').dispatchEvent('click');
  await page.waitForTimeout(900);
  const state = await page.evaluate(() => ({
    errorVisible:!!document.querySelector('.splash-error:not([hidden])'),
    note:document.querySelector('.splash-note')?.textContent ?? null,
    progress:document.querySelector('.splash-bar')?.getAttribute('aria-valuenow') ?? null,
  }));
  await saveMeasure(`loading-retry-${sizeKey}`,page,{scene:'loading-retry',forcedFailure:'aborted models/display-fruit.glb',afterRetryState:state});
  await shot(page,`loading-retry-${sizeKey}`);
  await ctx.close().catch(() => {});
}

/* —— WebGL failure card —— */
async function captureWebglFail(sizeKey){
  const {ctx,page} = await start(sizeKey,1,{disableWebGL:true});
  await closeTransient(page, true);
  await page.locator('.board-error').waitFor({ state:'visible', timeout:15000 });
  await settle(page,500);
  await saveMeasure(`webgl-fail-${sizeKey}`,page,{scene:'webgl-fail',forcedFailure:'canvas webgl/webgl2 getContext returns null'});
  await shot(page,`webgl-fail-${sizeKey}`);
  await page.locator('.board-retry').dispatchEvent('click');
  await page.waitForTimeout(900);
  const retryState = await page.evaluate(() => ({
    errorVisible:!!document.querySelector('.board-error'),
    canvasCount:document.querySelectorAll('[data-testid="board3d"] canvas').length,
    resetVisible:!!document.querySelector('.board3d-reset'),
  }));
  await saveMeasure(`webgl-fail-retry-${sizeKey}`,page,{scene:'webgl-fail-retry',forcedFailure:'canvas webgl/webgl2 getContext returns null',afterRetryState:retryState});
  await shot(page,`webgl-fail-retry-${sizeKey}`);
  await ctx.close();
}

/* —— clean board —— */
async function captureBoard(sizeKey){
  const {ctx,page} = await start(sizeKey);
  await closeTransient(page, true);
  await page.waitForTimeout(300);
  const popups = await page.locator('.popup').count();
  await saveMeasure(`board-${sizeKey}`,page,{scene:'board',popupsOpen:popups});
  await shot(page,`board-${sizeKey}`);
  await ctx.close();
}

/* —— event story cards —— */
async function driveEventToStory(page){
  await page.locator('[data-testid="panel-event"]').waitFor({ state:'attached', timeout:60000 });
  // Spin can be tapped through; then the large weather card must be tapped away.
  for (let i=0;i<40;i++) {
    if ((await page.locator('[data-testid="weather-card"]').count()) > 0) break;
    const wm = page.locator('[data-testid="weather-moment"]');
    if ((await wm.count()) > 0) await wm.first().dispatchEvent('click').catch(()=>{});
    await page.waitForTimeout(250);
  }
  const weatherCard = page.locator('[data-testid="weather-card"]').first();
  await weatherCard.waitFor({ timeout:15000 });
  await weatherCard.dispatchEvent('click');
  const deck = page.locator('[data-testid="panel-event"] .deck-top').first();
  await deck.waitFor({ timeout:15000 });
  await deck.dispatchEvent('click');
  await page.waitForTimeout(750);
  if ((await page.locator('.event-story').count()) === 0 && (await deck.count()) > 0) {
    // A second tap is the supported skip path while the flip is in flight.
    await deck.dispatchEvent('click').catch(()=>{});
  }
  await page.locator('.event-story').waitFor({ state:'attached', timeout:15000 });
  await settle(page,500);
}
async function captureEventWithSeeds(sizeKey, targetName, seeds, label){
  let lastSeen = null;
  for (const seed of seeds) {
    console.log('event',label,sizeKey,'try seed',seed);
    const {ctx,page} = await start(sizeKey,seed);
    try {
      const ok = await jump(page,5,'panel-event',1);
      if (!ok) throw new Error('panel-event did not open');
      await driveEventToStory(page);
      const seen = (await page.locator('.event-story-art .card-view-name').first().textContent().catch(() => ''))?.trim() ?? '';
      lastSeen = seen;
      if (seen !== targetName) {
        console.log('event',label,sizeKey,'seed',seed,'saw',seen || '(none)','not target');
        await ctx.close();
        continue;
      }
      await saveMeasure(`${label}-${sizeKey}`,page,{scene:'event-card',target:targetName,seed,realEventCard:true});
      await shot(page,`${label}-${sizeKey}`);
      console.log('event',label,sizeKey,'captured seed',seed);
      await ctx.close();
      return;
    } catch (e) {
      console.log('event',label,sizeKey,'seed',seed,'failed',String(e));
      await ctx.close().catch(()=>{});
    }
  }
  throw new Error(`no seed produced ${targetName}; last seen ${lastSeen}`);
}
async function captureWetEvent(sizeKey){
  await captureEventWithSeeds(sizeKey,'Wet clothes',WET_SEEDS,'event-wet');
}
async function captureGrandmaEvent(){
  await captureEventWithSeeds('1280','Grandma shares greens',GRANDMA_SEEDS,'event-grandma');
}

/* —— guide p1–p4 —— */
async function captureGuide(sizeKey){
  const {ctx,page} = await start(sizeKey);
  // Auto guide should be open at this point; if the demo bar opened over it, hide demo only.
  if ((await page.locator('[data-testid="demo-bar"]').count()) > 0) {
    const closeBtn=page.locator('[data-testid="demo-close"]');
    if ((await closeBtn.count())>0) await closeBtn.dispatchEvent('click').catch(()=>{});
    else await page.keyboard.press('d').catch(()=>{});
  }
  await page.locator('[data-testid="card-guide"]').waitFor({timeout:60000});
  for (let p=1;p<=4;p++) {
    await settle(page,600);
    const name = `guide-p${p}-${sizeKey}`;
    try {
      const m = await saveMeasure(name,page,{scene:'guide',guidePage:p});
      const badNames = (m.guideNames ?? []).filter(x => x.truncated).map(x => x.text);
      results[`guide-p${p}-${sizeKey}-truncated-names`] = badNames;
      await shot(page,name);
    } catch (e) {
      console.log('guide',sizeKey,'page',p,'capture failed',String(e));
      results[`error-${name}`]=String(e);
    }
    if (p < 4) {
      await page.locator('.rb-step-btn--next').dispatchEvent('click');
      await page.waitForTimeout(450);
    }
  }
  await ctx.close();
}

/* —— market —— */
async function captureMarket(sizeKey){
  const {ctx,page} = await start(sizeKey);
  const ok = await jump(page,2,'panel-market',1);
  await page.waitForTimeout(500);
  const unselected = await saveMeasure(`market-${sizeKey}`,page,{scene:'market',selected:false});
  if (!unselected.reset || !unselected.endTurn) throw new Error(`market-${sizeKey} missing endTurn or visible board3d reset control`);
  results[`market-${sizeKey}-unselected-alldone-reset-overlap`] = unselected.overlaps.allDoneReset;
  await shot(page,`market-${sizeKey}`);
  const card = page.locator('.phone-market-float [data-testid^="action-stall-"]:not([disabled]), .stall-hand [data-testid^="action-stall-"]:not([disabled])').first();
  if ((await card.count())>0) {
    await card.dispatchEvent('click');
    await page.waitForTimeout(500);
    const selected = await saveMeasure(`market-selected-${sizeKey}`,page,{scene:'market',selected:true});
    if (!selected.reset || !selected.endTurn) throw new Error(`market-selected-${sizeKey} missing endTurn or visible board3d reset control`);
    results[`market-${sizeKey}-selected-alldone-reset-overlap`] = selected.overlaps.allDoneReset;
    await shot(page,`market-selected-${sizeKey}`);
  }
  console.log('market',sizeKey,'ok',ok);
  await ctx.close();
}

/* —— reflection —— */
async function captureReflection(sizeKey){
  const {ctx,page} = await start(sizeKey);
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
  await page.locator('[data-testid="action-replay"]').waitFor({timeout:60000});
  await page.waitForTimeout(600);
  const m = await saveMeasure(`reflection-${sizeKey}`,page,{scene:'reflection'});
  results[`reflection-${sizeKey}-truncated-count`] = m.reflectionTruncatedCount;
  await shot(page,`reflection-${sizeKey}`);
  await ctx.close();
}

/* —— toast —— */
async function captureToast(sizeKey){
  // Partner-station settlement (success/failure/refund) is in the toast whitelist.
  // Drive the real UI: join/decline the invite, end the human turn, let fast bots settle.
  for (const seed of (process.env.TOAST_PROBE === '1' ? [] : [1,2,3,4,5])) {
    console.log('toast',sizeKey,'try seed',seed);
    const {ctx,page} = await start(sizeKey,seed);
    try {
      await jump(page,3,'panel-partner',1);
      const accept = page.locator('[data-testid="panel-partner"] .choice-hand [data-testid="action-primary"]').first();
      const decline = page.locator('[data-testid="panel-partner"] .choice-hand [data-testid="action-2"]').first();
      await page.locator('[data-testid="invite-card"]').waitFor({ timeout:60000 });
      await decline.waitFor({ timeout:60000 });
      if ((await accept.count()) > 0 && (await accept.isEnabled().catch(() => true))) {
        await accept.dispatchEvent('click').catch(()=>{});
      } else {
        await decline.dispatchEvent('click').catch(()=>{});
      }
      await page.waitForFunction(() => !document.querySelector('.choice-hand'), null, { timeout:10000 }).catch(()=>{});
      const end = page.locator('[data-testid="panel-partner"] .panel-actions button').filter({ hasText: /All done|Done with this stop|走完这一站/i }).first();
      await end.waitFor({ timeout: 30000 });
      await end.dispatchEvent('click');
      let found=false;
      for(let i=0;i<80;i++){
        if ((await page.locator('.toast').count())>0 && (await page.locator('.board3d-reset').count())>0) { found=true; break; }
        await page.waitForTimeout(250);
      }
      if (found) {
        const m=await saveMeasure(`toast-${sizeKey}`,page,{scene:'toast',toastCapture:'real-gameplay',seed});
        const overlap = overlapArea(m.toast,m.reset);
        results[`toast-overlap-${sizeKey}`]=overlap;
        results[`toast-kind-${sizeKey}`]='real-gameplay';
        await shot(page,`toast-${sizeKey}`);
        console.log('toast',sizeKey,'REAL seed',seed,'overlap',overlap);
        await ctx.close();
        return;
      }
      console.log('toast',sizeKey,'miss seed',seed);
    } catch (e) {
      console.log('toast',sizeKey,'seed',seed,'failed',String(e));
    }
    await ctx.close().catch(()=>{});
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
  const m = await saveMeasure(`toast-${sizeKey}`,page,{scene:'toast',toastCapture:'geometry-probe',seed:null});
  const overlap = overlapArea(m.toast,m.reset);
  results[`toast-overlap-${sizeKey}`]=overlap;
  results[`toast-kind-${sizeKey}`]='geometry-probe';
  await shot(page,`toast-${sizeKey}`);
  console.log('toast',sizeKey,'geometry probe overlap',overlap);
  await ctx.close();
}

/* —— first-market MetaIcon explanation —— */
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
  await page.locator('[data-testid="market-marks-intro"]').waitFor({timeout:60000});
  await settle(page,600);
  await saveMeasure(`first-market-${sizeKey}`,page,{scene:'first-market'});
  await shot(page,`first-market-${sizeKey}`);
  await ctx.close();
}

/* —— legacy single-scene captures kept for explicit reruns —— */
async function captureSwap(){
  const {ctx,page} = await start('874');
  const ok = await jump(page,3,'panel-partner',1);
  await page.waitForTimeout(700);
  await saveMeasure('swap-874',page,{scene:'swap'});
  await shot(page,'swap-874');
  console.log('swap ok',ok);
  await ctx.close();
}
async function captureStore(){
  const {ctx,page} = await start('1280');
  const ok = await jump(page,7,'panel-store',1);
  await page.waitForTimeout(700);
  await saveMeasure('store-1280',page,{scene:'store'});
  await shot(page,'store-1280');
  console.log('store ok',ok);
  await ctx.close();
}

const jobs = [];
const wanted = new Set(only ? only.split(',').filter(Boolean) : []);
const use = name => !only || wanted.has(name);
const addSized = (scene, keys, fn) => { for (const k of keys) jobs.push([`${scene}${k}`,()=>fn(k)]); };

if (use('loading')) addSized('loading',SIZE_KEYS,captureLoading);
if (use('loadingfail')) addSized('loadingfail',SIZE_KEYS,captureLoadingFailure);
if (use('webgl')) addSized('webgl',SIZE_KEYS,captureWebglFail);
if (use('board')) addSized('board',SIZE_KEYS,captureBoard);
if (use('event')) {
  addSized('event-wet',SIZE_KEYS,captureWetEvent);
  jobs.push(['event-grandma1280',captureGrandmaEvent]);
}
if (use('guide')) addSized('guide',SIZE_KEYS,captureGuide);
if (use('reflection')) addSized('reflection',REFLECTION_SIZES,captureReflection);
if (use('toast')) addSized('toast',TOAST_SIZES,captureToast);
if (use('market')) addSized('market',MARKET_SIZES,captureMarket);
if (use('firstmarket')) jobs.push(['firstmarket667',()=>captureFirstMarket('667')]);
if (use('swap')) jobs.push(['swap',captureSwap]);
if (use('store')) jobs.push(['store',captureStore]);

// Explicit single-size escape hatches (used when one SwiftShader scene flakes).
for (const k of SIZE_KEYS) {
  if (wanted.has(`loading${k}`)) jobs.push([`loading${k}`,()=>captureLoading(k)]);
  if (wanted.has(`loadingfail${k}`)) jobs.push([`loadingfail${k}`,()=>captureLoadingFailure(k)]);
  if (wanted.has(`webgl${k}`)) jobs.push([`webgl${k}`,()=>captureWebglFail(k)]);
  if (wanted.has(`board${k}`)) jobs.push([`board${k}`,()=>captureBoard(k)]);
  if (wanted.has(`eventwet${k}`)) jobs.push([`eventwet${k}`,()=>captureWetEvent(k)]);
  if (wanted.has(`guide${k}`)) jobs.push([`guide${k}`,()=>captureGuide(k)]);
  if (wanted.has(`reflection${k}`)) jobs.push([`reflection${k}`,()=>captureReflection(k)]);
  if (wanted.has(`toast${k}`)) jobs.push([`toast${k}`,()=>captureToast(k)]);
  if (wanted.has(`market${k}`)) jobs.push([`market${k}`,()=>captureMarket(k)]);
  if (wanted.has(`firstmarket${k}`)) jobs.push([`firstmarket${k}`,()=>captureFirstMarket(k)]);
}
if (wanted.has('eventgrandma1280')) jobs.push(['eventgrandma1280',captureGrandmaEvent]);

for (const [name,fn] of jobs) {
  try { await fn(); } catch(e) { console.log('JOB FAILED',name,e); results[`error-${name}`]=String(e); }
}
// Do not overwrite the original round-one aggregate. The five-size sweep has
// its own summary; before-phase compatibility still uses summary.json.
const summaryName = phase === 'after' ? 'summary-five-size.json' : 'summary.json';
let prior = {};
try { prior = JSON.parse(fs.readFileSync(`${OUT}/${summaryName}`, 'utf8')); } catch {}
fs.writeFileSync(`${OUT}/${summaryName}`, JSON.stringify({ ...prior, ...results },null,1));
await browser.close();
