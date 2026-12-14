/**
 * LanyardPicker.tsx —— R13 选角：四张工牌挂在挂绳上，从屏幕上方垂落到画面中央。
 *
 * 交互节奏（用户定稿）：
 *   1. 进场：四根挂绳错峰垂下，工牌落到中央、过冲后像钟摆一样晃几下停稳
 *   2. 悬停/手指划过：工牌被「拨」一下继续晃，并朝指针轻轻偏转（3D 倾斜）
 *   3. 点选：被选中的那张先往下「拽」一下（挂绳拉长 → 弹回），其它三张收上去
 *   4. 被选中的也收上去 → 进入下一屏（此时才发 CHOOSE_CHARACTER）
 *
 * 性能（上一版 4 个 three.js 挂绳场景太占内存、会卡）：
 *   - 纯 DOM + 一张 WebP（约 12KB/张），无 WebGL、无物理引擎
 *   - 四张卡共用一个 rAF 循环；只写 transform（合成层），不触发 React 重渲染
 *   - 全部停稳后循环自动休眠；reduced-motion 时不晃，只做淡入/淡出
 *
 * 读屏/键盘：每张工牌是原生 <button>（data-key 1–4，与全局数字热键一致）。
 */
import { useEffect, useRef, useState } from 'react';
import { onSplashOut } from '../splash';
import type { CSSProperties } from 'react';
import { cards } from '../data/cards';
import { cardName } from '../i18n/cardText';
import { getLang } from '../i18n/store';
import artXiaohe from '../assets/lanyard/chr-xiaohe.webp';
import artXiaoan from '../assets/lanyard/chr-xiaoan.webp';
import artAle from '../assets/lanyard/chr-ale.webp';
import artDoudou from '../assets/lanyard/chr-doudou.webp';

const ART: Record<string, string> = {
  'chr-xiaohe': artXiaohe,
  'chr-xiaoan': artXiaoan,
  'chr-ale': artAle,
  'chr-doudou': artDoudou,
};

/** 一张工牌的动力学状态：钟摆角 θ（度）+ 挂绳额外伸长 y（px） */
interface Body {
  th: number;
  om: number;
  y: number;
  vy: number;
  ty: number; // y 的目标（收起时为负的很大值）
  tiltX: number;
  tiltY: number;
}

const K_SWING = 38; // 钟摆回复系数
const C_SWING = 2.6; // 钟摆阻尼
const K_Y = 120; // 挂绳弹簧
const C_Y = 13; // 挂绳阻尼
const RETRACT = -1400; // 收上去的目标伸长（px，足够飞出屏幕顶）

export function LanyardPicker({
  onPicked,
}: {
  /** 收场动画播完后回调（这时才真正选角） */
  onPicked: (characterId: string) => void;
}) {
  const chars = cards.characters;
  const reduced =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const bodies = useRef<Body[]>(
    chars.map((_, i) => ({
      th: (i % 2 ? -1 : 1) * (10 + i * 3),
      om: 0,
      // 进场：从屏幕上方掉下来（RETRACT 起步，错峰由 delay 控制）
      y: reduced ? 0 : RETRACT,
      vy: 0,
      ty: reduced ? 0 : RETRACT,
      tiltX: 0,
      tiltY: 0,
    })),
  );
  const hangerEls = useRef<(HTMLDivElement | null)[]>([]);
  const strapEls = useRef<(HTMLSpanElement | null)[]>([]);
  const cardEls = useRef<(HTMLButtonElement | null)[]>([]);
  const raf = useRef<number | null>(null);
  const last = useRef<number>(0);
  const [picked, setPicked] = useState<string | null>(null);
  const pickedRef = useRef<string | null>(null);
  /** 挂绳基础长度（CSS 按视口高算，这里量一次；窗口变化再量） */
  const strapLen = useRef(240);

  const paint = () => {
    bodies.current.forEach((b, i) => {
      const h = hangerEls.current[i];
      const s = strapEls.current[i];
      const c = cardEls.current[i];
      if (!h || !s || !c) return;
      h.style.transform = `rotate(${b.th.toFixed(2)}deg)`;
      // 挂绳长度 = 基础长度 + 伸长；卡跟着绳尾走
      const L = strapLen.current;
      s.style.transform = `scaleY(${Math.max(0.001, (L + b.y) / L).toFixed(4)})`;
      c.style.transform =
        `translate3d(-50%, ${b.y.toFixed(1)}px, 0) ` +
        `rotateX(${b.tiltX.toFixed(2)}deg) rotateY(${b.tiltY.toFixed(2)}deg)`;
    });
  };

  const tick = (now: number) => {
    const dt = Math.min(0.033, (now - (last.current || now)) / 1000);
    last.current = now;
    let awake = false;
    for (const b of bodies.current) {
      // 半隐式欧拉：先速度后位置，帧率无关且稳定
      b.om += (-K_SWING * b.th - C_SWING * b.om) * dt;
      b.th += b.om * dt;
      b.vy += (-K_Y * (b.y - b.ty) - C_Y * b.vy) * dt;
      b.y += b.vy * dt;
      b.tiltX *= 0.9;
      b.tiltY *= 0.9;
      if (
        Math.abs(b.om) > 0.05 ||
        Math.abs(b.th) > 0.05 ||
        Math.abs(b.vy) > 0.5 ||
        Math.abs(b.y - b.ty) > 0.5 ||
        Math.abs(b.tiltX) + Math.abs(b.tiltY) > 0.05
      )
        awake = true;
    }
    paint();
    raf.current = awake ? requestAnimationFrame(tick) : null;
  };

  const wake = () => {
    if (raf.current === null) {
      last.current = 0;
      raf.current = requestAnimationFrame(tick);
    }
  };

  // 进场：四根挂绳错峰垂下（中间两张先落，像幕布拉开）
  useEffect(() => {
    const measure = () => {
      const el = strapEls.current[0];
      if (el) strapLen.current = Math.max(40, el.offsetHeight);
      paint();
    };
    measure();
    window.addEventListener('resize', measure);
    if (reduced) return () => window.removeEventListener('resize', measure);
    const order = [1, 2, 0, 3];
    let timers: number[] = [];
    // R13.3：加载完直接进选角——等缓冲页开始收场再垂下（收场 0.52s，
    // 收到一半时第一根落下，像幕布拉开后挂绳接着下来）
    const stopWaiting = onSplashOut(() => {
      timers = order.map((i, k) =>
        window.setTimeout(() => {
          const b = bodies.current[i];
          b.ty = 0;
          b.vy = 900; // 下落初速度 → 过冲后弹回
          wake();
        }, 260 + k * 110),
      );
    });
    return () => {
      stopWaiting();
      window.removeEventListener('resize', measure);
      timers.forEach((t) => window.clearTimeout(t));
      if (raf.current !== null) cancelAnimationFrame(raf.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** 手指/鼠标划过：按水平速度拨一下钟摆，并朝指针倾斜 */
  const nudge = (i: number, e: React.PointerEvent<HTMLButtonElement>) => {
    if (reduced || pickedRef.current) return;
    const b = bodies.current[i];
    b.om += Math.max(-40, Math.min(40, e.movementX * 0.6));
    const r = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    b.tiltY = px * 16;
    b.tiltX = -py * 12;
    wake();
  };

  const pick = (id: string, i: number) => {
    if (pickedRef.current) return;
    pickedRef.current = id;
    setPicked(id);
    if (reduced) {
      window.setTimeout(() => onPicked(id), 260);
      return;
    }
    const sel = bodies.current[i];
    // ① 往下拽一下：挂绳拉长 70px、带一点回摆
    sel.ty = 70;
    sel.vy = 700;
    sel.om += (i < 2 ? 1 : -1) * 14;
    // ② 其它三张错峰收上去
    bodies.current.forEach((b, k) => {
      if (k === i) return;
      window.setTimeout(
        () => {
          b.ty = RETRACT;
          b.vy = -200;
        },
        80 + Math.abs(k - i) * 70,
      );
    });
    // ③ 弹回原位 → 先微微下沉蓄力 → 一口气收上去
    window.setTimeout(() => {
      sel.ty = 0;
    }, 320);
    window.setTimeout(() => {
      sel.ty = 26;
    }, 760);
    window.setTimeout(() => {
      // 收绳前把摆幅收住，免得斜着飞出去
      sel.th *= 0.4;
      sel.om *= 0.2;
      sel.ty = RETRACT;
      sel.vy = -400;
    }, 900);
    window.setTimeout(() => onPicked(id), 1350);
    wake();
  };

  const zh = getLang() === 'zh';

  return (
    <div
      className={'lanyard-row' + (picked ? ' lanyard-row--picked' : '')}
      role="group"
      aria-label="characters"
    >
      {chars.map((c, i) => (
        <div
          key={c.id}
          className="lanyard-slot"
          style={{ '--i': i } as CSSProperties}
        >
          <div
            className="lanyard-hanger"
            ref={(el) => {
              hangerEls.current[i] = el;
            }}
          >
            <span
              className="lanyard-strap"
              aria-hidden="true"
              ref={(el) => {
                strapEls.current[i] = el;
              }}
            />
            <button
              type="button"
              className={
                'lanyard-card' +
                (picked === c.id ? ' lanyard-card--picked' : '') +
                (picked && picked !== c.id ? ' lanyard-card--away' : '')
              }
              ref={(el) => {
                cardEls.current[i] = el;
              }}
              data-testid={`action-char-${c.id}`}
              data-key={i + 1}
              aria-label={cardName(c.id)}
              onPointerMove={(e) => nudge(i, e)}
              onClick={() => pick(c.id, i)}
            >
              <span className="lanyard-clip" aria-hidden="true" />
              <img src={ART[c.id]} alt="" draggable={false} decoding="async" />
              {/* 卡面英文名是画进图里的；中文界面在名牌带上盖一层中文名 */}
              {zh && <span className="lanyard-name">{cardName(c.id)}</span>}
              <span className="lanyard-shine" aria-hidden="true" />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
