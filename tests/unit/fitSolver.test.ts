/**
 * fitSolver.test.ts —— 自适应取景求解器。
 *
 * R8 旧口径（已被 R2-E8 取代，仅留作对照）：填充（FIT_BOUNDS rim
 * 投影 ÷ 自由矩形）落 0.60–0.70 带、rim 整个塞进自由矩形、参考
 * 视口 d≈42.9/36.7、填充 ≈0.662/0.665。
 *
 * R2-E8 新口径（ww 定稿；本轮 E8 标「待定」，整屏 60% 下轮再验）：
 * 求解器在两条底线内把距离推到最小——
 *   底线 1：站占位框（锚点+地砖四角+高点，全部跟随目标下）落在
 *     自由矩形内（站点不被四角人物框/顶栏/底栏/手机右栏挡）；
 *   底线 2：rim 并集框落在 rim 允许区内（岛缘完整可见）。
 * ww 反馈回调（覆盖初版底线 2 的 rim 部分）：初版允许区 = 画面，
 * 桌面 rim 贴边（左/右 5px）、手机 rim 右缘藏右栏后约 70px；回调
 * 后允许区收紧——桌面左/右/上 ≥24px 海面（底边不设），手机右缘
 * 止于右栏左缘 −16px、左缘同样内缩 ≥16px（追加回调，两边对称
 * 收）。断言随之改为：rimAll ⊆ rimRegionFor 给出的允许区、
 * stationPadBox ⊆ 自由矩形；旧口径 fill 只作参考照报，参考视口
 * 钉住回调后的新解（d、fill）防回退。
 */
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import {
  solveFit,
  rimRegionFor,
  RIM_SEA_MARGIN,
  RIM_RAIL_GAP,
  RIM_PHONE_LEFT_GAP,
  type FreeRect,
} from '../../src/board/three/fitSolver';

const DIR = new THREE.Vector3(0, 21, 18).normalize();
const MIX = { desktop: 0.12, compact: 0.05 };

interface Case {
  name: string;
  w: number;
  h: number;
  phone: boolean;
  free: FreeRect;
}

const CASES: Case[] = [
  { name: 'phone-844x390', w: 844, h: 390, phone: true, free: { x: 0, y: 56, w: 591, h: 270 } },
  { name: 'phone-874x402', w: 874, h: 402, phone: true, free: { x: 0, y: 56, w: 612, h: 282 } },
  { name: 'phone-915x412', w: 915, h: 412, phone: true, free: { x: 0, y: 56, w: 640, h: 292 } },
  { name: 'phone-740x360', w: 740, h: 360, phone: true, free: { x: 0, y: 56, w: 490, h: 240 } },
  { name: 'desktop-1024x768', w: 1024, h: 768, phone: false, free: { x: 184, y: 72, w: 656, h: 503 } },
  { name: 'desktop-1280x800', w: 1280, h: 800, phone: false, free: { x: 206, y: 72, w: 868, h: 539 } },
  { name: 'desktop-1440x900', w: 1440, h: 900, phone: false, free: { x: 270, y: 72, w: 900, h: 639 } },
  { name: 'desktop-1600x1000', w: 1600, h: 1000, phone: false, free: { x: 206, y: 72, w: 1188, h: 739 } },
  { name: 'desktop-1920x1080', w: 1920, h: 1080, phone: false, free: { x: 350, y: 72, w: 1220, h: 807 } },
];

describe('solveFit — R2-E8 两条底线视口矩阵', () => {
  for (const c of CASES) {
    it(`${c.name}: 岛缘落在 rim 允许区内、站点占位不进面板区`, () => {
      const r = solveFit({
        width: c.w,
        height: c.h,
        free: c.free,
        mix: c.phone ? MIX.compact : MIX.desktop,
        dir: DIR,
        compact: c.phone,
      });
      const region = rimRegionFor(c.phone, c.w, c.h, c.free);
      expect(r.rimRegion).toEqual(region);
      // 底线 2（回调口径）：rim 并集框（全部跟随目标）在 rim 允许区
      // 内（1.5px 容差）——桌面左/右/上 ≥24px 海面、手机右缘不进
      // 右栏且留 ≥16px 海，都由这组包含断言一并钉住
      expect(r.rimAll.x).toBeGreaterThanOrEqual(region.x - 1.5);
      expect(r.rimAll.y).toBeGreaterThanOrEqual(region.y - 1.5);
      expect(r.rimAll.x + r.rimAll.w).toBeLessThanOrEqual(region.x + region.w + 1.5);
      expect(r.rimAll.y + r.rimAll.h).toBeLessThanOrEqual(region.y + region.h + 1.5);
      // 底线 1：站占位框在自由矩形内（站点不被面板挡）
      expect(r.stationPadBox.x).toBeGreaterThanOrEqual(c.free.x - 1.5);
      expect(r.stationPadBox.y).toBeGreaterThanOrEqual(c.free.y - 1.5);
      expect(r.stationPadBox.x + r.stationPadBox.w).toBeLessThanOrEqual(c.free.x + c.free.w + 1.5);
      expect(r.stationPadBox.y + r.stationPadBox.h).toBeLessThanOrEqual(c.free.y + c.free.h + 1.5);
      // 站锚点框自然也在自由矩形内
      expect(r.stationBox.x).toBeGreaterThanOrEqual(c.free.x - 1.5);
      expect(r.stationBox.x + r.stationBox.w).toBeLessThanOrEqual(c.free.x + c.free.w + 1.5);
      // binding 必须是真实约束而非兜底（仍在两条底线内推到最近；
      // fill/screenFill 随允许区收紧而回落，只在参考视口钉值照报）
      expect(['station', 'rim']).toContain(r.binding);
    });
  }

  it('参考视口回调新解：1280×800 桌面 d≈29.7、旧口径 fill≈1.55、rim 左/右海面 ≥24', () => {
    const r = solveFit({
      width: 1280,
      height: 800,
      free: { x: 206, y: 72, w: 868, h: 539 },
      mix: MIX.desktop,
      dir: DIR,
    });
    expect(Math.abs(r.distance - 29.7)).toBeLessThanOrEqual(1.0);
    expect(Math.abs(r.fill - 1.55)).toBeLessThanOrEqual(0.05);
    // ww 回调点名项：rim 离画面左/右/上至少 24px 海面（容差 1.5）
    expect(r.rimAll.x).toBeGreaterThanOrEqual(RIM_SEA_MARGIN - 1.5);
    expect(r.rimAll.y).toBeGreaterThanOrEqual(RIM_SEA_MARGIN - 1.5);
    expect(1280 - (r.rimAll.x + r.rimAll.w)).toBeGreaterThanOrEqual(RIM_SEA_MARGIN - 1.5);
  });

  it('参考视口回调新解：874×402 手机 d≈30.8、旧口径 fill≈1.02、rim 右缘与右栏海面 ≥16、左缘海面 ≥16', () => {
    const free: FreeRect = { x: 0, y: 56, w: 612, h: 282 };
    const r = solveFit({
      width: 874,
      height: 402,
      free,
      mix: MIX.compact,
      dir: DIR,
      compact: true,
    });
    expect(Math.abs(r.distance - 30.8)).toBeLessThanOrEqual(1.0);
    expect(Math.abs(r.fill - 1.02)).toBeLessThanOrEqual(0.05);
    // ww 回调点名项：rim 右缘完整在右栏（左缘 = free 右缘 612）左侧，
    // 且与栏之间至少留 RIM_RAIL_GAP 海面（容差 1.5）
    const railLeft = free.x + free.w;
    expect(railLeft - (r.rimAll.x + r.rimAll.w)).toBeGreaterThanOrEqual(RIM_RAIL_GAP - 1.5);
    // ww 追加回调点名项：rim 左缘离画面左缘至少 RIM_PHONE_LEFT_GAP
    // 海面（容差 1.5），不贴边
    expect(r.rimAll.x).toBeGreaterThanOrEqual(RIM_PHONE_LEFT_GAP - 1.5);
  });

  it('退化自由矩形不抛错、回兜底', () => {
    const r = solveFit({
      width: 1280,
      height: 800,
      free: { x: 0, y: 0, w: 0, h: 0 },
      mix: MIX.desktop,
      dir: DIR,
    });
    expect(r.distance).toBeGreaterThan(0);
  });

  it('确定性：同输入同输出', () => {
    const args = {
      width: 1440,
      height: 900,
      free: { x: 270, y: 72, w: 900, h: 639 },
      mix: MIX.desktop,
      dir: DIR,
    };
    const a = solveFit(args);
    const b = solveFit(args);
    expect(a.distance).toBe(b.distance);
    expect(a.fill).toBe(b.fill);
    expect(a.base.x).toBe(b.base.x);
    expect(a.base.z).toBe(b.base.z);
  });
});
