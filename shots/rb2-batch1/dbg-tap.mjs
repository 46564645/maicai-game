import { chromium } from '@playwright/test';
const BASE = process.argv[2] ?? 'http://localhost:4173';
const GL_ARGS = ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const browser = await chromium.launch({ args: GL_ARGS });
const ctx = await browser.newContext({ viewport: { width: 667, height: 375 }, hasTouch: true, isMobile: true });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('pageerror:', String(e)));
page.on('console', (m) => console.log('console:', m.text().slice(0, 120)));
await page.addInitScript(() => { try { window.localStorage.setItem('maicai-lang', 'zh'); } catch {} });
await page.goto(`${BASE}/?board=3d&seed=1&fast=1&demo=1`);
await page.locator('[data-testid="action-primary"]').click();
await page.locator('[data-testid^="action-char-"]').first().click();
await page.locator('[data-testid="screen-game"]').waitFor({ state: 'attached' });
await page.waitForTimeout(3000);
// close guide
for (let i = 0; i < 3; i++) {
  const g = page.locator('[data-testid="card-guide"]');
  if (!(await g.count())) break;
  await g.locator('.popup-close').dispatchEvent('click').catch(() => {});
  await page.waitForTimeout(400);
}
// dismiss popups first (same as capture)
for (let i = 0; i < 6; i++) {
  if (!(await page.locator('.popup').count())) break;
  await page.locator('.popup [data-testid="action-primary"]').first().click().catch(() => {});
  await page.waitForTimeout(600);
}
// jump (bar auto-opens on ?demo=1 — only press d if absent)
if (!(await page.locator('[data-testid="demo-bar"]').count())) {
  await page.keyboard.press('d');
}
await page.locator('[data-testid="demo-bar"]').waitFor();
await page.locator('[data-testid="demo-station-4"]').dispatchEvent('click');
await page.locator('[data-testid="demo-jump"]').dispatchEvent('click');
await page.waitForTimeout(300);
await page.locator('[data-testid="demo-close"]').dispatchEvent('click').catch(() => {});
// wait panel
const t0 = Date.now();
while (Date.now() - t0 < 90000) {
  if (await page.locator('[data-testid="panel-bus"]').count()) break;
  if (!(await page.locator('.popup').count())) {
    const enter = page.locator('.board-enter, [data-testid="action-primary"]').first();
    if (await enter.count()) await enter.dispatchEvent('click').catch(() => {});
  }
  await page.waitForTimeout(300);
}
console.log('panel open');
const dump = async (tag) => {
  console.log(tag, await page.evaluate(() => {
    const t = document.querySelector('[data-testid="action-ticket"]');
    return {
      ariaPressed: t?.getAttribute('aria-pressed'),
      disabled: t?.disabled,
      busMath: !!document.querySelector('.bus-math'),
      busActions: !!document.querySelector('.bus-actions'),
      primary: document.querySelector('[data-testid="action-primary"]')?.textContent?.trim(),
      coinFly: document.querySelectorAll('.coin-fly').length,
      sub: document.querySelector('.rb-tt-sub')?.textContent,
    };
  }));
};
await dump('before-tap');
await page.evaluate(() => {
  const t = document.querySelector('[data-testid="action-ticket"]');
  const w = t.closest('.hand-drag');
  window.__ev = [];
  for (const [el, name] of [[t, 'btn'], [w, 'wrap'], [document.body, 'body']]) {
    for (const type of ['pointerdown', 'pointerup', 'click', 'mousedown', 'mouseup']) {
      el.addEventListener(type, (e) => window.__ev.push(`${name}:${type}@${e.target.dataset?.testid || e.target.className}`), true);
    }
  }
});
await page.locator('[data-testid="action-ticket"]').click();
await page.waitForTimeout(1200);
console.log('events:', await page.evaluate(() => window.__ev));
await dump('after-tap');
// try dispatchEvent click for comparison
await page.locator('[data-testid="action-ticket"]').dispatchEvent('click');
await page.waitForTimeout(800);
await dump('after-dispatch');
await ctx.close();
await browser.close();
