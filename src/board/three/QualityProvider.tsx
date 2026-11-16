/**
 * QualityProvider.tsx —— 画质档 high/low 上下文（借 closing-quest 的档位思路）。
 * 手机/触屏/窄屏默认 low（关实时阴影、dpr=1）；桌面默认 high。
 * Scene 内的 PerformanceMonitor 持续掉帧时调用 setQuality('low') 自动降档。
 */
import { createContext, useContext, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

export type Quality = 'high' | 'low';

interface QualityCtx {
  quality: Quality;
  setQuality: (q: Quality) => void;
}

const Ctx = createContext<QualityCtx>({ quality: 'high', setQuality: () => {} });

/** 初始档：窄屏/粗指针（手机、平板触屏）→ low；其余 → high */
function initialQuality(): Quality {
  if (typeof window === 'undefined') return 'high';
  const narrow = window.matchMedia('(max-width: 700px)').matches;
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  return narrow || coarse ? 'low' : 'high';
}

export function QualityProvider({ children }: { children: ReactNode }) {
  const [quality, setQuality] = useState<Quality>(initialQuality);
  const value = useMemo(() => ({ quality, setQuality }), [quality]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useQuality(): QualityCtx {
  return useContext(Ctx);
}
