/**
 * StationTile.tsx —— 站点地砖：圆角厚积木块 + 站点识别色点 +
 * 当前站微抬 + 底部发光圈。菜市场地块放大（1.5–2×，全场最显眼）。
 */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type * as THREE from 'three';
import { RoundedBox } from '@react-three/drei';
import type { BoardStation } from '../BoardView';
import { stationAnchor } from './positions';
import { PALETTE, SCENE, STATION_COLORS, TOY_MAT } from './materials';

const TILE_Y = 0.16; // 地砖中心高度（顶面 = 0.28）
/** 当前站抬起量；棋子（Piece）同步抬起同样的量，脚才不会陷进地砖 */
export const STATION_LIFT = 0.12;
/** 抬起/落下的缓动速度（指数趋近，1/s） */
export const LIFT_RATE = 10;

export function StationTile({
  station,
  shadows,
}: {
  station: BoardStation;
  shadows: boolean;
}) {
  const { x, z, yaw } = stationAnchor(station.index);
  const isMarket = station.id === 'market';
  const w = isMarket ? 2.15 : 1.32;
  const d = isMarket ? 1.7 : 1.18;
  const target = station.isCurrent ? STATION_LIFT : 0;
  // R13.4：抬起量缓动（原来是瞬间跳起）；地砖和色点一起放进 lifted 组里抬
  const lifted = useRef<THREE.Group>(null);
  const cur = useRef(target);
  useFrame(({ invalidate }, dt) => {
    const g = lifted.current;
    if (!g) return;
    const d = target - cur.current;
    if (Math.abs(d) < 0.0005) {
      if (cur.current !== target) {
        cur.current = target;
        g.position.y = target;
      }
      return;
    }
    cur.current += d * (1 - Math.exp(-LIFT_RATE * Math.min(dt, 1 / 30)));
    g.position.y = cur.current;
    invalidate();
  });
  const y = TILE_Y;
  const accent = STATION_COLORS[station.index % STATION_COLORS.length];

  return (
    <group position={[x, 0, z]} rotation-y={yaw} name={`tile-${station.index}`}>
      {/* 当前站发光圈（地砖底下透出的一圈光；要高于路面底带 0.09） */}
      {station.isCurrent && (
        <mesh position-y={0.115} rotation-x={-Math.PI / 2}>
          <ringGeometry args={[Math.max(w, d) * 0.68, Math.max(w, d) * 0.86, 40]} />
          <meshBasicMaterial color={PALETTE.yellow} transparent opacity={0.85} />
        </mesh>
      )}

      <group ref={lifted} position-y={cur.current}>
      {/* 圆角厚地砖（积木感） */}
      <RoundedBox
        args={[w, 0.24, d]}
        radius={0.09}
        smoothness={3}
        position-y={y}
        castShadow={shadows}
        receiveShadow={shadows}
      >
        <meshStandardMaterial
          color={SCENE.tileStation}
          emissive={station.isCurrent ? accent : '#000000'}
          emissiveIntensity={station.isCurrent ? 0.12 : 0}
          {...TOY_MAT}
        />
      </RoundedBox>

      {/* 站点识别色点（不放文字：一块斜放的小圆片） */}
      <mesh position-y={y + 0.125} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[isMarket ? 0.3 : 0.2, 24]} />
        <meshStandardMaterial color={accent} {...TOY_MAT} />
      </mesh>
      </group>
    </group>
  );
}
