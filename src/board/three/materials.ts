/**
 * materials.ts —— 3D 场景统一调色板与材质约定。
 * 色值只认 tokens.css 里的 ww 临时色板（待确认）与由其派生的柔和色；
 * 全场景圆润低模玩具风：roughness 高、metalness 0，不刺眼。
 */
import * as THREE from 'three';

/** ww 临时色板（与 tokens.css 一致） */
export const PALETTE = {
  orange: '#FF6B2C', // 暖橙·主色（你）
  yellow: '#FFC93C', // 黄·提醒（小冲）
  blue: '#5B7CFA', // 蓝（小稳）
  mint: '#7ED9B5', // 薄荷（小跟）
  purple: '#B9A3F0', // 淡紫·AI 家长
  cream: '#FFF6EC', // 奶油底
  ink: '#1E1E2A', // 墨色
} as const;

/** 场景派生色（从色板柔化，不引入新色系） */
export const SCENE = {
  islandTop: '#B8E3C5', // 岛面草地（薄荷淡调）
  islandSide: '#EFD9B8', // 岛侧面（奶油晒一点）
  islandRim: '#F7E8D0', // 岛沿一圈浅滩
  water: '#A9D8EE', // 浅水（蓝的淡调）
  roadBed: '#D9A75F', // 路面底带（比地砖深两档的沙色，环路一眼可读）
  tilePath: '#FFF1D6', // 过渡地砖（亮奶油，在深色路带上跳得出）
  tilePathAlt: '#F4DCAC', // 过渡地砖交替色
  tileStation: '#FFFDF6', // 站点地砖（更亮一档，像积木）
  glow: PALETTE.orange, // 当前站发光圈
  wood: '#D9A066', // 木质道具点缀（暖橙淡调）
  leaf: '#8FD6A8', // 树叶（薄荷淡调）
  trunk: '#C78D5A', // 树干
  stone: '#D8D2C8', // 石头
  flower: '#FFB3C7', // 花
  skyTop: '#BFE3F2', // 天光渐变顶
  skyBottom: '#FFF6EC', // 天光渐变底（奶油）
  windowBlue: '#CFE8F5', // 玻璃/屏幕反光（车窗、手机屏幕）
  busCab: '#E8561B', // 公交车头（主橙深一档）
} as const;

/** 玩具风标准材质参数：哑光、圆润反光 */
export const TOY_MAT = { roughness: 0.85, metalness: 0 } as const;

/** pawn.colorVar（CSS 变量名）→ 实色（3D 材质用不了 CSS 变量） */
const COLOR_VARS: Record<string, string> = {
  'var(--player-you)': PALETTE.orange,
  'var(--player-steady)': PALETTE.blue,
  'var(--player-impulsive)': PALETTE.yellow,
  'var(--player-follower)': PALETTE.mint,
};

export function pawnColor(colorVar: string): string {
  return COLOR_VARS[colorVar] ?? PALETTE.orange;
}

/** 贴片影（低档画质无实时阴影时用）：径向渐隐圆形，垫在棋子/道具底下 */
let blob: THREE.CanvasTexture | null = null;
export function blobShadowTexture(): THREE.CanvasTexture {
  if (blob) return blob;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 4, 32, 32, 30);
  grad.addColorStop(0, 'rgba(30,30,42,0.42)');
  grad.addColorStop(0.65, 'rgba(30,30,42,0.18)');
  grad.addColorStop(1, 'rgba(30,30,42,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  blob = new THREE.CanvasTexture(c);
  return blob;
}

/** 站点 index → 主题色（站点地砖上的识别色点；不依赖文字） */
export const STATION_COLORS = [
  PALETTE.purple, // ① 抽任务卡
  PALETTE.orange, // ② 菜市场（主色，最大）
  PALETTE.mint, // ③ 伙伴站
  PALETTE.blue, // ④ 公交站
  PALETTE.yellow, // ⑤ 随机事件
  PALETTE.purple, // ⑥ AI 家长
  PALETTE.blue, // ⑦ 小卖部
  PALETTE.orange, // ⑧ 回家做饭
] as const;
