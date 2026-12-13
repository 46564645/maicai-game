/**
 * boot.ts —— 首次打开的启动编排（无 DOM；splash.ts 订阅刷 DOM，
 * App 回报首帧/挂载暖机场景）。
 *
 * 收缓冲页（status → 'ready'）—— 性能轮 P2 改为「渐进启动」：
 *   1. assetsDone —— ui 档（首局必见卡图）跑完且 0 失败；硬闸
 *   2. framePainted —— App 首帧真实上屏（双 rAF 回执，不是定时器）；硬闸
 *   3. sceneDone —— SceneWarmup 实渲出 3D 场景首帧；改为「软闸」：
 *      1、2 都绿后最多再等 SCENE_GRACE_MS，让着色器编译尽量落在缓冲页
 *      底下；到点仍未出帧就先收页，暖机在标题页/选角页后台继续
 *      （孩子在那两页至少停留数秒，3D 一般早已就绪）。
 *   board 档（3D 分包/GLB/HDR）在 ui 档之后后台拉，不再挡缓冲页。
 * 错误（status 'error'）：任一资源失败 / STALL_MS 零进展 / 断网 /
 * CAP_MS 总超时 → splash 亮英文错误卡 + Try again；错误后若资源
 * 其实跑完了会自愈成 ready（不困页面），Try again 手动重跑整单。
 */
import { loadGameAssets, wants3DBoard } from './loadAssets';
import { markBoard3DFailed } from './board/three/webgl';

export type BootStatus = 'loading' | 'ready' | 'error';
export type BootErrorKind = 'fail' | 'stall' | 'offline';

export interface BootSnapshot {
  status: BootStatus;
  /** done/total = ui 档（缓冲页闸门）真实完成条数 / 总条数 */
  done: number;
  total: number;
  errorKind: BootErrorKind | null;
  sceneWanted: boolean;
  sceneDone: boolean;
}

const STALL_MS = 12_000; // 资源阶段 12s 没有任何一条落定 → 判卡死
const SCENE_MS = 8_000; // 暖机挂载后 8s 没出首帧 → 本局回退 2D
const CAP_MS = 30_000; // 总兜底：30s 未 ready 一律亮错误卡
const SCENE_GRACE_MS = 1_200; // 软闸：ui 档 + 首帧就绪后，最多再等场景首帧这么久

let snap: BootSnapshot = {
  status: 'loading',
  done: 0,
  total: 0,
  errorKind: null,
  sceneWanted: false,
  sceneDone: false,
};

// —— 内部闸门/计时 ——
let assetsDone = false;
let framePainted = false;
let sceneMounted = false;
let runId = 0; // 每次 retry 递增，过期 run 的回报直接丢
let stallTimer = 0;
let capTimer = 0;
let sceneTimer = 0;
let graceTimer = 0;
let graceOver = false;
let started = false;

const listeners = new Set<(s: BootSnapshot) => void>();

/** App 只关心暖机闸门两位——进度每次跳动都换 snap，
 *  单独缓存这个派生快照，字段没变不换引用（uSES 不触发重渲染） */
let gateSnap = { sceneWanted: false, sceneDone: false };

function emit(): void {
  if (
    gateSnap.sceneWanted !== snap.sceneWanted ||
    gateSnap.sceneDone !== snap.sceneDone
  ) {
    gateSnap = { sceneWanted: snap.sceneWanted, sceneDone: snap.sceneDone };
  }
  snap = { ...snap };
  listeners.forEach((fn) => fn(snap));
}

export function subscribeBoot(fn: (s: BootSnapshot) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function getBoot(): BootSnapshot {
  return snap;
}

export function getSceneGate(): { sceneWanted: boolean; sceneDone: boolean } {
  return gateSnap;
}

function armStall(): void {
  window.clearTimeout(stallTimer);
  stallTimer = window.setTimeout(() => fail('stall'), STALL_MS);
}

function fail(kind: BootErrorKind): void {
  if (snap.status === 'ready') return; // 已收页不回退
  snap = { ...snap, status: 'error', errorKind: kind };
  window.clearTimeout(stallTimer);
  emit();
}

function checkReady(): void {
  if (snap.status === 'ready' || !assetsDone || !framePainted) return;
  if (!snap.sceneDone && !graceOver) {
    // 软闸：给暖机一小段宽限，让首帧/着色器编译尽量藏在缓冲页底下
    if (!graceTimer) {
      graceTimer = window.setTimeout(() => {
        graceOver = true;
        checkReady();
      }, SCENE_GRACE_MS);
    }
    return;
  }
  window.clearTimeout(stallTimer);
  window.clearTimeout(capTimer);
  window.clearTimeout(graceTimer);
  snap = { ...snap, status: 'ready', errorKind: null, done: snap.total };
  emit();
}

async function runLoad(myRun: number): Promise<void> {
  let failed: string[];
  try {
    const { ui, board } = loadGameAssets((done, total) => {
      if (myRun !== runId) return;
      armStall(); // 有进展即续命
      snap = { ...snap, done, total };
      emit();
    });
    // board 档只记录：失败不亮缓冲页错误卡（缓冲页可能早已收起），
    // 正式棋盘挂载时会按同一批 URL 重取，BoardMount 自有错误卡 + Try again
    void board.then((r) => {
      if (r.failed.length > 0) console.warn('3D 资源后台预载有失败条目：', r.failed);
    });
    failed = (await ui).failed;
  } catch (e) {
    console.warn('资源加载器异常：', e);
    if (myRun === runId) fail('fail');
    return;
  }
  if (myRun !== runId) return;
  if (failed.length > 0) {
    fail('fail');
    return;
  }
  assetsDone = true;
  checkReady();
}

/** main.tsx 挂载前经 splash.initSplash() 调用；幂等 */
export function startBoot(): void {
  if (started) return;
  started = true;
  const want = wants3DBoard();
  snap = {
    ...snap,
    sceneWanted: want,
    sceneDone: !want, // 不走 3D → 场景闸先天满足
  };
  armStall();
  capTimer = window.setTimeout(() => fail('stall'), CAP_MS);
  window.addEventListener('offline', () => fail('offline'));
  void runLoad(runId);
}

/** Try again：清错重跑整单（HTTP/分包缓存让已过条目秒回） */
export function retryBoot(): void {
  if (snap.status === 'ready') return;
  runId += 1;
  assetsDone = false;
  snap = { ...snap, status: 'loading', errorKind: null, done: 0 };
  emit();
  armStall();
  capTimer = window.setTimeout(() => fail('stall'), CAP_MS);
  void runLoad(runId);
}

/** App 双 rAF 回执：首帧真实上屏（幂等） */
export function reportFirstFrame(): void {
  if (framePainted) return;
  framePainted = true;
  checkReady();
}

/** 暖机场景挂载成功（开始计首帧超时；幂等） */
export function reportSceneMounted(): void {
  if (sceneMounted) return;
  sceneMounted = true;
  sceneTimer = window.setTimeout(() => {
    console.warn('3D 场景首帧超时，本局回退 2D');
    markBoard3DFailed();
    reportSceneFailed();
  }, SCENE_MS);
}

/** 暖机场景真实渲出第一帧（幂等） */
export function reportSceneFrame(): void {
  if (snap.sceneDone) return;
  window.clearTimeout(sceneTimer);
  snap = { ...snap, sceneDone: true };
  emit();
  checkReady();
}

/** 暖机场景报错/超时 → 记 3D 不可用并放行场景闸（幂等） */
export function reportSceneFailed(): void {
  markBoard3DFailed();
  reportSceneFrame(); // 场景闸放行（棋盘届时直落 2D）
}
