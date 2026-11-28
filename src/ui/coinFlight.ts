/**
 * coinFlight.ts —— 金币飞行瞬时演出（RB2 车票两步流）。
 * 付车费时 1–2 枚金币点从车票飞进钱包位（Magnet 飞行系统同款形态：
 * fixed 克隆 + --fly-dx/--fly-dy 位移、--ease-spring 曲线、落定缩淡），
 * 撤回付款时原路飞回车票。钱包位与 hudNudge 同口径：桌面 .me-coins，
 * 手机横屏左下钱包圆钮——取第一个「占屏」的命中元素当落点。
 * reduced-motion 下整段跳过：调用方直接落数即可。
 * 每枚错峰 80ms、单枚 460ms：n≤3 时总耗时 ≤1s，且全程不阻塞输入。
 */
const COIN_MS = 460;
const STAGGER_MS = 80;
const MAX_COINS = 6; // 超出数量不再一币一点，仍错峰画满 6 枚示意

function walletEl(): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  const els = document.querySelectorAll<HTMLElement>(
    '.me-coins, .phone-quick > .phone-fab:not(.phone-fab--help)',
  );
  for (const el of els) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return el; // 跳过另一布局里 display:none 的同名位
  }
  return null;
}

export function flyCoins(opts: {
  from: HTMLElement | null;
  /** 正的币数：从 from 飞进钱包（付款）；负的：从钱包飞回 from（撤回） */
  coins: number;
}): void {
  const { from, coins } = opts;
  if (typeof document === 'undefined' || coins === 0) return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true) return;

  const wallet = walletEl();
  const other = coins > 0 ? wallet : from;
  const startEl = coins > 0 ? from : wallet;
  const a = startEl?.getBoundingClientRect();
  const b = other?.getBoundingClientRect();
  if (!a || !b || a.width === 0 || b.width === 0) return;

  const sx = a.x + a.width / 2;
  const sy = a.y + a.height / 2;
  const dx = b.x + b.width / 2 - sx;
  const dy = b.y + b.height / 2 - sy;
  const n = Math.min(Math.abs(coins), MAX_COINS);

  for (let i = 0; i < n; i++) {
    const el = document.createElement('i');
    el.className = 'coin-fly';
    el.setAttribute('aria-hidden', 'true');
    // 多枚时起点轻微散开，别完全叠成一坨
    const jx = n > 1 ? (i - (n - 1) / 2) * 10 : 0;
    el.style.left = `${(sx + jx).toFixed(1)}px`;
    el.style.top = `${(sy + (i % 2) * 6).toFixed(1)}px`;
    el.style.setProperty('--fly-dx', `${(dx - jx).toFixed(1)}px`);
    el.style.setProperty('--fly-dy', `${(dy - (i % 2) * 6).toFixed(1)}px`);
    el.style.animationDelay = `${i * STAGGER_MS}ms`;
    document.body.appendChild(el);
    const ms = COIN_MS + i * STAGGER_MS + 120;
    window.setTimeout(() => el.remove(), ms);
  }
}
