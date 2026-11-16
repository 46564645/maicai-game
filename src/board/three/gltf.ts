/**
 * gltf.ts —— GLB 加载 / 克隆 / 换色工具（DEVELOPMENT §9.1、§9.3）。
 * - useGLTF 缓存原始 scene；每个用处用 SkeletonUtils.clone 克隆（蒙皮与普通网格通用）。
 * - Kenney 全包共用一张 colormap：对网格做「乘算换色」会把肤色也染掉，
 *   所以棋子做法是给身体 mesh 换成玩家色的纯色材质（像穿着玩家色外套），
 *   头/脸保留原贴图，既统一又一眼认出「这是谁」。
 */
import { useMemo } from 'react';
import { createElement } from 'react';
import * as THREE from 'three';
import { useGLTF } from '@react-three/drei';
import { SkeletonUtils } from 'three-stdlib';

/** 加载并克隆一份可独立摆放的场景（克隆结果按 path+scene 记忆） */
export function useClonedScene(path: string): THREE.Group {
  const { scene } = useGLTF(`./models/${path}`);
  return useMemo(() => SkeletonUtils.clone(scene) as THREE.Group, [scene]);
}

/** 递归设置投影/接收阴影 */
export function setShadows(root: THREE.Object3D, cast: boolean, receive = false): void {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      m.castShadow = cast;
      m.receiveShadow = receive;
    }
  });
}

/**
 * 把指定名字的 mesh 换成玩家色的纯色玩具材质（保留原 roughness）。
 * 用于棋子「身体」染色；未命中的 mesh（如 head-mesh 的脸）保持原样。
 */
export function tintMeshes(
  root: THREE.Object3D,
  hex: string,
  meshNames: readonly string[],
): void {
  const color = new THREE.Color(hex);
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !meshNames.includes(m.name)) return;
    const src = (
      Array.isArray(m.material) ? m.material[0] : m.material
    ) as THREE.MeshStandardMaterial | undefined;
    m.material = new THREE.MeshStandardMaterial({
      color,
      roughness: src?.roughness ?? 0.85,
      metalness: 0,
    });
  });
}

/** 静态道具组件：克隆 + 阴影；属性直接透传给 primitive（.ts 文件用 createElement） */
export function Model({
  path,
  shadows = true,
  ...props
}: {
  path: string;
  shadows?: boolean;
} & Record<string, unknown>) {
  const obj = useClonedScene(path);
  useMemo(() => setShadows(obj, shadows, true), [obj, shadows]);
  return createElement('primitive', { object: obj, ...props });
}
