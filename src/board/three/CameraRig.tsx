/**
 * CameraRig.tsx —— drei OrbitControls + 每帧 target.lerp 轻跟随当前棋子
 * （借 monopoly-3d CameraRig 的写法：limit 俯角/远近 + 阻尼）。
 * 焦点模式借 closing-quest：auto（总览/跟当前站）/ spinner（转盘推近特写，
 * 落定后缓回俯视）；resetKey 变化时平滑回默认视角（DOM「回默认视角」按钮）。
 * 孩子一上手拖动（onStart）就打断回位/推近，相机永远归孩子管。
 */
import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { stationAnchor } from './positions';

export type CameraFocus = 'auto' | 'spinner';

/** 默认机位：约 50° 斜俯视 + 窄 FOV 27（ART_3D §9.2 高角度斜俯视、窄视角、
 *  「桌上模型」沙盘感），全岛 + 一圈水面入画，画面略上移给底部 overlay 让位 */
const DEFAULT_POS = new THREE.Vector3(0, 21, 18);
const DEFAULT_TARGET = new THREE.Vector3(0, 0, 0.4);
/** 转盘推近：注视岛心转盘上沿，相机降到更低更近（仍在 OrbitControls 限制内，
 *  距离随窄 FOV 同比例拉远：旧 6.6/5.9@fov37 → 约 9.4/8.3@fov27） */
const SPINNER_TARGET = new THREE.Vector3(0, 0.5, -0.4);
const SPINNER_POS = new THREE.Vector3(0, 9.4, 8.3);

export function CameraRig({
  followStation,
  resetKey,
  focus = 'auto',
  compact = false,
  onUserGesture,
}: {
  /** 当前行动者所在站（轻跟随目标；null = 总览） */
  followStation: number | null;
  resetKey: number;
  /** 'spinner' = 转盘演出中，推近岛心；回 'auto' 时缓回俯视 */
  focus?: CameraFocus;
  /** M4.5.6 手机横屏窄画布：镜头更近、更贴近当前棋子（对准自己的棋子） */
  compact?: boolean;
  /** 用户拖动/捏合起手 → 打断推近（Scene 用来跳过转盘演出） */
  onUserGesture?: () => void;
}) {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const goal = useRef(new THREE.Vector3().copy(DEFAULT_TARGET));
  const resetting = useRef(false);
  const returning = useRef(false); // 推近结束后缓回默认机位
  const invalidate = useThree((s) => s.invalidate);
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);

  // 窄画布自动拉远：保证岛宽（含水面一圈）能完整入画；
  // 手机横屏（compact）相反——镜头推近 0.8 倍，棋子更大、岛站得下即可
  const aspect = size.width / Math.max(1, size.height);
  const fit = Math.min(1.9, Math.max(1, 1.3 / aspect)) * (compact ? 0.8 : 1);
  const homePos = useRef(
    new THREE.Vector3().copy(DEFAULT_POS).multiplyScalar(fit),
  ).current;
  const spinnerPos = useRef(
    new THREE.Vector3().copy(SPINNER_POS).multiplyScalar(Math.min(fit, 1.5)),
  ).current;

  // 首帧把相机摆到适配距离（Canvas prop 给的是桌面默认值）
  useEffect(() => {
    camera.position.copy(homePos);
    invalidate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 「回默认视角」：开始回正动画
  useEffect(() => {
    if (resetKey > 0) {
      resetting.current = true;
      invalidate();
    }
  }, [resetKey, invalidate]);

  // 跟随目标 / 焦点变化时请求渲染；转盘落定回 auto → 缓回默认机位
  const prevFocus = useRef(focus);
  useEffect(() => {
    if (prevFocus.current === 'spinner' && focus === 'auto') returning.current = true;
    prevFocus.current = focus;
    invalidate();
  }, [followStation, focus, invalidate]);

  useFrame(() => {
    const c = controlsRef.current;
    if (!c) return;

    if (resetting.current) {
      // 回正：相机位置与注视点都缓动回默认，到位即停
      c.object.position.lerp(homePos, 0.09);
      c.target.lerp(DEFAULT_TARGET, 0.12);
      c.update();
      invalidate();
      if (
        c.object.position.distanceTo(homePos) < 0.05 &&
        c.target.distanceTo(DEFAULT_TARGET) < 0.05
      ) {
        resetting.current = false;
      }
      return;
    }

    // 注视点：转盘特写 / 岛心与当前站的 45% 混合点（借 monopoly-3d 轻跟随）
    if (focus === 'spinner') {
      goal.current.copy(SPINNER_TARGET);
      returning.current = false;
    } else if (followStation !== null) {
      const a = stationAnchor(followStation);
      const mix = compact ? 0.72 : 0.45;
      goal.current.set(a.x * mix, 0, a.z * mix + 0.4);
    } else {
      goal.current.copy(DEFAULT_TARGET);
    }

    const lerpK = focus === 'spinner' ? 0.1 : 0.05;
    const prev = c.target.distanceToSquared(goal.current);
    c.target.lerp(goal.current, lerpK);

    // 机位：推近转盘 / 落定缓回俯视；平时位置交给孩子（OrbitControls）
    let posMoving = false;
    const posGoal =
      focus === 'spinner' ? spinnerPos : returning.current ? homePos : null;
    if (posGoal) {
      c.object.position.lerp(posGoal, focus === 'spinner' ? 0.08 : 0.07);
      const d = c.object.position.distanceTo(posGoal);
      posMoving = d > 0.08;
      if (!posMoving && returning.current) returning.current = false;
    }

    c.update();
    if (prev > 0.0004 || posMoving) invalidate(); // 还在动就继续渲染，停住不耗帧
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      enablePan={false}
      minPolarAngle={0.62}
      maxPolarAngle={1.05}
      minDistance={12}
      maxDistance={40}
      onStart={() => {
        resetting.current = false;
        returning.current = false; // 孩子自己拖了就不打断
        onUserGesture?.();
      }}
    />
  );
}
