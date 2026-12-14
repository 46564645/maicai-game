// R15 测试脚本（不进单测）。用法见 docs/ROBUSTNESS_R15.md；CHROME=浏览器路径 可选。
// 家长站故障演练：node chaos-run.mjs <scenario>
import { chromium } from '@playwright/test';
const sc = process.argv[2];
const MOCK = 'http://127.0.0.1:8125';
const modeFor = { ok: 'ok', '429': '429', '500': '500', garbage: 'garbage', empty: 'empty', nocontent: 'nocontent', long: 'long', timeout: 'timeout', slow: 'slow', inputLong: 'ok', inputEmoji: 'ok', double: 'slow', cap: 'ok' }[sc];
await fetch(`${MOCK}/mode?m=${modeFor}`);
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
const page = await b.newPage({ viewport: { width: 1280, height: 800 } });
const errs = []; page.on('pageerror', (e) => errs.push(String(e).slice(0, 160)));
await page.addInitScript(() => { localStorage.setItem('maicai-lang', 'zh'); localStorage.setItem('maicai-parent-mode', 'type'); });
await page.goto('http://127.0.0.1:4184/?demo=1&fast=1&seed=3');
await page.waitForFunction(() => !document.getElementById('app-splash'), null, { timeout: 120000 });
await page.waitForTimeout(1500); await page.keyboard.press('1'); await page.waitForTimeout(3000);
await page.mouse.click(5, 5); await page.keyboard.press('Escape');
if (!(await page.getByTestId('demo-bar').isVisible())) { await page.keyboard.press('d'); await page.waitForTimeout(400); }
await page.getByTestId('demo-station-6').click(); await page.getByTestId('demo-jump').click(); await page.waitForTimeout(400);
if (await page.getByTestId('demo-bar').isVisible()) await page.getByTestId('demo-close').click().catch(() => {});
for (let k = 0; k < 20; k++) { if (await page.locator('.parent-hero').first().isVisible().catch(() => false)) break; const e = page.locator('.board-enter'); if (await e.isVisible().catch(() => false)) await e.click({ force: true }).catch(() => {}); await page.waitForTimeout(1000); }
for (let i = 0; i < 3; i++) { const c = page.locator('[data-testid="card-guide"] .popup-close').first(); if (await c.isVisible().catch(() => false)) await c.click(); await page.waitForTimeout(300); }
if (!(await page.getByTestId('parent-chat').isVisible().catch(() => false))) { await page.locator('[data-testid="action-primary"]').first().click(); await page.waitForTimeout(800); }
const coins0 = await page.evaluate(() => document.querySelector('.popup .coin-pill, .popup [class*="coin"]')?.textContent?.trim());
const ai = () => page.locator('[data-testid="parent-chat"] .chat-bubble--ai:not(.chat-bubble--thinking)').count();
const offline = () => page.locator('.panel-subtitle', { hasText: '/4' }).first().isVisible().catch(() => false);
const say = async (t) => { await page.getByTestId('parent-text-input').fill(t); await page.getByTestId('action-parent-text').click(); };
const t0 = Date.now();
let outcome = 'none';
const first = sc === 'inputLong' ? '我'.repeat(600) : sc === 'inputEmoji' ? '🙂🙂🐶🍅🍅' : '我今天看到一只小狗';
const n0 = await ai();
if (sc === 'double') { await page.getByTestId('parent-text-input').fill(first); const btn = page.getByTestId('action-parent-text'); await btn.click(); await btn.click({ force: true }).catch(() => {}); await page.keyboard.press('Enter').catch(() => {}); }
else await say(first);
while (Date.now() - t0 < 45000) {
  if (await offline()) { outcome = 'offline-fallback'; break; }
  if ((await ai()) > n0) { outcome = 'live-reply'; break; }
  await page.waitForTimeout(250);
}
const ms = Date.now() - t0;
const lastAi = await page.locator('[data-testid="parent-chat"] .chat-bubble--ai').last().innerText().catch(() => '');
let rounds = 1;
// 能不能把这一站走完
if (outcome === 'live-reply' && sc === 'cap') {
  for (let i = 0; i < 12; i++) { if (!(await page.getByTestId('parent-text-input').isVisible().catch(() => false))) break; const n = await ai(); await say('今天天气好好'); rounds++; await page.waitForFunction((n) => document.querySelectorAll('[data-testid="parent-chat"] .chat-bubble--ai:not(.chat-bubble--thinking)').length > n || !document.querySelector('[data-testid="parent-chat"]'), n, { timeout: 30000 }).catch(() => {}); await page.waitForTimeout(400); }
} else if (outcome === 'live-reply') {
  await say('我想买番茄，要两个币'); await page.getByTestId('parent-hangup').waitFor({ state: 'visible', timeout: 30000 }).catch(() => {}); await page.waitForTimeout(500);
  const hv = await page.getByTestId('parent-hangup').isVisible().catch(() => false);
  await page.getByTestId('parent-hangup').click({ timeout: 20000 }).catch(() => {});
  console.log('hangup visible:', hv);
}
if (await offline().catch(() => false)) {
  for (const t of ['两个币', '我想买番茄', '钱用来买菜', '下次先买菜']) { if (!(await page.getByTestId('parent-text-input').isVisible().catch(() => false))) break; await say(t); await page.waitForTimeout(1200); const settle = page.getByRole('button', { name: '就这样', exact: true }).first(); if (await settle.isVisible().catch(() => false)) { await settle.click(); break; } }
}
const closed = await page.waitForFunction(() => !document.querySelector('.parent-hero'), null, { timeout: 30000 }).then(() => true).catch(() => false);
await page.screenshot({ path: './test-results/chaos-' + sc + '.png' });
const requests = Number(await (await fetch(`${MOCK}/count`)).text());
console.log(JSON.stringify({ sc, outcome, ms, lastAiLen: lastAi.length, lastAi: lastAi.slice(0, 40), rounds, stationFinished: closed, requests, errs }));
await b.close();
