/**
 * shoot-flow.mjs —— 验收截图 + 启动计时（性能/动效/UI 优化轮）。
 *   node scripts/shoot-flow.mjs <url> <outPrefix> [mbps]
 * 依次截：缓冲页 → 标题 → 选角 → 进棋盘 → 若干站；mbps 给定时用 CDP 限速，
 * 打印「缓冲页收起耗时」（#app-splash 从 DOM 移除的时刻）。
 */
import { chromium } from '@playwright/test';
const [url, out, mbps] = process.argv.slice(2);
const browser = await chromium.launch({
  executablePath: '/usr/bin/google-chrome',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
if (mbps) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false, latency: 40,
    downloadThroughput: (Number(mbps) * 1e6) / 8, uploadThroughput: 1e6,
  });
}
const t0 = Date.now();
await page.goto(url + (url.includes('?') ? '&' : '?') + 'seed=3');
await page.waitForTimeout(400);
await page.screenshot({ path: `${out}-0-splash.png` });
await page.waitForFunction(() => !document.getElementById('app-splash'), null, { timeout: 120000 });
const splashMs = Date.now() - t0;
await page.waitForTimeout(900);
await page.screenshot({ path: `${out}-1-intro.png` });
const clickText = async (re) => {
  const b = page.getByRole('button', { name: re }).first();
  await b.click({ timeout: 8000 });
};
await clickText(/start|开始/i);
await page.waitForTimeout(1200);
await page.screenshot({ path: `${out}-2-choose.png` });
// 选第一个角色
const pick = page.locator('[data-testid^="choose-"], .char-card, [data-testid="character-option"]').first();
if (await pick.count()) await pick.click(); else await page.keyboard.press('1');
await page.waitForTimeout(600);
const confirm = page.locator('[data-testid="action-primary"]:not([disabled])').first();
if (await confirm.count()) await confirm.click().catch(() => {});
const tBoard = Date.now();
await page.waitForTimeout(3500);
await page.screenshot({ path: `${out}-3-board.png` });
// 关掉新手指南，推进几步
for (let i = 0; i < 4; i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(150); }
for (let step = 0; step < 6; step++) {
  const p = page.locator('[data-testid="action-primary"]:not([disabled])').first();
  if (await p.count()) await p.click({ timeout: 3000 }).catch(() => {});
  await page.waitForTimeout(1600);
  await page.screenshot({ path: `${out}-4-step${step}.png` });
}
console.log(JSON.stringify({ splashMs, errors: errors.slice(0, 5) }));
await browser.close();
