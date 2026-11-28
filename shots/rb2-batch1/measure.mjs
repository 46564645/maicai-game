/**
 * rb2-batch1 measure.mjs —— RB2 第一批实测数（DOM/computed + 截图环带采样）。
 * Usage: node shots/rb2-batch1/measure.mjs <baseAfter> [baseBefore]
 * 输出：控制台表格 + shots/rb2-batch1/measurements.json
 *
 * 量什么（评审 §7 第一批 1/4/5/6 条）：
 *  - S2：上车钮高、撤回钮高（≥48px）；.bus-math 字号（≥18px）+ 前景/有效底
 *    对比度（≥4.5:1；有效底 = 浮丸半透明底 over 截图环带实测像素——同
 *    probe-e1-contrast.mjs 口径）；.bus-math-left 附注字号。
 *  - S3：票副行「🪙 币不够了」字号 + 前景（80% 墨）over 票身底（--card-warm）
 *    对比度（≥4.5:1）；BEFORE 同位也量作对照。
 *  - 667x375：金币飞行视口内含——飞行期间 ~30ms 轮询每个 .coin-fly 的
 *    bounding box，并拍一帧途中图（bus-S2-flight-667x375.png）。
 *  - prefers-reduced-motion（reduce 模拟）：付款全程无 .coin-fly，
 *    算式行与新余额立即出现。桌面 1280x800 + 手机 667x375 各跑一遍。
 */
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE_AFTER = process.argv[2] ?? 'http://localhost:4173';
const BASE_BEFORE = process.argv[3] ?? 'http://localhost:4174';
const OUT = path.dirname(fileURLToPath(import.meta.url));
fs.mkdirSync(path.join(OUT, 'after'), { recursive: true });
const GL_ARGS = [
  '--no-sandbox',
  '--use-gl=angle',
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
];

/* ---------- 颜色工具（probe-e1-contrast.mjs 同口径） ---------- */
function parseColor(s) {
  if (!s) return null;
  s = s.trim();
  let m = s.match(/^rgba?\(([^)]+)\)$/);
  if (m) {
    const p = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
    if (p.length >= 3) return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  }
  m = s.match(/^color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+%?))?\)$/);
  if (m) {
    const a =
      m[4] === undefined
        ? 1
        : m[4].endsWith('%')
          ? Number(m[4].slice(0, -1)) / 100
          : Number(m[4]);
    return { r: Number(m[1]) * 255, g: Number(m[2]) * 255, b: Number(m[3]) * 255, a };
  }
  m = s.match(/^#([0-9a-f]{6})$/i);
  if (m) {
    const n = parseInt(m[1], 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255, a: 1 };
  }
  return null;
}
const over = (fg, bg) => ({
  r: fg.r * fg.a + bg.r * (1 - fg.a),
  g: fg.g * fg.a + bg.g * (1 - fg.a),
  b: fg.b * fg.a + bg.b * (1 - fg.a),
  a: 1,
});
function relLum({ r, g, b }) {
  const f = (v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
const contrast = (c1, c2) => {
  const [l1, l2] = [relLum(c1), relLum(c2)].sort((a, b) => b - a);
  return (l1 + 0.05) / (l2 + 0.05);
};
const fmtC = (c) =>
  c ? `rgb(${c.r.toFixed(0)},${c.g.toFixed(0)},${c.b.toFixed(0)}${c.a < 1 ? `,a=${c.a.toFixed(2)}` : ''})` : 'none';

/* ---------- 页面内工具 ---------- */
const STYLE_FN = (sel) => {
  const el = [...document.querySelectorAll(sel)].find((e) => {
    const r = e.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  });
  if (!el) return null;
  const cs = getComputedStyle(el);
  const r = el.getBoundingClientRect();
  return {
    sel,
    text: (el.textContent ?? '').trim().slice(0, 60),
    color: cs.color,
    bg: cs.backgroundColor,
    fontSize: cs.fontSize,
    fontWeight: cs.fontWeight,
    opacity: Number(cs.opacity),
    rect: { x: r.x, y: r.y, w: r.width, h: r.height },
  };
};

const RING_FN = async ({ b64, rect, vw, vh }) => {
  const img = new Image();
  await new Promise((res, rej) => {
    img.onload = res;
    img.onerror = rej;
    img.src = `data:image/png;base64,${b64}`;
  });
  const cv = document.createElement('canvas');
  cv.width = img.naturalWidth;
  cv.height = img.naturalHeight;
  const cx = cv.getContext('2d', { willReadFrequently: true });
  cx.drawImage(img, 0, 0);
  const sx = img.naturalWidth / vw;
  const sy = img.naturalHeight / vh;
  const lum = (r, g, b) => {
    const f = (v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const x0 = Math.max(0, Math.floor((rect.x - 16) * sx));
  const x1 = Math.min(cv.width - 1, Math.ceil((rect.x + rect.w + 16) * sx));
  const y0 = Math.max(0, Math.floor((rect.y - 16) * sy));
  const y1 = Math.min(cv.height - 1, Math.ceil((rect.y + rect.h + 16) * sy));
  const data = cx.getImageData(x0, y0, x1 - x0 + 1, y1 - y0 + 1).data;
  const pts = [];
  for (let y = y0; y <= y1; y += 2) {
    for (let x = x0; x <= x1; x += 2) {
      const inX = x >= (rect.x - 4) * sx && x <= (rect.x + rect.w + 4) * sx;
      const inY = y >= (rect.y - 4) * sy && y <= (rect.y + rect.h + 4) * sy;
      if (inX && inY) continue;
      const i = ((y - y0) * (x1 - x0 + 1) + (x - x0)) * 4;
      pts.push({ r: data[i], g: data[i + 1], b: data[i + 2], L: lum(data[i], data[i + 1], data[i + 2]) });
    }
  }
  if (!pts.length) return null;
  pts.sort((a, b) => a.L - b.L);
  return { p95: pts[Math.floor(pts.length * 0.95)], max: pts[pts.length - 1] };
};

async function screenshotB64(page) {
  const cdp = await page.context().newCDPSession(page);
  const res = await cdp.send('Page.captureScreenshot', { format: 'png', fromSurface: false });
  return res.data;
}

async function shotFile(page, name) {
  const cdp = await page.context().newCDPSession(page);
  const res = await cdp.send('Page.captureScreenshot', { format: 'png', fromSurface: false });
  fs.writeFileSync(path.join(OUT, 'after', name), Buffer.from(res.data, 'base64'));
  console.log(`  shot ${name}`);
}

/* ---------- 导航（同 capture.mjs） ---------- */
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
/** 大视口软渲把主线程吃满时 Playwright 注入轮询会饿死——demo 条 chip
    一律走页面内 .click()（React onClick 照收），绕开 locator 解析 */
const jsClick = (page, sel) =>
  page.evaluate((s) => document.querySelector(s)?.click(), sel);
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
async function waitSettled(page, extraMs = 350) {
  await page
    .waitForFunction(
      () => {
        const p = document.querySelector('.popup');
        if (!p) return true;
        return Number(getComputedStyle(p).opacity) >= 0.999;
      },
      { timeout: 15_000 },
    )
    .catch(() => console.log('  warn: popup opacity never reached 1'));
  await page.waitForTimeout(extraMs);
}
async function boot(page, base, reduced) {
  await page.goto(`${base}/?board=3d&seed=1&fast=1&demo=1`);
  await page.locator('[data-testid="action-primary"]').click();
  await page.locator('[data-testid^="action-char-"]').first().click();
  await page.locator('[data-testid="screen-game"]').waitFor({ state: 'attached' });
  await page.locator('canvas').waitFor({ timeout: 30_000 }).catch(() => null);
  await page.waitForTimeout(3000);
  await closeGuide(page);
}

const SIZES = [
  { name: '667x375', w: 667, h: 375, phone: true },
  { name: '874x402', w: 874, h: 402, phone: true },
  { name: '1024x768', w: 1024, h: 768, phone: false },
  { name: '1280x800', w: 1280, h: 800, phone: false },
  { name: '1440x900', w: 1440, h: 900, phone: false },
];

const results = { sizes: {}, flight667: null, reducedMotion: [], s3Before: null };

const browser = await chromium.launch({ args: GL_ARGS });
async function newPage(size, base, reduced = false) {
  const ctx = await browser.newContext({
    viewport: { width: size.w, height: size.h },
    ...(size.phone ? { hasTouch: true, isMobile: true } : {}),
    ...(reduced ? { reducedMotion: 'reduce' } : {}),
  });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('  pageerror:', String(e)));
  await page.addInitScript(() => {
    try {
      window.localStorage.setItem('maicai-lang', 'zh');
    } catch {
      /* ignore */
    }
  });
  await boot(page, base);
  return { ctx, page };
}

/* ---------- 每视口 AFTER 实测 ---------- */
for (const size of SIZES) {
  console.log(`===== after ${size.name} =====`);
  const { ctx, page } = await newPage(size, BASE_AFTER);
  await jumpToBus(page);
  await waitSettled(page);
  const s1 = {
    ticketBtn: await page.evaluate(STYLE_FN, '.rb-tt-btn'),
    doorBtn: await page.evaluate(STYLE_FN, '.popup [data-testid="action-primary"]'),
  };

  // 付款 → S2；667 同时轮询金币飞行盒（含起止时刻 → 总预算核对）
  const flight = {
    seen: 0,
    maxRight: 0,
    maxBottom: 0,
    minX: Infinity,
    minY: Infinity,
    shotTaken: false,
    firstSeenMs: null,
    lastSeenMs: null,
  };
  const pollFlight = size.name === '667x375';
  let pollTimer = null;
  const clickAt = { t: 0 };
  if (pollFlight) {
    pollTimer = setInterval(async () => {
      try {
        const boxes = await page.evaluate(() =>
          [...document.querySelectorAll('.coin-fly')].map((el) => {
            const r = el.getBoundingClientRect();
            return { x: r.x, y: r.y, w: r.width, h: r.height };
          }),
        );
        if (boxes.length) {
          const now = Date.now();
          if (flight.firstSeenMs === null) flight.firstSeenMs = now - clickAt.t;
          flight.lastSeenMs = now - clickAt.t;
        }
        for (const b of boxes) {
          flight.seen++;
          flight.minX = Math.min(flight.minX, b.x);
          flight.minY = Math.min(flight.minY, b.y);
          flight.maxRight = Math.max(flight.maxRight, b.x + b.w);
          flight.maxBottom = Math.max(flight.maxBottom, b.y + b.h);
        }
        if (boxes.length && !flight.shotTaken) {
          flight.shotTaken = true;
          await shotFile(page, 'bus-S2-flight-667x375.png');
        }
      } catch {
        /* page busy */
      }
    }, 30);
  }
  clickAt.t = Date.now();
  await page.locator('[data-testid="action-ticket"]').click();
  await page.locator('.bus-math').waitFor({ timeout: 10_000 });
  await page.waitForTimeout(900); // 飞行+弹簧收尾
  if (pollTimer) clearInterval(pollTimer);
  await waitSettled(page);
  if (size.phone) {
    // 手机竖轨折下：先把算式行滚进视口再量（环带采样要真像素）
    await page.evaluate(() =>
      document.querySelector('.bus-math')?.scrollIntoView({ block: 'end' }),
    );
    await page.waitForTimeout(300);
  }

  const s2 = {
    boardBtn: await page.evaluate(STYLE_FN, '.bus-actions [data-testid="action-primary"]'),
    undoBtn: await page.evaluate(STYLE_FN, '.bus-undo'),
    math: await page.evaluate(STYLE_FN, '.bus-math'),
    mathLeft: await page.evaluate(STYLE_FN, '.bus-math-left'),
    subHint: await page.evaluate(STYLE_FN, '.rb-tt-sub'),
  };
  // bus-math 对比度：浮丸 ownBg over 环带实测像素
  if (s2.math) {
    const b64 = await screenshotB64(page);
    const ring = await page.evaluate(RING_FN, { b64, rect: s2.math.rect, vw: size.w, vh: size.h });
    for (const [basis, px] of [['worst', ring?.max], ['p95', ring?.p95]]) {
      if (!px) continue;
      const ownBg = parseColor(s2.math.bg);
      const fg = parseColor(s2.math.color);
      let effBg = { r: px.r, g: px.g, b: px.b, a: 1 };
      if (ownBg && ownBg.a > 0) effBg = over(ownBg, effBg);
      s2[`mathContrast_${basis}`] = {
        ring: fmtC({ ...px, a: 1 }),
        effBg: fmtC(effBg),
        fg: fmtC(fg),
        contrast: Number(contrast(fg, effBg).toFixed(2)),
      };
    }
  }
  results.sizes[size.name] = { s1, s2, flight: pollFlight ? flight : undefined };
  if (pollFlight) results.flight667 = flight;

  /* —— S3 钱不够 —— */
  await spendAllToBus(page);
  await waitSettled(page);
  const sub = await page.evaluate(STYLE_FN, '.rb-tt-sub');
  const bodyBg = await page.evaluate(STYLE_FN, '.rb-tt-body');
  if (sub && bodyBg) {
    const fg = parseColor(sub.color);
    const bg = parseColor(bodyBg.bg);
    const effFg = fg && fg.a < 1 ? over(fg, bg) : fg;
    results.sizes[size.name].s3 = {
      sub,
      bodyBg: bodyBg.bg,
      effFg: fmtC(effFg),
      effBg: fmtC(bg),
      contrast: Number(contrast(effFg, bg).toFixed(2)),
    };
    console.log(`  S3 sub "${sub.text}" ${sub.fontSize} contrast=${results.sizes[size.name].s3.contrast}:1`);
  }
  await ctx.close();
}

/* ---------- BEFORE 对照：S3 副行 + S1 按钮高（1280x800 一处即可） ---------- */
{
  const size = SIZES[3];
  console.log(`===== before ${size.name}（对照） =====`);
  const { ctx, page } = await newPage(size, BASE_BEFORE);
  await jumpToBus(page);
  await waitSettled(page);
  const doorBtn = await page.evaluate(STYLE_FN, '.popup [data-testid="action-primary"]');
  await spendAllToBus(page);
  await waitSettled(page);
  const sub = await page.evaluate(STYLE_FN, '.rb-tt-sub');
  const bodyBg = await page.evaluate(STYLE_FN, '.rb-tt-body');
  if (sub && bodyBg) {
    const fg = parseColor(sub.color);
    const bg = parseColor(bodyBg.bg);
    const effFg = fg && fg.a < 1 ? over(fg, bg) : fg;
    results.s3Before = {
      doorBtn,
      sub,
      effFg: fmtC(effFg),
      effBg: fmtC(bg),
      contrast: Number(contrast(effFg, bg).toFixed(2)),
    };
    console.log(`  BEFORE S3 sub "${sub.text}" ${sub.fontSize} contrast=${results.s3Before.contrast}:1`);
  }
  await ctx.close();
}

/* ---------- reduced-motion：无飞行 + 算式/余额即显 ---------- */
for (const size of [SIZES[0], SIZES[3]]) {
  console.log(`===== reduced-motion ${size.name} =====`);
  const { ctx, page } = await newPage(size, BASE_AFTER, true);
  await jumpToBus(page);
  await waitSettled(page);
  // 监控付款后 ~1s 内是否出现 .coin-fly
  let flySeen = 0;
  const t0 = Date.now();
  const poll = setInterval(async () => {
    flySeen = Math.max(
      flySeen,
      await page.evaluate(() => document.querySelectorAll('.coin-fly').length).catch(() => 0),
    );
  }, 25);
  await page.locator('[data-testid="action-ticket"]').click();
  const mathAt = await page
    .waitForFunction(() => !!document.querySelector('.bus-math'), { timeout: 5_000 })
    .then(() => Date.now() - t0)
    .catch(() => -1);
  await page.waitForTimeout(1000);
  clearInterval(poll);
  const balance = await page.evaluate(() => {
    const el = document.querySelector(
      '.me-coins, .phone-quick > .phone-fab:not(.phone-fab--help)',
    );
    return el?.getAttribute('aria-label') ?? el?.textContent?.trim() ?? null;
  });
  const mathText = await page.evaluate(() => document.querySelector('.bus-math')?.textContent?.trim() ?? null);
  results.reducedMotion.push({
    size: size.name,
    flySeen,
    mathAtMs: mathAt,
    mathText,
    balance,
  });
  console.log(`  flySeen=${flySeen} mathAt=${mathAt}ms math="${mathText}" balance=${JSON.stringify(balance)}`);
  await ctx.close();
}

/* ---------- 帧率（评审 #13：页面置前 + 4x CPU 降速各一组） ----------
   口径：headless Chromium + SwiftShader（软渲），页面 bringToFront 前置；
   rAF 计数 2s 窗口，落在「点车票付款 → 撕票+金币飞行」动画段内。 */
results.fps = [];
for (const throttle of [1, 4]) {
  const size = SIZES[3];
  console.log(`===== rAF ${size.name} throttle=${throttle}x =====`);
  const { ctx, page } = await newPage(size, BASE_AFTER);
  await page.bringToFront();
  const cdp = await page.context().newCDPSession(page);
  if (throttle > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle });
  await jumpToBus(page);
  await waitSettled(page);
  await page.locator('[data-testid="action-ticket"]').click();
  const fps = await page.evaluate(
    () =>
      new Promise((res) => {
        const t0 = performance.now();
        let n = 0;
        const tick = () => {
          n++;
          if (performance.now() - t0 < 2000) requestAnimationFrame(tick);
          else res({ frames: n, ms: performance.now() - t0 });
        };
        requestAnimationFrame(tick);
      }),
  );
  results.fps.push({ size: size.name, throttle, ...fps, fps: Number((fps.frames / (fps.ms / 1000)).toFixed(1)) });
  console.log(`  throttle=${throttle}x frames=${fps.frames}/${fps.ms.toFixed(0)}ms → ${(fps.frames / (fps.ms / 1000)).toFixed(1)}fps`);
  await ctx.close();
}

await browser.close();
fs.writeFileSync(path.join(OUT, 'measurements.json'), JSON.stringify(results, null, 2));
console.log('\nwrote measurements.json');

/* ---------- 汇总表 ---------- */
console.log('\n===== 汇总 =====');
for (const [name, r] of Object.entries(results.sizes)) {
  const u = r.s2.undoBtn?.rect.h;
  const b = r.s2.boardBtn?.rect.h;
  const t = r.s1.ticketBtn?.rect.h;
  const d = r.s1.doorBtn?.rect.h;
  console.log(
    `${name}: ticket=${t?.toFixed(1)}px door(S1)=${d?.toFixed(1)}px board=${b?.toFixed(1)}px undo=${u?.toFixed(1)}px | math=${r.s2.math?.fontSize} ${r.s2.math?.text?.slice(0, 24)} contrast worst=${r.s2.mathContrast_worst?.contrast}:1 p95=${r.s2.mathContrast_p95?.contrast}:1 | left=${r.s2.mathLeft?.fontSize} | s3sub=${r.s3?.contrast}:1`,
  );
}
if (results.flight667) {
  const f = results.flight667;
  console.log(
    `flight@667x375: seen=${f.seen} bounds x[${f.minX.toFixed(0)}..${f.maxRight.toFixed(0)}] y[${f.minY.toFixed(0)}..${f.maxBottom.toFixed(0)}] in=${f.minX >= 0 && f.minY >= 0 && f.maxRight <= 667 && f.maxBottom <= 375}`,
  );
}
