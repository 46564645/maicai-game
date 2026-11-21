/**
 * FadeContent.tsx —— React Bits「FadeContent」动效改写版。
 * 原组件用 gsap（本项目不采用 gsap）；此处用 motion/react 实现同样的
 * 「淡入 + 可选柔焦」入场/退场包裹层。供 D3/G4（聚光幕）、D8
 * （棋盘出错卡）使用。
 * prefers-reduced-motion：不模糊、瞬至，直接呈现终态。
 *
 * 共享原语——WS5 在同一路径落地同名组件，集成时去重（props API 保持
 * 最简通用：children + className + delay，外加受控 show 做退场）。
 *
 * 用法：
 *   入场：            <FadeContent className="…">…</FadeContent>
 *   入场+退场（受控）：<FadeContent show={open} className="…">…</FadeContent>
 *     ——show 变 false 时经 AnimatePresence 播退场后再卸载。
 */
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import type { CSSProperties, ReactNode } from 'react';

export interface FadeContentProps {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  /** 入场延时（ms） */
  delay?: number;
  /** 动画时长（ms），默认 320 */
  duration?: number;
  /** 柔焦量（px），0 = 纯淡入淡出 */
  blur?: number;
  /**
   * 受控可见性：给出时内容按 true/false 进退场；省略则只播入场
   * （外层条件渲染照常可用）。
   */
  show?: boolean;
  onClick?: (e: React.MouseEvent<HTMLDivElement>) => void;
  role?: string;
  'aria-label'?: string;
}

export function FadeContent({
  children,
  className,
  style,
  delay = 0,
  duration = 320,
  blur = 0,
  show,
  onClick,
  role,
  'aria-label': ariaLabel,
}: FadeContentProps) {
  const reduce = useReducedMotion();
  const t = reduce ? 0 : duration / 1000;
  const initial =
    blur > 0 && !reduce
      ? { opacity: 0, filter: `blur(${blur}px)` }
      : { opacity: 0 };
  const animate = { opacity: 1, filter: 'blur(0px)' };
  const exit = reduce
    ? { opacity: 0 }
    : { opacity: 0, filter: blur > 0 ? `blur(${blur}px)` : 'blur(0px)' };
  /* node 环境 SSR（单测 renderToStaticMarkup）：无 document 时 motion
     元素构造 ProjectionNode 会炸——给静态终态（受控 show 照常判空）；
     判 document 不判 window（测试会装 window 替身） */
  const body =
    typeof document === 'undefined' ? (
      <div
        className={className}
        style={style}
        onClick={onClick}
        role={role}
        aria-label={ariaLabel}
      >
        {children}
      </div>
    ) : (
      <motion.div
        className={className}
        style={style}
        initial={reduce ? false : initial}
        animate={animate}
        exit={exit}
        transition={{ duration: t, delay: reduce ? 0 : delay / 1000 }}
        onClick={onClick}
        role={role}
        aria-label={ariaLabel}
      >
        {children}
      </motion.div>
    );
  if (show === undefined) return body;
  return <AnimatePresence>{show ? body : null}</AnimatePresence>;
}
