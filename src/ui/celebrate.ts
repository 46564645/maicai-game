/**
 * celebrate.ts —— 圈末自动撒花（critique 第二条：原示例是点击触发，这里改为自动）。
 * 用 canvas-confetti（ISC）：两侧斜向喷两束 + 中间补一小束，品牌色彩纸。
 * 只用一张全屏 canvas（pointer-events:none，不挡点击），系统「减少动态效果」时不放。
 */
import confetti from 'canvas-confetti';

const COLORS = ['#FABF48', '#575FCC', '#8FD8B5', '#FF6D3B', '#FFFFFF'];

export function celebrateLap(): void {
  if (typeof window === 'undefined') return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const base = {
    colors: COLORS,
    disableForReducedMotion: true,
    zIndex: 9000,
    ticks: 260,
    scalar: 1.1,
    shapes: ['square', 'circle'] as confetti.Shape[],
  };
  confetti({ ...base, particleCount: 70, angle: 60, spread: 60, startVelocity: 55, origin: { x: 0, y: 0.85 } });
  confetti({ ...base, particleCount: 70, angle: 120, spread: 60, startVelocity: 55, origin: { x: 1, y: 0.85 } });
  window.setTimeout(() => {
    confetti({ ...base, particleCount: 50, spread: 100, startVelocity: 35, origin: { x: 0.5, y: 0.35 } });
  }, 260);
}
