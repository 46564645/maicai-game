/**
 * AnimatedContent.tsx —— React Bits「AnimatedContent」动效改写版。
 * 原组件用 gsap（本项目不采用 gsap）；此处用 motion/react 实现同样的
 * 「滑入 + 轻微缩放 + 可选柔焦」入场揭示。供 D2（提议浮签）等使用。
 * prefers-reduced-motion：不移动、不模糊，直接呈现终态。
 *
 * 共享原语——WS5 在同一路径落地同名组件，集成时去重（props API 保持
 * 最简通用：children + className + delay + 少量调校）。
 */
import { motion, useReducedMotion } from 'motion/react';
import type { CSSProperties, ReactNode } from 'react';

export interface AnimatedContentProps {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  /** 入场延时（ms） */
  delay?: number;
  /** 起始位移（px），默认 14——儿童向的慢而轻 */
  distance?: number;
  /** 位移方向：'up' 从下方升上、'down' 从上方落下 */
  direction?: 'up' | 'down';
  /** 起始缩放（0–1），默认 0.97 */
  scale?: number;
  /** 起始柔焦（px），0 = 不模糊 */
  blur?: number;
  /** 动画时长（ms），默认 460 */
  duration?: number;
}

export function AnimatedContent({
  children,
  className,
  style,
  delay = 0,
  distance = 14,
  direction = 'up',
  scale = 0.97,
  blur = 0,
  duration = 460,
}: AnimatedContentProps) {
  const reduce = useReducedMotion();
  const sign = direction === 'up' ? 1 : -1;
  /* node 环境 SSR（单测 renderToStaticMarkup）：无 document 时 motion
     元素构造 ProjectionNode 会炸——与 reduced-motion 同路给静态终态
     （注意是 document：测试会装 window 替身，document 才是可靠判据） */
  if (reduce || typeof document === 'undefined') {
    return (
      <div className={className} style={style}>
        {children}
      </div>
    );
  }
  return (
    <motion.div
      className={className}
      style={style}
      initial={{
        opacity: 0,
        y: sign * distance,
        scale,
        filter: blur > 0 ? `blur(${blur}px)` : 'blur(0px)',
      }}
      animate={{
        opacity: 1,
        y: 0,
        scale: 1,
        filter: 'blur(0px)',
      }}
      transition={{
        duration: duration / 1000,
        delay: delay / 1000,
        ease: [0.22, 0.61, 0.36, 1],
      }}
    >
      {children}
    </motion.div>
  );
}
