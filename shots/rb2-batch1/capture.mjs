/**
 * rb2-batch1 capture.mjs —— RB2 第一批（车票两步流）五视口证据截图。
 * Usage: node shots/rb2-batch1/capture.mjs <http://localhost:PORT> <before|after> [onlyWxH]
 * 前置：对 dist 构建跑 python http.server（BEFORE=.rb2-wt-before/dist, AFTER=dist）。
 * 输出：shots/rb2-batch1/<tag>/bus-S<1..4>-<WxH>.png（+辅助帧 bus-S3-tap / bus-S2-flight）。
 * demo 条只用来跳站——每张交付帧前断言 demo-bar 不在 DOM。
 * 等弹窗 opacity 到 1 + 余量再拍，不收半淡入帧。
 */
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = process.argv[2] ?? 'http://localhost:4173';
const TAG = process.argv[3] ?? 'after';
const ONLY = process.argv[4] ?? '';
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), TAG);
fs.mkdirSync(OUT, { recursive: true });

const SIZES = [
  { name: '667x375', w: 667, h: 375, phone: true },
  { name: '874x402', w: 874, h: 402, phone: true },
  { name: '1024x768', w: 1024, h: 768, phone: false },
  { name: '1280x800', w: 1280, h: 800, phone: false },
  { name: '1440x900', w: 1440, h: 900, phone: false },
];
const GL_ARGS = [
  '--no-sandbox',
  '--use-gl=angle',
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
];

async function shot(page, name) {
  // 交付帧绝不出 demo 条
  const demo = await page.locator('[data-testid="demo-bar"]').count();
  if (demo > 0) throw new Error(`demo-bar visible in frame ${name}`);
  const cdp = await page.context().newCDPSession(page);
  const res = await cdp.send('Page.captureScreenshot', { format: 'png', fromSurface: false });
  fs.writeFileSync(path.join(OUT, name), Buffer.from(res.data, 'base64'));
  console.log(`  shot ${name}`);
}

/** 弹窗入场 opacity 收到 1 再回（+余量留给标题逐字/弹簧） */
async function waitSettled(page, extraMs = 350) {
  await page
    .waitForFunction(
      () => {
        const p = document.querySelector('.popup');
        if (!p) return true; // 没有弹窗也算稳
        return Number(getComputedStyle(p).opacity) >= 0.999;
      },
      { timeout: 15_000 },
    )
    .catch(() => console.log('  warn: popup opacity never reached 1'));
  await page.waitForTimeout(extraMs);
}

async function railTop(page, isPhone) {
  if (!isPhone) return;
  await page.evaluate(() => {
    const rail = document.querySelector('.phone-rail');
    if (rail) rail.scrollTop = 0;
  });
  await page.waitForTimeout(300);
}

/** 大视口软渲把主线程吃满时 Playwright 注入轮询会饿死——demo 条 chip
    一律走页面内 .click()（React onClick 照收），绕开 locator 解析 */
const jsClick = (page, sel) =>
  page.evaluate((s) => document.querySelector(s)?.click(), sel);

async function closeDemo(page) {
  if ((await page.locator('[data-testid="demo-bar"]').count()) > 0) {
    await jsClick(page, '[data-testid="demo-close"]');
    await page.waitForTimeout(250);
  }
  if ((await page.locator('[data-testid="demo-bar"]').count()) > 0) {
    await page.keyboard.press('d');
    await page.waitForTimeout(250);
  }
}

/** 开 demo 条并等到指定 chip 真挂上（条会在阶段切换瞬间闪卸，直接等子项最稳） */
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

/** 开局只弹一次的新手指南（card-guide）：关不掉后续点击全被它截胡 */
async function closeGuide(page) {
  for (let i = 0; i < 3; i++) {
    const guide = page.locator('[data-testid="card-guide"]');
    if ((await guide.count()) === 0) return;
    await guide.locator('.popup-close').dispatchEvent('click').catch(() => {});
    await page.waitForTimeout(400);
  }
}

/** 等到某弹窗出现；期间板上有「进入这一站」就点 */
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

/** demo 跳公交站（第 1 圈站 4）：开条→点站 4→跳→关条→等弹窗 */
async function jumpToBus(page) {
  await closeGuide(page);
  // 未决弹窗会挡视线：先把开着的弹窗一路收掉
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

/** demo 「花光零钱」→ 落在公交站且币 < 车费（S3 用） */
async function spendAllToBus(page) {
  await closeGuide(page);
  for (let i = 0; i < 6; i++) {
    if ((await page.locator('.popup').count()) === 0) break;
    await page.locator('.popup [data-testid="action-primary"]').first().click().catch(() => {});
    await page.waitForTimeout(600);
  }
  await openDemo(page, '[data-testid="demo-spend-all"]');
  await jsClick(page, '[data-testid="demo-spend-all"]');
  await page.waitForTimeout(400);
  await closeDemo(page);
  await waitPanel(page, 'panel-bus');
}

async function boot(page) {
  await page.goto(`${BASE}/?board=3d&seed=1&fast=1&demo=1`);
  await page.locator('[data-testid="action-primary"]').click();
  await page.locator('[data-testid^="action-char-"]').first().click();
  await page.locator('[data-testid="screen-game"]').waitFor({ state: 'attached' });
  await page.locator('canvas').waitFor({ timeout: 30_000 }).catch(() => null);
  await page.waitForTimeout(3000);
  await closeGuide(page);
}

const browser = await chromium.launch({ args: GL_ARGS });
for (const size of SIZES) {
  if (ONLY && size.name !== ONLY) continue;
  console.log(`===== ${TAG} ${size.name} =====`);
  const ctx = await browser.newContext(
    size.phone
      ? { viewport: { width: size.w, height: size.h }, hasTouch: true, isMobile: true }
      : { viewport: { width: size.w, height: size.h } },
  );
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('  pageerror:', String(e)));
  await page.addInitScript(() => {
    try {
      window.localStorage.setItem('maicai-lang', 'zh');
    } catch {
      /* ignore */
    }
  });
  await boot(page);

  /* —— S1 未付：弹窗开、整票、付款钮可见 —— */
  await jumpToBus(page);
  await railTop(page, size.phone);
  await waitSettled(page);
  await shot(page, `bus-S1-${size.name}.png`);

  /* —— S2 —— */
  if (TAG === 'after') {
    // 点车票付款 → 撕票根 + 金币飞 + 算式行 + 上车/撤回钮
    await page.locator('[data-testid="action-ticket"]').click();
    await page.locator('.bus-math').waitFor({ timeout: 10_000 });
    // 等金币飞完 + 票根弹簧停 + 防连点窗过期
    await page
      .waitForFunction(() => document.querySelectorAll('.coin-fly').length === 0, {
        timeout: 5_000,
      })
      .catch(() => {});
    await waitSettled(page, 600);
    if (size.phone) {
      // 手机竖轨放不下整个 S2：上半帧交给 S2top，交付帧滚到算式行
      await railTop(page, size.phone);
      await shot(page, `bus-S2top-${size.name}.png`);
      await page.evaluate(() =>
        document.querySelector('.bus-math')?.scrollIntoView({ block: 'end' }),
      );
      await page.waitForTimeout(300);
    }
    await shot(page, `bus-S2-${size.name}.png`);
  } else {
    // BEFORE：付款即过站——拍付款后的推进态
    await page.locator('.popup [data-testid="action-primary"]').first().click();
    await page
      .waitForFunction(() => document.querySelectorAll('.popup').length === 0, {
        timeout: 15_000,
      })
      .catch(() => {});
    await page.waitForTimeout(1500); // bot 们走完公交站
    await shot(page, `bus-S2-${size.name}.png`);
  }

  /* —— S4 上车/推进完成 —— */
  if (TAG === 'after') {
    await page.locator('.bus-actions [data-testid="action-primary"]').click();
    await page
      .waitForFunction(() => document.querySelectorAll('.popup').length === 0, {
        timeout: 15_000,
      })
      .catch(() => {});
    await page.waitForTimeout(1500);
    await shot(page, `bus-S4-${size.name}.png`);
  } else {
    // BEFORE 推进态同上（S2 已是过站后），再稳一拍拍同名位
    await page.waitForTimeout(1500);
    await shot(page, `bus-S4-${size.name}.png`);
  }

  /* —— S3 钱不够：花光零钱再回公交站 —— */
  await spendAllToBus(page);
  await railTop(page, size.phone);
  await waitSettled(page);
  const s3info = await page.evaluate(() => {
    const sub = document.querySelector('.rb-tt-sub');
    const door = document.querySelector('[data-testid="action-primary"]');
    const coins = document.querySelector('.me-coins, .phone-fab:not(.phone-fab--help)');
    return {
      sub: sub?.textContent?.trim() ?? null,
      door: door?.textContent?.trim() ?? null,
      coins: coins?.textContent?.trim() ?? null,
    };
  });
  console.log(`  S3 state: sub=${JSON.stringify(s3info.sub)} door=${JSON.stringify(s3info.door)} coins=${JSON.stringify(s3info.coins)}`);
  await shot(page, `bus-S3-${size.name}.png`);
  // 点一下车票：AFTER = warn 光晕柔脉冲；BEFORE = 180ms 横摇+红闪（尽力抓帧）
  await page.locator('[data-testid="action-ticket"]').dispatchEvent('click').catch(() => {});
  await page.waitForTimeout(90);
  await shot(page, `bus-S3-tap-${size.name}.png`).catch(() => {});

  await ctx.close();
}
await browser.close();
console.log('done');
