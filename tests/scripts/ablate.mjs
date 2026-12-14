// R15 测试脚本（不进单测）。用法见 docs/ROBUSTNESS_R15.md；CHROME=浏览器路径 可选。
// 消融实验：在某一站量「无选择点击数」和「到达决策的用时」
// 用法：node ablate.mjs <url> <station 1|5> <old 参数或 - > <seed>
import { chromium } from '@playwright/test';
const [url, station, oldArg, seed] = process.argv.slice(2);
const REACT = Number(process.env.REACT || 1500); // 孩子看清后反应的时间：卡片停留超过这么久还在，就点它
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
const page = await b.newPage({ viewport: { width: 1280, height: 800 } });
const errs = []; page.on('pageerror', (e) => errs.push(String(e).slice(0, 120)));
const q = `?demo=1&fast=1&seed=${seed}` + (oldArg !== '-' ? `&old=${oldArg}` : '');
await page.goto(url + q);
await page.waitForFunction(() => !document.getElementById('app-splash'), null, { timeout: 120000 });
await page.waitForTimeout(1500);
await page.keyboard.press('1'); await page.waitForTimeout(3000);
await page.mouse.click(5, 5); // 退出键盘模式（键盘模式下不自动收卡）
await page.keyboard.press('Escape'); await page.waitForTimeout(300);
if (!(await page.getByTestId('demo-bar').isVisible())) { await page.keyboard.press('d'); await page.waitForTimeout(400); }
if (station !== '1') { await page.getByTestId(`demo-station-${station}`).click(); await page.getByTestId('demo-jump').click(); }
await page.waitForTimeout(400);
if (await page.getByTestId('demo-bar').isVisible()) await page.getByTestId('demo-close').click().catch(() => {});
const closeGuides = async () => { for (let i = 0; i < 3; i++) { const c = page.locator('[data-testid="card-guide"] .popup-close').first(); if (await c.isVisible().catch(() => false)) { await c.click().catch(() => {}); await page.waitForTimeout(300); } } };
// 进站（整体流程，不计入）
const enter = page.locator('.board-enter');
await enter.waitFor({ state: 'visible', timeout: 60000 });
await enter.click();
await page.waitForTimeout(200);
await closeGuides();
const goal = station === '1' ? '.moment-card[data-testid="action-primary"]' : '.decision-pills';
const targets = station === '1'
  ? ['.deck-top']
  : ['[data-testid="weather-card"]', '.deck-top', '[data-testid="event-card"]'];
const t0 = Date.now();
let taps = 0; const tapped = [];
const seenSince = new Map();
const vis = {}; // 每种卡在屏幕上停留了多久
let last = Date.now();
const LIMIT = Number(process.env.LIMIT || 30000);
while (Date.now() - t0 < LIMIT) {
  if (await page.locator(goal).first().isVisible().catch(() => false)) break;
  await closeGuides();
  const now = Date.now();
  for (const sel of targets) {
    const el = page.locator(sel + ' >> visible=true').first();
    const on = await el.isVisible().catch(() => false);
    if (on) {
      vis[sel] = (vis[sel] ?? 0) + (now - last);
      if (!seenSince.has(sel)) seenSince.set(sel, now);
      if (now - seenSince.get(sel) >= REACT) { const hit = await el.click({ timeout: 300, force: true }).then(() => true).catch(() => false); if (!hit) { seenSince.delete(sel); continue; } taps++; tapped.push(sel); seenSince.delete(sel); }
    } else seenSince.delete(sel);
  }
  last = now;
  await page.waitForTimeout(100);
}
if (process.env.PROBE) { const info = await page.evaluate(() => { const b = document.querySelector('[data-testid="event-card"]'); if (!b) return 'no button'; const chain = []; for (let n = b; n && chain.length < 5; n = n.parentElement) { const cs = getComputedStyle(n); chain.push(n.className.toString().slice(0, 40) + ' op=' + cs.opacity + ' vis=' + cs.visibility + ' pe=' + cs.pointerEvents); } return chain.join(' < '); }); console.log('PROBE', info);
  await page.locator('[data-testid="event-card"]').click({ force: true, timeout: 3000 }).catch((e) => console.log('click fail', String(e).slice(0, 80))); await page.waitForTimeout(2500); console.log('after 2nd tap, choices visible:', await page.locator('.decision-pills').first().isVisible().catch(() => false)); }
if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
const reached = await page.locator(goal).first().isVisible().catch(() => false);
const storyWithChoices = station === '5' ? await page.locator('.event-story').first().isVisible().catch(() => false) : null;
console.log(JSON.stringify({ station, old: oldArg, seed, reached, taps, tapped, ms: Date.now() - t0,
  dwell: Object.fromEntries(Object.entries(vis).map(([k, v]) => [k, Math.round(v)])), storyWithChoices, errs: errs.length }));
await b.close();
