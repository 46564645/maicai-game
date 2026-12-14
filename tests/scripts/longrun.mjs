// R15 测试脚本（不进单测）。用法见 docs/ROBUSTNESS_R15.md；CHROME=浏览器路径 可选。
// 长时间运行：连续开 N 局（再玩一局），每局跑几个站，记录内存、画布数、报错
import { chromium } from '@playwright/test';
const N = Number(process.argv[2] || 10);
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-precise-memory-info','--js-flags=--expose-gc'] });
const page = await b.newPage({ viewport: { width: 1280, height: 800 } });
const errs = []; page.on('pageerror', (e) => errs.push(String(e).slice(0, 160)));
let consoleErr = 0; page.on('console', (m) => { if (m.type() === 'error') consoleErr++; });
await page.goto('http://127.0.0.1:4180/?demo=1&fast=1');
await page.waitForFunction(() => !document.getElementById('app-splash'), null, { timeout: 120000 });
const rows = [];
const openBar = async () => { if (!(await page.getByTestId('demo-bar').isVisible())) { await page.keyboard.press('d'); await page.waitForTimeout(300); } };
const closeBar = async () => { if (await page.getByTestId('demo-bar').isVisible()) await page.getByTestId('demo-close').click().catch(() => {}); };
for (let g = 0; g < N; g++) {
  await page.waitForTimeout(1200);
  if (await page.getByTestId('screen-characters').isVisible().catch(() => false)) { await page.keyboard.press(String((g % 4) + 1)); await page.waitForTimeout(2500); }
  await page.mouse.click(5, 5);
  for (const st of [5, 1, 4]) {
    await openBar(); await page.getByTestId(`demo-station-${st}`).click(); await page.getByTestId('demo-jump').click(); await page.waitForTimeout(300); await closeBar();
    const enter = page.locator('.board-enter'); if (await enter.isVisible({ timeout: 15000 }).catch(() => false)) await enter.click().catch(() => {});
    for (let i = 0; i < 3; i++) { const c = page.locator('[data-testid="card-guide"] .popup-close').first(); if (await c.isVisible().catch(() => false)) await c.click().catch(() => {}); await page.waitForTimeout(200); }
    await page.waitForTimeout(4500);
    const p = page.locator('[data-testid="action-primary"]:not([disabled])').first(); if (await p.isVisible().catch(() => false)) await p.click().catch(() => {});
    await page.waitForTimeout(800);
  }
  const m = await page.evaluate(() => { try { window.gc?.(); } catch {} return { heapMB: Math.round((performance.memory?.usedJSHeapSize ?? 0) / 1048576), canvases: document.querySelectorAll('canvas').length, nodes: document.getElementsByTagName('*').length, seed: document.querySelector('.build-stamp')?.textContent ?? '' }; });
  rows.push({ game: g + 1, ...m, pageErrors: errs.length, consoleErrors: consoleErr });
  console.log(JSON.stringify(rows.at(-1)));
  await openBar(); await page.getByTestId('demo-restart').click(); await page.waitForTimeout(300); await closeBar();
}
console.log('ERRS', JSON.stringify(errs.slice(0, 5)));
await b.close();
