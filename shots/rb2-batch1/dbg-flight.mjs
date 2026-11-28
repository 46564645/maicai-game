/** dbg-flight.mjs —— 667x375 实测金币飞行轨迹（页内轮询，不吃 CDP 往返） */
import { chromium } from '@playwright/test';

const BASE = 'http://localhost:4173';
const GL_ARGS = ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const jsClick = (page, sel) => page.evaluate((s) => document.querySelector(s)?.click(), sel);

async function closeGuide(page) {
  for (let i = 0; i < 3; i++) {
    const guide = page.locator('[data-testid="card-guide"]');
    if ((await guide.count()) === 0) return;
    await guide.locator('.popup-close').dispatchEvent('click').catch(() => {});
    await page.waitForTimeout(400);
  }
}
async function closeDemo(page) {
  if ((await page.locator('[data-testid="demo-bar"]').count()) > 0) {
    await jsClick(page, '[data-testid="demo-close"]');
    await page.waitForTimeout(250);
  }
}
async function openDemo(page, readySel) {
  for (let i = 0; i < 20; i++) {
    if ((await page.locator(readySel).count()) > 0) return;
    if ((await page.locator('[data-testid="demo-bar"]').count()) === 0) {
      await page.keyboard.press('d').catch(() => {});
    }
    await page.waitForTimeout(400);
  }
  await page.locator(readySel).waitFor({ timeout: 10_000 });
}
async function waitPanel(page, testid, timeoutMs = 90_000) {
  const panel = page.locator(`[data-testid="${testid}"]`);
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    await closeGuide(page);
    if ((await panel.count()) > 0) return;
    if ((await page.locator('.popup').count()) === 0) {
      const enter = page.locator('.board-enter, [data-testid="action-primary"]').first();
      if ((await enter.count()) > 0) await enter.dispatchEvent('click').catch(() => {});
    }
    await page.waitForTimeout(300);
  }
  if ((await panel.count()) === 0) throw new Error(`${testid} never opened`);
}
async function jumpToBus(page) {
  await closeGuide(page);
  for (let i = 0; i < 6; i++) {
    if ((await page.locator('.popup').count()) === 0) break;
    await page.locator('.popup [data-testid="action-primary"]').first().click().catch(() => {});
    await page.waitForTimeout(600);
  }
  await openDemo(page, '[data-testid="demo-jump"]');
  await jsClick(page, '[data-testid="demo-station-4"]');
  await jsClick(page, '[data-testid="demo-jump"]');
  await page.waitForTimeout(300);
  await closeDemo(page);
  await waitPanel(page, 'panel-bus');
}

const browser = await chromium.launch({ args: GL_ARGS });
const ctx = await browser.newContext({ viewport: { width: 667, height: 375 }, hasTouch: true, isMobile: true });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('pageerror:', String(e)));
await page.addInitScript(() => {
  try {
    window.localStorage.setItem('maicai-lang', 'zh');
  } catch {}
});
await page.goto(`${BASE}/?board=3d&seed=1&fast=1&demo=1`);
await page.locator('[data-testid="action-primary"]').click();
await page.locator('[data-testid^="action-char-"]').first().click();
await page.locator('[data-testid="screen-game"]').waitFor({ state: 'attached' });
await page.waitForTimeout(3000);
await closeGuide(page);
await jumpToBus(page);
console.log('at bus panel');

// 页内 40ms 轮询（不花 CDP 往返），先埋好再点票
await page.evaluate(() => {
  window.__fly = [];
  const t0 = performance.now();
  const iv = setInterval(() => {
    for (const el of document.querySelectorAll('.coin-fly')) {
      const r = el.getBoundingClientRect();
      window.__fly.push({
        t: Math.round(performance.now() - t0),
        x: +r.x.toFixed(1),
        y: +r.y.toFixed(1),
        w: +r.width.toFixed(1),
        h: +r.height.toFixed(1),
        dx: el.style.getPropertyValue('--fly-dx'),
        dy: el.style.getPropertyValue('--fly-dy'),
        tr: getComputedStyle(el).transform,
      });
    }
    if (performance.now() - t0 > 3000) clearInterval(iv);
  }, 40);
  window.__wallets = [
    ...document.querySelectorAll('.me-coins, .phone-quick > .phone-fab:not(.phone-fab--help)'),
  ].map((e) => ({ cls: e.className, r: e.getBoundingClientRect().toJSON() }));
  const t = document.querySelector('.rb-tt-btn');
  window.__from = t ? t.getBoundingClientRect().toJSON() : null;
});
await page.locator('[data-testid="action-ticket"]').click();
await page.waitForTimeout(3200);
const out = await page.evaluate(() => ({
  fly: window.__fly,
  wallets: window.__wallets,
  from: window.__from,
}));
console.log('ticket rect:', JSON.stringify(out.from));
console.log('wallet candidates:', JSON.stringify(out.wallets));
console.log('n samples:', out.fly.length);
for (const s of out.fly.slice(0, 30)) console.log(JSON.stringify(s));
if (out.fly.length) {
  const xs = out.fly.map((s) => s.x);
  const ys = out.fly.map((s) => s.y);
  const xr = out.fly.map((s) => s.x + s.w);
  const yb = out.fly.map((s) => s.y + s.h);
  console.log(
    `union bounds x[${Math.min(...xs)}..${Math.max(...xr)}] y[${Math.min(...ys)}..${Math.max(...yb)}]`,
  );
}
await browser.close();
