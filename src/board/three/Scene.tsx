/**
 * Scene.tsx —— 3D 场景组装：暖色主光 + 柔和环境光、岛、街道环路、棋子、
 * 岛缘小树/石头点缀、中央天气转盘（M4.5.3，转时相机推近）、相机、画质桥。
 * 风格：圆润低模玩具感，暖光不刺眼；背景渐变由 .board3d 的 CSS 提供
 * （canvas 透明），场景内不放文字。
 */
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import type { BoardViewProps } from '../BoardView';
import { SCENE, TOY_MAT } from './materials';
import { Island } from './Island';
import { StreetLoop } from './StreetLoop';
import { StationProps } from './StationProps';
import { Piece } from './Piece';
import { WeatherSpinner3D } from './WeatherSpinner3D';
import type { SpinCtl } from './WeatherSpinner3D';
import { CoinFly } from './CoinFly';
import { CameraRig } from './CameraRig';
import { useQuality } from './QualityProvider';
import { useAmbient } from './ambient';

/** 画质桥：把 context 档位同步到 renderer（低档关阴影、锁 dpr） */
function QualityBridge() {
  const { quality, setQuality } = useQuality();
  const gl = useThree((s) => s.gl);
  const setDpr = useThree((s) => s.setDpr);

  useEffect(() => {
    gl.shadowMap.enabled = quality === 'high';
    setDpr(quality === 'high' ? Math.min(window.devicePixelRatio, 1.75) : 1);
  }, [quality, gl, setDpr]);

  // 持续掉帧 → 自动降低档（仍不行时 BoardMount 的看门狗/报错兜底回 2D）
  return <PerformanceMonitor onDecline={() => setQuality('low')} />;
}

/** 岛缘小树：圆锥树冠 + 圆柱树干，树冠轻轻摇（ART_3D §8.6） */
function Tree({ x, z, s = 1, shadows }: { x: number; z: number; s?: number; shadows: boolean }) {
  const crown = useRef<THREE.Group>(null);
  const phase = x * 0.7 + z * 1.3;
  useAmbient(80, (t) => {
    if (crown.current) {
      crown.current.rotation.z = Math.sin(t * 0.9 + phase) * 0.05;
      crown.current.rotation.x = Math.sin(t * 0.7 + phase * 1.3) * 0.03;
    }
  });
  return (
    <group position={[x, 0, z]} scale={s}>
      <mesh position-y={0.28} castShadow={shadows}>
        <cylinderGeometry args={[0.09, 0.12, 0.55, 10]} />
        <meshStandardMaterial color={SCENE.trunk} {...TOY_MAT} />
      </mesh>
      <group ref={crown}>
        <mesh position-y={0.82} castShadow={shadows}>
          <coneGeometry args={[0.42, 0.9, 12]} />
          <meshStandardMaterial color={SCENE.leaf} {...TOY_MAT} />
        </mesh>
        <mesh position-y={1.28} castShadow={shadows}>
          <coneGeometry args={[0.28, 0.6, 12]} />
          <meshStandardMaterial color={SCENE.leaf} {...TOY_MAT} />
        </mesh>
      </group>
    </group>
  );
}

/** 小云朵：棉花糖状，慢慢漂（ART_3D §8.6） */
function Cloud({ p, s }: { p: readonly [number, number, number]; s: number }) {
  const g = useRef<THREE.Group>(null);
  useAmbient(110, (t) => {
    if (g.current) {
      g.current.position.x = p[0] + Math.sin(t * 0.1 + p[2]) * 1.3;
      g.current.position.y = p[1] + Math.sin(t * 0.16 + p[0]) * 0.3;
    }
  });
  return (
    <group ref={g} position={[p[0], p[1], p[2]]} scale={[s, s * 0.62, s]}>
      <mesh>
        <sphereGeometry args={[0.9, 14, 10]} />
        <meshStandardMaterial color="#FFF8EE" roughness={1} metalness={0} />
      </mesh>
      <mesh position={[0.95, -0.12, 0]}>
        <sphereGeometry args={[0.6, 14, 10]} />
        <meshStandardMaterial color="#FFF8EE" roughness={1} metalness={0} />
      </mesh>
      <mesh position={[-0.9, -0.15, 0.1]}>
        <sphereGeometry args={[0.55, 14, 10]} />
        <meshStandardMaterial color="#FFF8EE" roughness={1} metalness={0} />
      </mesh>
    </group>
  );
}

export function Scene({
  board,
  resetKey,
}: {
  board: BoardViewProps;
  resetKey: number;
}) {
  const { quality } = useQuality();
  const shadows = quality === 'high';
  // 转盘演出 → 相机焦点（推近）；孩子一拖动画布 → skip 跳过演出
  const [spinning, setSpinning] = useState(false);
  const spinCtl = useRef<SpinCtl>({ skip: () => {} });

  return (
    <>
      {/* 暖色主光 + 柔和环境光（ART_3D §4） */}
      <ambientLight intensity={0.6} color="#FFF1DD" />
      <hemisphereLight args={['#CFE8F5', '#F7E8D0', 0.45]} />
      <directionalLight
        position={[7, 12, 6]}
        intensity={1.15}
        color="#FFE3B8"
        castShadow={shadows}
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-10}
        shadow-camera-right={10}
        shadow-camera-top={10}
        shadow-camera-bottom={-10}
        shadow-bias={-0.0004}
      />
      <directionalLight position={[-6, 7, -5]} intensity={0.28} color="#CFE0FF" />

      <fog attach="fog" args={['#E7F1F7', 36, 72]} />

      <Island shadows={shadows} />
      <StreetLoop stations={board.stations} shadows={shadows} />
      {board.stations.map((s) => (
        <StationProps key={s.id} station={s} shadows={shadows} />
      ))}
      <WeatherSpinner3D
        weather={board.weather}
        shadows={shadows}
        onSpinChange={setSpinning}
        spinCtl={spinCtl}
      />

      {/* 岛缘点缀：几棵树 + 石头 + 花（不堆满） */}
      <Tree x={-6.7} z={-4.4} s={1.05} shadows={shadows} />
      <Tree x={6.8} z={-4.6} s={0.85} shadows={shadows} />
      <Tree x={-6.6} z={4.6} s={0.9} shadows={shadows} />
      <Tree x={6.7} z={4.5} s={1.15} shadows={shadows} />
      <mesh position={[-5.9, 0.16, 5.0]} castShadow={shadows}>
        <sphereGeometry args={[0.22, 12, 10]} />
        <meshStandardMaterial color={SCENE.stone} {...TOY_MAT} />
      </mesh>
      <mesh position={[6.1, 0.13, -5.0]} castShadow={shadows}>
        <sphereGeometry args={[0.18, 12, 10]} />
        <meshStandardMaterial color={SCENE.stone} {...TOY_MAT} />
      </mesh>
      {[
        [-5.4, -4.9],
        [5.6, 4.9],
        [0.4, 5.15],
      ].map(([fx, fz], i) => (
        <group key={i} position={[fx, 0, fz]}>
          <mesh position-y={0.1}>
            <sphereGeometry args={[0.09, 10, 8]} />
            <meshStandardMaterial color={SCENE.flower} {...TOY_MAT} />
          </mesh>
          <mesh position-y={0.035}>
            <cylinderGeometry args={[0.02, 0.02, 0.1, 6]} />
            <meshStandardMaterial color={SCENE.leaf} {...TOY_MAT} />
          </mesh>
        </group>
      ))}

      {/* 两朵小云：压扁的圆球拼的棉花糖云，慢慢漂给天空一点活气 */}
      <Cloud p={[-10.5, 5.2, -8]} s={0.9} />
      <Cloud p={[10.5, 6.2, -7]} s={0.75} />

      {/* 硬币飞行动画：最近一次得失币（流水派生） */}
      <CoinFly fx={board.fx} stationIndex={board.stationIndex} pawns={board.pawns} />

      {/* 4 枚棋子：同站 2×2 站位，当前行动者高亮 */}
      {board.pawns.map((p, i) => (
        <Piece
          key={p.playerId}
          pawn={p}
          stationIndex={board.stationIndex}
          slot={i}
          active={p.playerId === board.activePlayerId}
          shadows={shadows}
        />
      ))}

      <CameraRig
        followStation={board.stationIndex}
        resetKey={resetKey}
        focus={spinning ? 'spinner' : 'auto'}
        compact={board.compact ?? false}
        onUserGesture={() => spinCtl.current.skip()}
      />
      <QualityBridge />
    </>
  );
}
