/**
 * fitSolver.ts —— 自适应取景求解器（纯函数，无 DOM、无 React）。
 *
 * R8 沿革：给定画布尺寸与「自由矩形」（视口减去真实 DOM chrome 的
 * 矩形，由 CameraRig 实测传入），数值求解注视基点 base 与机位距离
 * d：旧口径让 FIT_BOUNDS rim 投影包围盒在自由矩形内居中、面积 =
 * 0.66 × 自由矩形面积，且全部跟随目标下 rim 不越出自由矩形。
 *
 * R2-E8 新口径（ww 定稿；本轮 E8 标「待定」，整屏 60% 下一轮再验）：
 * 填充目标改为整屏口径后，旧约束（rim 必须整个塞进自由矩形）过于
 * 保守——改为在两条底线内把镜头推到最近（二分求最小可行距离）：
 *   底线 1（站点不被面板挡）：8 个站的占位点（锚点 + 地砖四角 +
 *     道具高点）在全部跟随目标下都落在自由矩形内。自由矩形是四角
 *     人物框、顶栏、底栏、手机右栏之外的无面板区，站点占位在里面，
 *     站就不会被任何面板挡住（逐站核对口径与此一致）。
 *   底线 2（岛缘完整可见）：FIT_BOUNDS 外廓 8 角在全部跟随目标下
 *     都落在「rim 允许区」内（见 rimRegionFor）。初版允许区 = 画面
 *     本身，实测岛缘贴画面边（桌面左/右仅 5px）、手机 rim 右缘伸
 *     进右栏背后约 70px 看不见——ww 反馈回调：对孩子而言藏在栏后
 *     等于被裁、贴边则没有「海铺满屏、岛浮在海上」的感觉。故允许
 *     区收紧：桌面左/右/上留 ≥24px 海面（底边被底栏盖一截浅滩可
 *     接受，不设）；手机右缘止于右栏左缘 −16px（与栏间留海）、
 *     左缘同样内缩 ≥16px（ww 追加：左沿也不贴边，两边对称收）。
 * 取景中心：先把 rim 居中于自由矩形，再按「站点框 ⊆ 自由矩形」与
 * 「rim 框 ⊆ rim 允许区」两框的可行平移区间取中点微调（投影对基
 * 点小位移近似刚性平移，微调后逐点复验，不满足即判不可行、二分
 * 退距）。
 * 相机方向（DEFAULT_POS 方向）与 FOV 27 不变（ART_3D §9.2）。
 *
 * 返回值除旧口径 fill（rim 包围盒 ÷ 自由矩形，照报作参考）外，
 * 另给 screenFill（rim 包围盒 ÷ 画面，包围盒口径参考）、rimAll /
 * stationBox（全部跟随目标下的并集包围盒）与 binding / bindingEdge
 * （继续推近时先撞的约束与边），供 E8 报告「卡在哪块面板上」。
 */
import * as THREE from 'three';
import { stationAnchor } from './positions';

export interface FreeRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface RimBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface FitResult {
  distance: number;
  /** 取景基线（默认/跟随目标的公共原点，y 恒为 0） */
  base: THREE.Vector3;
  /** base 目标下 FIT_BOUNDS 的投影包围盒（画布像素） */
  rim: RimBox;
  /** rim 面积 ÷ 自由矩形面积（R8 旧口径，照报作参考） */
  fill: number;
  /** rim 面积 ÷ 画面面积（包围盒口径；真实像素口径由截图探针测） */
  screenFill: number;
  /** 全部跟随目标下 rim 包围盒的并集 */
  rimAll: RimBox;
  /** 全部跟随目标下 8 个站锚点投影的包围盒 */
  stationBox: RimBox;
  /** 全部跟随目标下站占位点（锚点+地砖四角+高点）的包围盒——底线 1 的实际受检框 */
  stationPadBox: RimBox;
  /** 本次求解实际使用的 rim 允许区（底线 2 的受检框） */
  rimRegion: FreeRect;
  /**
   * 继续推近（减小 d）时先撞的约束：
   * 'station' = 站点占位先出自由矩形（会被面板挡）；'rim' = 岛缘
   * 先出 rim 允许区（贴画面边 / 进右栏背后）；'min' = 已到 D_MIN
   * 仍可行；'max' = D_MAX 仍不可行（退化兜底）；'none' = 探测步
   * 长内未撞到（不应出现）。
   */
  binding: 'station' | 'rim' | 'min' | 'max' | 'none';
  /** binding 撞上的边（binding 为 station/rim 时有效） */
  bindingEdge: 'top' | 'bottom' | 'left' | 'right' | null;
}

/** 小岛外廓：浅滩沿 ±8.55×±6.65、含 rim 树高 1.7（T5 起沿用） */
export const FIT_BOUNDS = { x: 8.55, z: 6.65, top: 1.7 };

/** 桌面：rim 离画面左/右/上边缘至少留的海面（px），ww R2-E8 反馈回调 */
export const RIM_SEA_MARGIN = 24;
/** 手机：rim 右缘与右栏左缘之间至少留的海面（px），ww R2-E8 反馈回调 */
export const RIM_RAIL_GAP = 16;
/** 手机：rim 左缘与画面左缘之间至少留的海面（px），ww R2-E8 追加回调
 *  （与右缘同值 16，两边对称收） */
export const RIM_PHONE_LEFT_GAP = 16;

/**
 * rim 允许区（底线 2 的受检框，画布像素）：rim 外廓 8 角在全部跟随
 * 目标下都必须落在此区内。
 * - 桌面：画面内缩 RIM_SEA_MARGIN（左/右/上）——岛缘不贴画面边、
 *   留一圈海；下沿 = 画面下沿（底边被底栏盖一截浅滩可接受，不设）。
 * - 手机（compact）：右沿止于右栏左缘 − RIM_RAIL_GAP——岛缘不藏到
 *   右栏背后、与栏之间留海；左沿内缩 RIM_PHONE_LEFT_GAP——左缘
 *   同样不贴画面边；上/下沿仍为画面边。右栏左缘 = 自由矩形右缘
 *   （measureFreeRect compact 口径：free.x + free.w 即 rail.left）。
 */
export function rimRegionFor(
  compact: boolean,
  w: number,
  h: number,
  free: FreeRect,
): FreeRect {
  if (compact) {
    const railLeft = free.x + free.w;
    return {
      x: RIM_PHONE_LEFT_GAP,
      y: 0,
      w: Math.max(0, railLeft - RIM_RAIL_GAP - RIM_PHONE_LEFT_GAP),
      h,
    };
  }
  return {
    x: RIM_SEA_MARGIN,
    y: RIM_SEA_MARGIN,
    w: Math.max(0, w - 2 * RIM_SEA_MARGIN),
    h: Math.max(0, h - RIM_SEA_MARGIN),
  };
}

/**
 * 站点占位（底线 1 的检测点，相对站锚点的世界偏移）：地砖半幅
 * 取全场最大的市场地砖（2.15×1.7 → 半 1.08×0.85）并留余量；
 * 高点 1.6 覆盖站点道具/摊棚的竖直占位（rim 树高 1.7 之内）。
 */
const STATION_PAD_X = 1.1;
const STATION_PAD_Z = 0.9;
const STATION_TOP = 1.6;

const FOV = 27;
const D_MIN = 14;
const D_MAX = 90;
/** 约束容差（px）：与 R8 的 1px 口径一致 */
const TOL = 1;

const CORNERS: THREE.Vector3[] = [];
for (const sx of [-1, 1])
  for (const sz of [-1, 1]) {
    CORNERS.push(new THREE.Vector3(sx * FIT_BOUNDS.x, 0, sz * FIT_BOUNDS.z));
    CORNERS.push(new THREE.Vector3(sx * FIT_BOUNDS.x, FIT_BOUNDS.top, sz * FIT_BOUNDS.z));
  }

/** 站点占位点：每站 6 点（锚点、地砖四角、高点），pad 标记是否占位扩展点 */
interface StationPt {
  p: THREE.Vector3;
  station: number;
  pad: boolean;
}
const STATION_PTS: StationPt[] = [];
for (let i = 0; i < 8; i++) {
  const a = stationAnchor(i);
  STATION_PTS.push({ p: new THREE.Vector3(a.x, 0, a.z), station: i, pad: false });
  for (const dx of [-STATION_PAD_X, STATION_PAD_X])
    for (const dz of [-STATION_PAD_Z, STATION_PAD_Z])
      STATION_PTS.push({ p: new THREE.Vector3(a.x + dx, 0, a.z + dz), station: i, pad: true });
  STATION_PTS.push({ p: new THREE.Vector3(a.x, STATION_TOP, a.z), station: i, pad: true });
}

interface Bbox {
  x: number;
  y: number;
  w: number;
  h: number;
}

function emptyBbox(): Bbox {
  return { x: Infinity, y: Infinity, w: -Infinity, h: -Infinity };
}
function growBbox(bb: Bbox, px: number, py: number): void {
  if (px < bb.x) bb.x = px;
  if (py < bb.y) bb.y = py;
  if (px > bb.x + bb.w) bb.w = px - bb.x;
  if (py > bb.y + bb.h) bb.h = py - bb.y;
}
function finishBbox(bb: Bbox): Bbox {
  return bb.w === -Infinity ? { x: 0, y: 0, w: 0, h: 0 } : bb;
}

function projectBbox(
  cam: THREE.PerspectiveCamera,
  base: THREE.Vector3,
  dir: THREE.Vector3,
  d: number,
  goal: THREE.Vector3,
  w: number,
  h: number,
): Bbox {
  cam.position.copy(base).addScaledVector(dir, d);
  cam.lookAt(goal);
  cam.updateMatrixWorld();
  const bb = emptyBbox();
  const v = new THREE.Vector3();
  for (const c of CORNERS) {
    v.copy(c).project(cam);
    growBbox(bb, ((v.x + 1) / 2) * w, ((1 - v.y) / 2) * h);
  }
  return finishBbox(bb);
}

interface Projection {
  /** base 目标（goals[0]）下的 rim 包围盒 */
  rim: Bbox;
  /** 全部目标下 rim 包围盒并集 */
  rimAll: Bbox;
  /** 全部目标下站锚点包围盒 */
  stationBox: Bbox;
  /** 全部目标下站占位点（锚点+扩展）包围盒 */
  stationPadBox: Bbox;
  /** 逐点投影（rim 角 / 站占位点），供约束判定与 binding 归因 */
  rimPts: { x: number; y: number }[];
  stationPts: { x: number; y: number; station: number; pad: boolean }[];
}

/** 在给定 base/距离下，对全部跟随目标投影 rim 角与站点占位点 */
function projectAll(
  cam: THREE.PerspectiveCamera,
  base: THREE.Vector3,
  dir: THREE.Vector3,
  d: number,
  goals: THREE.Vector3[],
  w: number,
  h: number,
): Projection {
  const rimAll = emptyBbox();
  const stationBox = emptyBbox();
  const stationPadBox = emptyBbox();
  const rimPts: Projection['rimPts'] = [];
  const stationPts: Projection['stationPts'] = [];
  let rim: Bbox = { x: 0, y: 0, w: 0, h: 0 };
  const v = new THREE.Vector3();
  cam.position.copy(base).addScaledVector(dir, d);
  goals.forEach((g, gi) => {
    cam.lookAt(g);
    cam.updateMatrixWorld();
    const gb = emptyBbox();
    for (const c of CORNERS) {
      v.copy(c).project(cam);
      const px = ((v.x + 1) / 2) * w;
      const py = ((1 - v.y) / 2) * h;
      growBbox(gb, px, py);
      growBbox(rimAll, px, py);
      rimPts.push({ x: px, y: py });
    }
    if (gi === 0) rim = finishBbox(gb);
    for (const s of STATION_PTS) {
      v.copy(s.p).project(cam);
      const px = ((v.x + 1) / 2) * w;
      const py = ((1 - v.y) / 2) * h;
      growBbox(stationPadBox, px, py);
      if (!s.pad) growBbox(stationBox, px, py);
      stationPts.push({ x: px, y: py, station: s.station, pad: s.pad });
    }
  });
  return {
    rim,
    rimAll: finishBbox(rimAll),
    stationBox: finishBbox(stationBox),
    stationPadBox: finishBbox(stationPadBox),
    rimPts,
    stationPts,
  };
}

function goalsFor(base: THREE.Vector3, mix: number): THREE.Vector3[] {
  const goals: THREE.Vector3[] = [base.clone()];
  for (let i = 0; i < 8; i++) {
    const a = stationAnchor(i);
    goals.push(new THREE.Vector3(a.x * mix + base.x, 0, a.z * mix + base.z));
  }
  return goals;
}

/** 站占位点全在自由矩形内（底线 1）且 rim 角全在 rim 允许区内（底线 2） */
function constraintsOk(proj: Projection, free: FreeRect, region: FreeRect): boolean {
  for (const p of proj.stationPts) {
    if (p.x < free.x - TOL || p.x > free.x + free.w + TOL) return false;
    if (p.y < free.y - TOL || p.y > free.y + free.h + TOL) return false;
  }
  for (const p of proj.rimPts) {
    if (p.x < region.x - TOL || p.x > region.x + region.w + TOL) return false;
    if (p.y < region.y - TOL || p.y > region.y + region.h + TOL) return false;
  }
  return true;
}

export function solveFit(opts: {
  /** 画布像素尺寸（= 视口，画布 fixed 铺满） */
  width: number;
  height: number;
  /** 自由矩形（画布像素坐标） */
  free: FreeRect;
  /** 跟随混合比（FOLLOW_MIX，按档位） */
  mix: number;
  /** 相机方向（DEFAULT_POS 归一化） */
  dir: THREE.Vector3;
  /** 手机横屏窄画布（决定 rim 允许区口径，见 rimRegionFor） */
  compact?: boolean;
  /** rim 允许区覆盖（缺省按 compact 口径由 rimRegionFor 给出） */
  rimRegion?: FreeRect;
}): FitResult {
  const { width: w, height: h, free, mix, dir } = opts;
  const region = opts.rimRegion ?? rimRegionFor(opts.compact ?? false, w, h, free);
  const fallbackBase = new THREE.Vector3(0, 0, 0.4);
  if (!(free.w > 40) || !(free.h > 40) || !(w > 0) || !(h > 0)) {
    const zero: RimBox = { x: 0, y: 0, w: 0, h: 0 };
    return {
      distance: 43,
      base: fallbackBase,
      rim: zero,
      fill: 0,
      screenFill: 0,
      rimAll: zero,
      stationBox: zero,
      stationPadBox: zero,
      rimRegion: region,
      binding: 'none',
      bindingEdge: null,
    };
  }
  const cam = new THREE.PerspectiveCamera(FOV, Math.max(0.5, w / h), 0.5, 400);
  const freeCx = free.x + free.w / 2;
  const freeCy = free.y + free.h / 2;
  const freeArea = free.w * free.h;

  /**
   * 居中求解：调 base.x/base.z 让 base 目标下 rim 包围盒中心与
   * (tcx, tcy) 重合。数值雅可比 + 固定点迭代（每步限幅 ±2 世界单位）。
   */
  const centerBase = (
    d: number,
    start: THREE.Vector3,
    tcx: number,
    tcy: number,
  ): THREE.Vector3 => {
    const base = start.clone();
    for (let iter = 0; iter < 6; iter++) {
      const bb = projectBbox(cam, base, dir, d, base, w, h);
      const ex = bb.x + bb.w / 2 - tcx;
      const ey = bb.y + bb.h / 2 - tcy;
      if (Math.abs(ex) < 0.5 && Math.abs(ey) < 0.5) break;
      const DELTA = 0.25;
      const bx = base.clone();
      bx.x += DELTA;
      const bbX = projectBbox(cam, bx, dir, d, bx, w, h);
      const bz = base.clone();
      bz.z += DELTA;
      const bbZ = projectBbox(cam, bz, dir, d, bz, w, h);
      // 雅可比：列 = base.x / base.z 单位移动引起的包围盒中心位移
      const j00 = (bbX.x + bbX.w / 2 - (bb.x + bb.w / 2)) / DELTA;
      const j10 = (bbX.y + bbX.h / 2 - (bb.y + bb.h / 2)) / DELTA;
      const j01 = (bbZ.x + bbZ.w / 2 - (bb.x + bb.w / 2)) / DELTA;
      const j11 = (bbZ.y + bbZ.h / 2 - (bb.y + bb.h / 2)) / DELTA;
      const det = j00 * j11 - j01 * j10;
      if (Math.abs(det) < 1e-6) break;
      let dx = (-ex * j11 + ey * j01) / det;
      let dz = (-j00 * ey + j10 * ex) / det;
      dx = THREE.MathUtils.clamp(dx, -2, 2);
      dz = THREE.MathUtils.clamp(dz, -2, 2);
      base.x += dx;
      base.z += dz;
    }
    return base;
  };

  interface Feasible {
    ok: boolean;
    base: THREE.Vector3;
    proj: Projection;
  }

  /**
   * 距离 d 是否可行：先以「rim 居中于自由矩形」为 base 投影；由实测
   * 两框（站点占位框、rim 并集框）算当前取景的可行平移区间——区间
   * 含 0 即两条底线已满足（框包含 ⟺ 逐点满足）；不含 0 则按区间
   * 中点平移取景中心后重投影再判（投影对基点位移只是近似刚性，
   * 单步落点有数 px 误差，故迭代至多 4 轮，最终以逐点复验为准）。
   * 区间为空（lo > hi）= 任何平移都救不了，判不可行。
   */
  const feasibleAt = (d: number): Feasible => {
    let base = centerBase(d, fallbackBase, freeCx, freeCy);
    let proj = projectAll(cam, base, dir, d, goalsFor(base, mix), w, h);
    for (let iter = 0; iter < 4; iter++) {
      const sp = proj.stationPadBox;
      const ra = proj.rimAll;
      const loX = Math.max(free.x - sp.x, region.x - ra.x);
      const hiX = Math.min(
        free.x + free.w - (sp.x + sp.w),
        region.x + region.w - (ra.x + ra.w),
      );
      const loY = Math.max(free.y - sp.y, region.y - ra.y);
      const hiY = Math.min(
        free.y + free.h - (sp.y + sp.h),
        region.y + region.h - (ra.y + ra.h),
      );
      if (loX > hiX + TOL || loY > hiY + TOL) return { ok: false, base, proj };
      if (loX <= 0 && hiX >= 0 && loY <= 0 && hiY >= 0) {
        return { ok: true, base, proj };
      }
      const rimCx = proj.rim.x + proj.rim.w / 2 + (loX + hiX) / 2;
      const rimCy = proj.rim.y + proj.rim.h / 2 + (loY + hiY) / 2;
      base = centerBase(d, base, rimCx, rimCy);
      proj = projectAll(cam, base, dir, d, goalsFor(base, mix), w, h);
    }
    return { ok: constraintsOk(proj, free, region), base, proj };
  };

  // 二分求最小可行距离（可行性随 d 增大单调变好：投影随距离收缩）
  let d: number;
  let solved: Feasible;
  const fMin = feasibleAt(D_MIN);
  if (fMin.ok) {
    d = D_MIN;
    solved = fMin;
  } else {
    const fMax = feasibleAt(D_MAX);
    if (!fMax.ok) {
      d = D_MAX;
      solved = fMax;
    } else {
      let lo = D_MIN;
      let hi = D_MAX;
      let best = fMax;
      for (let i = 0; i < 24; i++) {
        const mid = (lo + hi) / 2;
        const f = feasibleAt(mid);
        if (f.ok) {
          hi = mid;
          best = f;
        } else {
          lo = mid;
        }
      }
      d = hi;
      solved = best;
    }
  }

  // binding 归因：保持最终取景中心、把距离再压一步，看哪条底线先破
  let binding: FitResult['binding'] = 'none';
  let bindingEdge: FitResult['bindingEdge'] = null;
  if (d <= D_MIN + 1e-9 && solved.ok) {
    binding = 'min';
  } else if (!solved.ok) {
    binding = 'max';
  } else {
    const step = Math.max(0.5, d * 0.02);
    const dT = d - step;
    if (dT > D_MIN) {
      const rimCx = solved.proj.rim.x + solved.proj.rim.w / 2;
      const rimCy = solved.proj.rim.y + solved.proj.rim.h / 2;
      const baseT = centerBase(dT, solved.base, rimCx, rimCy);
      const projT = projectAll(cam, baseT, dir, dT, goalsFor(baseT, mix), w, h);
      let worst = TOL;
      for (const p of projT.stationPts) {
        const ov: [number, FitResult['bindingEdge']][] = [
          [free.x - p.x, 'left'],
          [p.x - (free.x + free.w), 'right'],
          [free.y - p.y, 'top'],
          [p.y - (free.y + free.h), 'bottom'],
        ];
        for (const [amount, edge] of ov) {
          if (amount > worst) {
            worst = amount;
            binding = 'station';
            bindingEdge = edge;
          }
        }
      }
      for (const p of projT.rimPts) {
        const ov: [number, FitResult['bindingEdge']][] = [
          [region.x - p.x, 'left'],
          [p.x - (region.x + region.w), 'right'],
          [region.y - p.y, 'top'],
          [p.y - (region.y + region.h), 'bottom'],
        ];
        for (const [amount, edge] of ov) {
          if (amount > worst) {
            worst = amount;
            binding = 'rim';
            bindingEdge = edge;
          }
        }
      }
    }
  }

  const { rim, rimAll, stationBox, stationPadBox } = solved.proj;
  return {
    distance: d,
    base: solved.base,
    rim,
    fill: (rim.w * rim.h) / freeArea,
    screenFill: (rim.w * rim.h) / (w * h),
    rimAll,
    stationBox,
    stationPadBox,
    rimRegion: region,
    binding,
    bindingEdge,
  };
}
