/**
 * WarmTooltip.tsx —— React Bits「Warm Tooltip」设计改写（MIT + Commons
 * Clause，THIRD_PARTY_NOTICES.md 有登记）。暖组模式：组内第一枚提示先等
 * delay 再出；任一枚出现后 warmWindow 内所有兄弟提示即时弹出
 * （"first one waits, the rest answer instantly"）。原设计 gsap 实现，
 * 本项目不引入 gsap，弹出由 motion 驱动。
 * WS3 C11：MetaIcon 记号的「点按/悬停看全名」走这套——第一下稍等，
 * 再点旁边记号立刻出条。reduced-motion：提示照常出现，只是没有弹出动画。
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react';

/** 暖组共享态（模块级单例：全屏 MetaIcon 同属一个暖组） */
const warmGroup = {
  warmUntil: 0,
  /** 当前打开提示的关闭函数——开新提示前先关掉它（同一时刻只出一条） */
  active: null as null | (() => void),
};

export interface WarmTipOptions {
  /** 冷启动延迟（ms），默认 350 */
  delay?: number;
  /** 暖窗（ms）：一次出现后多久内兄弟即时弹出，默认 2500 */
  warmWindow?: number;
  /** 点按打开后的自动收起（ms），默认 2600；0 = 不自动收起 */
  autoHide?: number;
}

export interface WarmTip {
  /** 绑到触发元素上的事件（悬停臂 / 点按切换 / 阻止冒泡到卡片选择） */
  bind: {
    onPointerEnter: (e: ReactPointerEvent) => void;
    onPointerLeave: (e: ReactPointerEvent) => void;
    onClick: (e: { stopPropagation: () => void }) => void;
  };
  /** 提示当前是否打开 */
  open: boolean;
}

export function useWarmTip({
  delay = 350,
  warmWindow = 2500,
  autoHide = 2600,
}: WarmTipOptions = {}): WarmTip {
  const [open, setOpen] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const openRef = useRef(false);
  openRef.current = open;

  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };

  const hide = useCallback(() => {
    clearTimers();
    if (openRef.current) {
      openRef.current = false;
      setOpen(false);
      // 关掉也留暖意——划去下一枚仍然即答
      warmGroup.warmUntil = performance.now() + warmWindow;
      if (warmGroup.active === hide) warmGroup.active = null;
    }
  }, [warmWindow]);

  const show = useCallback(() => {
    if (openRef.current || timers.current.length > 0) return;
    warmGroup.active?.();
    const doOpen = () => {
      timers.current = [];
      openRef.current = true;
      setOpen(true);
      warmGroup.active = hide;
      warmGroup.warmUntil = performance.now() + warmWindow;
      if (autoHide > 0) timers.current.push(setTimeout(hide, autoHide));
    };
    if (performance.now() < warmGroup.warmUntil) doOpen();
    else timers.current.push(setTimeout(doOpen, delay));
  }, [delay, warmWindow, autoHide, hide]);

  useEffect(() => () => clearTimers(), []);

  const bind = {
    onPointerEnter: (e: ReactPointerEvent) => {
      if (e.pointerType === 'mouse') show();
    },
    onPointerLeave: (e: ReactPointerEvent) => {
      if (e.pointerType === 'mouse') hide();
    },
    // 点按 = 切换；拦住冒泡，别把点记号当成点卡
    onClick: (e: { stopPropagation: () => void }) => {
      e.stopPropagation();
      if (openRef.current) hide();
      else show();
    },
  };

  return { bind, open };
}

/**
 * 提示条本体（motion 弹出：opacity+scale+y 160ms）。
 * 调用方决定定位类名（如 .meta-tip）；reduced-motion 静态直出。
 */
export function WarmTipBubble({
  open,
  className,
  children,
}: {
  open: boolean;
  className?: string;
  children: ReactNode;
}) {
  const reduce = useReducedMotion();
  if (!open) return null;
  if (reduce) return <span className={className}>{children}</span>;
  return (
    <motion.span
      className={className}
      initial={{ opacity: 0, scale: 0.88, y: 3 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.span>
  );
}
