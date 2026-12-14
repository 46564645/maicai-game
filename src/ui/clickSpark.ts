/**
 * clickSpark.ts —— R13：全局点按火花（React Bits「Click Spark」的裁剪改写，
 * MIT + Commons Clause，署名见 THIRD_PARTY_NOTICES.md）。
 *
 * 原组件是包住子树的 <ClickSpark> 容器；这里改成全局一张 fixed canvas：
 * 孩子按下任何可用按钮/卡片，指尖处迸一圈品牌色小星星 + 细线（≈420ms）。
 *  - 只在有火花时跑 rAF，平时零开销；pointer-events:none 不挡点击
 *  - 3D 棋盘画布上（拖镜头）不放；reduced-motion 时整个关掉
 */
const COLORS = ['#FABF48', '#FF6D3B', '#575FCC', '#8FD8B5'];
const DURATION = 420;
const COUNT = 8;

interface Burst {
  x: number;
  y: number;
  t0: number;
  rot: number;
}

export function initClickSpark(): void {
  if (typeof window === 'undefined') return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.dataset.fx = 'spark'; // 全屏特效层（测试按 canvas:not([data-fx]) 只数棋盘画布）
  Object.assign(canvas.style, {
    position: 'fixed',
    inset: '0',
    width: '100vw',
    height: '100vh',
    pointerEvents: 'none',
    zIndex: '9500',
  });
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  let ratio = 1;
  const resize = () => {
    ratio = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);
  };
  resize();
  window.addEventListener('resize', resize);
  document.body.appendChild(canvas);

  const bursts: Burst[] = [];
  let raf: number | null = null;
  const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

  const star = (x: number, y: number, r: number, rot: number) => {
    const pinch = r * 0.22;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(rot) * r, y + Math.sin(rot) * r);
    for (let i = 1; i <= 4; i++) {
      const a = rot + (i * Math.PI) / 2;
      const mid = a - Math.PI / 4;
      ctx.quadraticCurveTo(
        x + Math.cos(mid) * pinch,
        y + Math.sin(mid) * pinch,
        x + Math.cos(a) * r,
        y + Math.sin(a) * r,
      );
    }
    ctx.closePath();
    ctx.fill();
  };

  const draw = (now: number) => {
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (let b = bursts.length - 1; b >= 0; b--) {
      const burst = bursts[b];
      const t = (now - burst.t0) / DURATION;
      if (t >= 1) {
        bursts.splice(b, 1);
        continue;
      }
      const e = easeOut(t);
      const fade = 1 - t * t;
      for (let i = 0; i < COUNT; i++) {
        const a = burst.rot + (i / COUNT) * Math.PI * 2;
        const color = COLORS[i % COLORS.length];
        const d0 = 10 + e * 26;
        const x = burst.x + Math.cos(a) * d0;
        const y = burst.y + Math.sin(a) * d0;
        ctx.globalAlpha = fade;
        ctx.fillStyle = color;
        ctx.strokeStyle = color;
        if (i % 2 === 0) {
          star(x, y, 5 * (1 - t * 0.6), a + t * 2);
        } else {
          ctx.lineWidth = 3;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(burst.x + Math.cos(a) * (d0 - 8 * (1 - t)), burst.y + Math.sin(a) * (d0 - 8 * (1 - t)));
          ctx.lineTo(x, y);
          ctx.stroke();
        }
      }
    }
    ctx.globalAlpha = 1;
    raf = bursts.length ? requestAnimationFrame(draw) : null;
    if (!raf) ctx.clearRect(0, 0, canvas.width, canvas.height);
  };

  window.addEventListener(
    'pointerdown',
    (ev) => {
      const target = ev.target as Element | null;
      const hit = target?.closest?.(
        'button:not(:disabled):not([aria-disabled="true"]), [role="button"]',
      );
      if (!hit) return;
      if (bursts.length > 6) bursts.shift();
      bursts.push({ x: ev.clientX, y: ev.clientY, t0: performance.now(), rot: Math.random() * Math.PI });
      if (raf === null) raf = requestAnimationFrame(draw);
    },
    true,
  );
}
