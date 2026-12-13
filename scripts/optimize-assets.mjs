/**
 * optimize-assets.mjs —— 资源瘦身（性能轮 P1）。一次性离线跑，产物入库：
 *
 *   node scripts/optimize-assets.mjs
 *
 * 1) 卡面插画 src/assets/cards/*.png（512px 透明 PNG，原稿保留不打包）
 *    → 同名 .webp（有损 q80 + alpha q90）。cardArt.ts 只 import .webp。
 * 2) public/models/*.glb（Kenney CC0）：
 *    - 角色模型只保留 idle 动画（Piece.tsx 只采 idle 的一帧定格），
 *      其余 walk/run/emote 等动画轨道全部删掉——角色文件的大头；
 *    - dedup + prune + 顶点量化（KHR_mesh_quantization，three 原生
 *      支持，无需解码器，离线也能用）。
 *    原始 GLB 先备份到 art-src/models-original/（已存在则从备份重跑，幂等）。
 */
import { existsSync, mkdirSync, readdirSync, statSync, copyFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, quantize, resample } from '@gltf-transform/functions';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const kb = (n) => `${(n / 1024).toFixed(1)} KB`;

async function cards() {
  const dir = join(root, 'src/assets/cards');
  let before = 0;
  let after = 0;
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.png'))) {
    const src = join(dir, f);
    const out = join(dir, f.replace(/\.png$/, '.webp'));
    await sharp(src)
      .webp({ quality: 80, alphaQuality: 90, effort: 6, smartSubsample: true })
      .toFile(out);
    before += statSync(src).size;
    after += statSync(out).size;
  }
  console.log(`cards: ${kb(before)} → ${kb(after)}`);
}

async function models() {
  const dir = join(root, 'public/models');
  const backup = join(root, 'art-src/models-original');
  mkdirSync(backup, { recursive: true });
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
  let before = 0;
  let after = 0;
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.glb'))) {
    const dst = join(dir, f);
    const orig = join(backup, f);
    if (!existsSync(orig)) copyFileSync(dst, orig);
    const doc = await io.read(orig);
    if (f.startsWith('character-')) {
      for (const anim of doc.getRoot().listAnimations()) {
        if (anim.getName() !== 'idle') anim.dispose();
      }
    }
    await doc.transform(
      resample(),
      dedup(),
      prune(),
      quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12 }),
    );
    await io.write(dst, doc);
    before += statSync(orig).size;
    after += statSync(dst).size;
  }
  console.log(`models: ${kb(before)} → ${kb(after)}`);
}

await cards();
await models();
