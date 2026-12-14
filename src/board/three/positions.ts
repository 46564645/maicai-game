/**
 * positions.ts —— 3D 棋盘环形路径纯函数（无 React/three 依赖，可单测）。
 * 街道是圆角矩形的周长路径：上边 ①②（菜市场②最大）、右边 ③④、
 * 下边 ⑤⑥、左边 ⑦⑧，顺时针绕一圈（屏幕上方 = -z）。
 * 格子坐标锚点 + 同站 2×2 棋子错位的思路借自 monopoly-3d positions.ts（MIT）。
 */

/** 环路形状参数（世界单位） */
export const LOOP = {
  hx: 5.6, // 矩形半宽（x）
  hz: 3.9, // 矩形半深（z）
  r: 1.5, // 圆角半径
};

const { hx, hz, r } = LOOP;
const TOP_LEN = 2 * (hx - r); // 上/下直边长
const SIDE_LEN = 2 * (hz - r); // 左/右直边长
const ARC_LEN = (Math.PI * r) / 2; // 每个圆角弧长
export const LOOP_LENGTH = 2 * TOP_LEN + 2 * SIDE_LEN + 4 * ARC_LEN;

/** 沿环路取点：t ∈ [0,1)，返回位置与切向 yaw（0 = +x 方向） */
export function loopPoint(t: number): { x: number; z: number; yaw: number } {
  let d = (((t % 1) + 1) % 1) * LOOP_LENGTH;

  // 1. 上边：左→右（(-hx+r,-hz) → (hx-r,-hz)）
  if (d < TOP_LEN) return { x: -hx + r + d, z: -hz, yaw: 0 };
  d -= TOP_LEN;

  // 2. 右上角弧：从 -90° 转到 0°，圆心 (hx-r, -hz+r)
  if (d < ARC_LEN) {
    const a = -Math.PI / 2 + d / r;
    return { x: hx - r + Math.cos(a) * r, z: -hz + r + Math.sin(a) * r, yaw: a + Math.PI / 2 };
  }
  d -= ARC_LEN;

  // 3. 右边：上→下（(hx,-hz+r) → (hx,hz-r)）
  if (d < SIDE_LEN) return { x: hx, z: -hz + r + d, yaw: Math.PI / 2 };
  d -= SIDE_LEN;

  // 4. 右下角弧：0°→90°，圆心 (hx-r, hz-r)
  if (d < ARC_LEN) {
    const a = d / r;
    return { x: hx - r + Math.cos(a) * r, z: hz - r + Math.sin(a) * r, yaw: a + Math.PI / 2 };
  }
  d -= ARC_LEN;

  // 5. 下边：右→左（(hx-r,hz) → (-hx+r,hz)）
  if (d < TOP_LEN) return { x: hx - r - d, z: hz, yaw: Math.PI };
  d -= TOP_LEN;

  // 6. 左下角弧：90°→180°，圆心 (-hx+r, hz-r)
  if (d < ARC_LEN) {
    const a = Math.PI / 2 + d / r;
    return { x: -hx + r + Math.cos(a) * r, z: hz - r + Math.sin(a) * r, yaw: a + Math.PI / 2 };
  }
  d -= ARC_LEN;

  // 7. 左边：下→上（(-hx,hz-r) → (-hx,-hz+r)）
  if (d < SIDE_LEN) return { x: -hx, z: hz - r - d, yaw: -Math.PI / 2 };
  d -= SIDE_LEN;

  // 8. 左上角弧：180°→270°，圆心 (-hx+r, -hz+r)
  const a = Math.PI + d / r;
  return { x: -hx + r + Math.cos(a) * r, z: -hz + r + Math.sin(a) * r, yaw: a + Math.PI / 2 };
}

/** 8 个站点在环路上的 t 值（顺时针：①②上、③④右、⑤⑥下、⑦⑧左） */
export function stationT(index: number): number {
  const top = TOP_LEN / LOOP_LENGTH;
  const side = SIDE_LEN / LOOP_LENGTH;
  const arc = ARC_LEN / LOOP_LENGTH;
  const u = index % 8;
  if (u <= 1) return top * (0.32 + 0.36 * u); // ①② 上边
  if (u <= 3) return top + arc + side * (0.32 + 0.36 * (u - 2)); // ③④ 右边
  if (u <= 5) return top + arc + side + arc + top * (0.32 + 0.36 * (u - 4)); // ⑤⑥ 下边（右→左）
  return top + arc + side + arc + top + arc + side * (0.32 + 0.36 * (u - 6)); // ⑦⑧ 左边（下→上）
}

/** 站点 index（0..7）的世界坐标锚点 */
export function stationAnchor(index: number): { x: number; z: number; yaw: number } {
  return loopPoint(stationT(index));
}

const SLOT = 0.34;
/** 同站 4 枚棋子的 2×2 错位（相对站心的局部偏移，沿街道朝向旋转） */
export function pawnSlotOffset(slot: number): { dx: number; dz: number } {
  const s = ((slot % 4) + 4) % 4;
  return { dx: (s % 2 === 0 ? -SLOT : SLOT), dz: (s < 2 ? -SLOT : SLOT) };
}

/** 棋子世界坐标：站心 + 按站朝向旋转后的错位 */
export function pawnAnchor(index: number, slot: number): { x: number; z: number } {
  const c = stationAnchor(index);
  const o = pawnSlotOffset(slot);
  const cos = Math.cos(c.yaw);
  const sin = Math.sin(c.yaw);
  return { x: c.x + o.dx * cos - o.dz * sin, z: c.z + o.dx * sin + o.dz * cos };
}

/**
 * 站点 index 之后（到下一站之前）的过渡地砖 t 值列表。
 * 按弧长自动取 2–3 块（过弯的缝更长就多放一块）。
 */
export function transitionTs(index: number): number[] {
  const t0 = stationT(index);
  const t1 = stationT((index + 1) % 8);
  const gap = t1 > t0 ? t1 - t0 : t1 + 1 - t0; // 跨 0 点的缝
  const arcDist = gap * LOOP_LENGTH;
  const count = Math.min(3, Math.max(2, Math.round(arcDist / 1.35) - 1));
  return Array.from({ length: count }, (_, i) => (t0 + (gap * (i + 1)) / (count + 1)) % 1);
}

/** 站点「街外侧」方向（从岛心指向站点外，道具摆在这一侧、面向街道） */
export function stationOutward(index: number): { x: number; z: number } {
  const a = stationAnchor(index);
  const len = Math.hypot(a.x, a.z) || 1;
  return { x: a.x / len, z: a.z / len };
}

/**
 * 道具锚点：站心沿外向推出 dist；返回的 yaw 使模型 +z 面朝向街道/岛心
 * （rotation.y = yaw 时，模型正面 (0,0,1) 指向 -outward）。
 */
/** R13.1：道具离路中心的距离（按站）——由干涉检查定：道具的任何部分
 *  都不压到地砖、不压到棋子四个站位（站位外缘 0.34+0.2） */
export const PROP_DIST: Record<string, number> = {
  market: 1.35,
  store: 1.15,
};
export const PROP_DIST_DEFAULT = 0.98;
/** 站序（与 types.ts StationId 的 01–08 一致），供 Flora 按序号查道具距离 */
export const STATION_IDS_BY_INDEX = [
  'drawTask',
  'market',
  'partner',
  'bus',
  'event',
  'parent',
  'store',
  'cook',
] as const;

export function propAnchor(
  index: number,
  dist: number,
): { x: number; z: number; yaw: number } {
  // R13.1：沿路的法向（垂直于路）往外放，不再沿「离岛心」的径向——
  // 直边上径向是斜的，道具会被斜着推到地砖一角上（市场摊、扭蛋机都中过）
  const a = stationAnchor(index);
  const nx = Math.sin(a.yaw);
  const nz = -Math.cos(a.yaw);
  return { x: a.x + nx * dist, z: a.z + nz * dist, yaw: Math.atan2(-nx, -nz) };
}

/** 走站弧跳姿态：k∈[0,1]，蓄力下蹲 → 抛物线跳 → 落地压扁回弹（ART_3D §8.3）。
 *  动效轮 M2：三段的形变曲线首尾都是 0、彼此相加，全程连续无跳变
 *  （旧版空中拉伸在 6% 处 1→1.08 硬切、转身在起跳帧硬切）。 */
export interface HopPose {
  x: number;
  z: number;
  y: number; // 离地高度（0 = 贴地）
  yaw: number; // 朝向行进方向
  turn: number; // 0..1 转身权重：起跳渐转过去、落地渐转回正（sin 包络）
  scaleY: number; // 纵向缩放（蓄力压、空中微拉、落地压扁）
  scaleXZ: number; // 横向补偿（体积守恒的玩具感）
}

const ANTIC_END = 0.12; // 前 12%：原地蓄力下蹲（预备动作）
const MOVE_END = 0.76; // 至 76%：空中位移；余下时间做落地回弹
const CROUCH = 0.14; // 蓄力压扁幅度
const STRETCH = 0.1; // 空中拉伸幅度
const LAND = 0.3; // 落地压扁幅度

export function hopPose(
  from: { x: number; z: number },
  to: { x: number; z: number },
  k: number,
  height = 1.15,
): HopPose {
  const move = Math.min(1, Math.max(0, (k - ANTIC_END) / (MOVE_END - ANTIC_END)));
  const e = move * move * (3 - 2 * move); // smoothstep 缓入缓出
  const y = height * 4 * move * (1 - move);
  // 蓄力：0→1 下蹲到底（起跳瞬间最低），起跳后 18% 空中时间里弹开
  let crouch = 0;
  if (k < ANTIC_END) crouch = Math.sin((Math.PI / 2) * (Math.max(0, k) / ANTIC_END));
  else if (move < 0.18) crouch = Math.cos((Math.PI / 2) * (move / 0.18));
  const stretch = Math.sin(Math.PI * move); // 空中拉长，顶点最长
  let land = 0;
  if (k > MOVE_END) {
    const s = Math.min(1, (k - MOVE_END) / (1 - MOVE_END));
    land = Math.sin(Math.PI * s) * (1 - s * 0.3);
  }
  const scaleY = 1 - CROUCH * crouch + STRETCH * stretch - LAND * land;
  return {
    x: from.x + (to.x - from.x) * e,
    z: from.z + (to.z - from.z) * e,
    y,
    yaw: Math.atan2(to.x - from.x, to.z - from.z),
    turn: Math.sin(Math.PI * Math.min(1, Math.max(0, k))),
    scaleY,
    scaleXZ: 1 + (1 - scaleY) * 0.9,
  };
}
