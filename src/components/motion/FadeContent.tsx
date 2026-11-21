/**
 * FadeContent.tsx —— React Bits「Fade Content」改写
 * （原版依赖 gsap → 本实现用 motion，MIT + Commons Clause，
 * 署名见 THIRD_PARTY_NOTICES.md）。
 *
 * 淡入 + 淡出包装器：show 驱动进出两向。内包 AnimatePresence——
 * 消费方只需 <FadeContent show={open}>…</FadeContent>，退出播完才卸载。
 * 变体：
 *   fade       纯透明（遮罩/布景交叉淡化口径）
 *   fade-down  淡入 + 退场带短距下沉（弹窗退场口径）
 *   blur       淡入淡出带柔焦（天气洗色/聚光口径）
 *   sink       退场下沉缩小淡出（故事卡收走口径）
 *
 * reduced-motion：duration=0，进退场瞬间到位（无位移无模糊）。
 * 淡出是 tween 不是 spring——淡出不带回弹，柔和即可。
 */
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import type { CSSProperties, ReactNode } from 'react';

export type FadeContentVariant = 'fade' | 'fade-down' | 'blur' | 'sink';

const SHOWN = { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' };

function hiddenFor(variant: FadeContentVariant, distance: number) {
  switch (variant) {
    case 'fade':
      return { opacity: 0 };
    case 'fade-down':
      return { opacity: 0, y: distance };
    case 'blur':
      return { opacity: 0, filter: 'blur(4px)' };
    case 'sink':
      return { opacity: 0, y: 40, scale: 0.85 };
  }
}

export interface FadeContentProps {
  show: boolean;
  variant?: FadeContentVariant;
  /** fade-down 退场下沉量（px），默认 10 */
  distance?: number;
  /** 进退场时长（ms），默认 200（与 --popup-out-ms 160–220 同带） */
  duration?: number;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}

export function FadeContent({
  show,
  variant = 'fade',
  distance = 10,
  duration = 200,
  className,
  style,
  children,
}: FadeContentProps) {
  const reduce = useReducedMotion();
  const transition = reduce
    ? { duration: 0 }
    : { duration: duration / 1000, ease: 'easeInOut' as const };
  const hidden = hiddenFor(variant, distance);
  return (
    <AnimatePresence>
      {show ? (
        <motion.div
          className={className}
          style={style}
          initial={reduce ? false : hidden}
          animate={SHOWN}
          exit={reduce ? { opacity: 0 } : hidden}
          transition={transition}
        >
          {children}
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
