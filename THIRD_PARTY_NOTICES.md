# THIRD_PARTY_NOTICES.md —— 第三方代码与素材声明

本项目按 `docs/DEVELOPMENT.md` §7 登记所有借用的第三方代码与素材。
**绝不拷贝**无许可证或闭源项目（discover-china、Island Tycoon、AdriaIsland、
Eco Mountain Party、HeapPlay、Craft 等）的代码、模型、贴图、音效——它们只作形式参考。

## 一、借用的 MIT 代码（保留版权与许可声明）

### 1. Closing Quest（経理の1年間）
- 项目：https://github.com/kiwamizamurai/closing-quest
- 许可：MIT License，Copyright (c) 2026 kiwamizamurai
- 借用内容（移植/改写思路与片段，非整文件拷贝）：
  - `src/render/renderer.ts` 的 high/low 画质档做法（低档关阴影、DPR=1）→ `src/board/three/QualityProvider.tsx`、`src/board/three/Scene.tsx` 的 `QualityBridge`
  - 按需渲染（`wake()` 思路）→ `<Canvas frameloop="demand">` + `invalidate()` 驱动
  - `cameraRig.ts` 的相机焦点模式（overview/roulette/pawn 切换思路）→ `src/board/three/CameraRig.tsx` 的 `focus: 'auto' | 'spinner'`
  - `roulette.ts` 的「结果先定只演出」转盘写法（目标角 = 整圈 + 前向差值、指数缓停曲线
    `k=(1-e^{-t/τ})/(1-e^{-dur/τ})`、canvas 画分区盘面、销钉拨动固定指针的弹簧抖动）
    → `src/board/three/spinMath.ts`、`src/board/three/WeatherSpinner3D.tsx`
    （分区改为 3 个天气图标、图标为独立网格做落定弹跳、销钉拨动简化为过点脉冲）
- **未使用**其 `public/assets/art/` 插画（归属不完全清楚，一律不用）。

### 2. monopoly-3d（3D 地产大亨）
- 项目：https://github.com/haskaomni/monopoly-3d
- 许可：MIT License，Copyright (c) 2026 haskaomni
- 借用内容（改写思路与小段代码）：
  - `src/components/CameraRig.tsx` 的 drei `OrbitControls` + 每帧 `target.lerp` 轻跟随当前玩家（限制俯角与远近）→ `src/board/three/CameraRig.tsx`
  - `src/components/positions.ts` 的格子坐标锚点 + 同格多棋子 2×2 错位（`tileAnchor` 思路）→ `src/board/three/positions.ts`
  - `Piece.tsx` 逐站小跳动画思路（M4.5.2 棋子走站动画借用，未用 gsap——按项目约定手写 `useFrame` 插值）

两份许可证原文（同一 MIT 文本）：

```
MIT License

Copyright (c) 2026 kiwamizamurai (Closing Quest)
Copyright (c) 2026 haskaomni (monopoly-3d)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## 二、CC0 素材登记（署名非必须，在此记录来源）

素材清单见 `/workspace/maicai-3d-assets/ASSETS.md`（各包 License.txt 已核对为 CC0）。
**M4.5.2 已拷入 GLB 到 `public/models/`**（共 30 个文件，约 2.4MB；M4.5.3 已把各包 `Textures/colormap.png` 内嵌进对应 GLB）。
**M4.5.5 再补入各包源贴图 `colormap.png` 到 `public/models/textures/{mini-characters,mini-shop,food-kit}/colormap.png`**（Kenney CC0，与 GLB 内嵌为同一张分色图集；build 后随 dist 一并发出，可在 `./models/textures/<包>/colormap.png` 加载）：

| 包 | 来源 | 许可 | 已拷文件与用途 |
|---|---|---|---|
| Kenney Mini Characters 2.0 | https://kenney.nl/assets/mini-characters | CC0 | `character-female-a/-c`、`character-male-a/-b`：4 个棋子（身体换玩家色，脸保留） |
| Kenney Mini Shop 2.1 | https://kenney.nl/assets/mini-shop | CC0 | `display-fruit/-bread/-small`、`shopping-basket`、`cash-register(-self)`、`gacha-machine`、`shelf-boxes`：菜市场货架与收银、扭蛋机、小卖部货架 |
| Kenney Food Kit 2.0 | https://kenney.nl/assets/food-kit | CC0 | `tomato/egg/leek/cabbage/broccoli/carrot/mushroom/meat-raw/fish/cheese/popsicle/ice-cream/bag`：摊位食材与诱惑品；`pot/pan/bowl/plate-dinner/cup`：回家做饭的饭桌 |
| Kenney City Kit (Suburban) | https://kenney.nl/assets/city-kit-suburban | CC0 | 「家」站点小房子（未拷入，本步用程序化几何体） |
| Kenney Car Kit | https://kenney.nl/assets/car-kit | CC0 | 公交站小车（未拷入，用方块拼的同风格面包车） |
| Kenney Mini Forest | https://kenney.nl/assets/mini-forest | CC0 | 树/石头点缀（未拷入，用程序化棒棒糖树/圆锥树） |
| KayKit Board Game Bits | https://kaylousberg.itch.io/board-game-bits | CC0 1.0 | 硬币等（如拷入） |

感谢 Kenney（www.kenney.nl）与 Kay Lousberg 的无偿 CC0 素材。

## 三、M4.5.4 打磨说明

本步新增（`CoinFly.tsx`、`ambient.ts`、贴片影纹理、彩纸/涟漪/烟尘/棚飘动效、面板与抽卡 DOM 动效）均为自写代码与程序化素材，未新增任何第三方代码或素材，无新登记项。

## 四之二、M4.5.7「画质：织梦岛风」新增登记（2026-11-16 核对安装包原文）

### 5. postprocessing（pmndrs）— Zlib
- 项目：https://github.com/pmndrs/postprocessing ；本项目用版本 6.39.6（经 `@react-three/postprocessing` 的 EffectComposer 使用 TiltShift / Bloom / ToneMapping / HueSaturation 等效果）。
- 许可：Zlib License，Copyright © 2015 Raoul van Rüschen。原文（取自安装包 `LICENSE.md`）：

```
Copyright © 2015 Raoul van Rüschen

This software is provided 'as-is', without any express or implied warranty. In
no event will the authors be held liable for any damages arising from the use of
this software.

Permission is granted to anyone to use this software for any purpose, including
commercial applications, and to alter it and redistribute it freely, subject to
the following restrictions:

1. The origin of this software must not be misrepresented; you must not claim
   that you wrote the original software. If you use this software in a product,
   an acknowledgment in the product documentation would be appreciated but is
   not required.

2. Altered source versions must be plainly marked as such, and must not be
   misrepresented as being the original software.

3. This notice may not be removed or altered from any source distribution.
```

### 6. @react-three/postprocessing — MIT
- 项目：https://github.com/pmndrs/react-postprocessing ；本项目用版本 2.19.1。
- 许可：MIT License，Copyright (c) 2020 react-spring。许可全文与本文件
  第一节所载 MIT 文本相同（版权行以上述为准）。

### 7. n8ao — CC0 1.0（README 与 LICENSE 文件；package.json 元数据标注 ISC）
- 项目：https://github.com/N8python/n8ao ；本项目用版本 1.10.3（桌面后期链的接触阴影）。
- 许可核对：安装包 `LICENSE` 文件为 CC0 1.0 Universal 全文，README「License」
  节亦写明 "A CC0 license is used for this project"；其 `package.json` 的
  `license` 字段标注为 ISC。三者均为宽松许可，在此一并记录以备查。

### 8. Spruit Sunrise HDRI — CC0
- 素材：Poly Haven「Spruit Sunrise」环境贴图，https://polyhaven.com （Poly Haven 全部素材以 CC0 发布）。
- 本项目文件：`public/env/spruit_sunrise_512.hdr`（由 1k 原图以 ffmpeg 缩至 512×256），
  仅作 PBR 环境反光（PMREM），不作背景图。

## 四、M4.5.6 自绘素材登记（版权归本项目，非第三方）

- `src/components/CardIcon.tsx` 内的 **豆腐 SVG**（`svg:tofu`）：自绘暖色玩具风插画——
  奶白豆腐块带厚度、撒葱花、放在小木碟上；替换原占位白方块 `◻️`
  （马教授反馈：孩子认不出）。`cards.json` 中豆腐的 `icon` 字段记为 `"svg:tofu"`。
- `src/components/RotatePhone.tsx` 内的 **旋转手机 SVG**：自绘线稿——小手机 +
  虚线转弯弧 + 箭头，用于竖屏「把手机横过来」提示。

两者均为本仓库手写 SVG，未使用任何外部图片/图标库，无新第三方登记项。

## React Bits（R10 卡片交互，2026-11-17）

以下组件改编自 **React Bits by David Haz**（https://github.com/DavidHDev/react-bits），
许可证 **MIT + Commons Clause**（可用于本项目；不得将组件本身作为商品出售）：

- BounceCards → `src/components/cards/Hand.tsx`（手牌扇：弹入/展开/悬停回正，改造为 ReactNode 卡面）
- TiltedCard → `src/components/cards/TiltCard.tsx`（倾斜 + glare + 翻面引擎，裁剪版）
- BorderGlow → `src/components/cards/PlayableGlow.tsx`（可打出扫光，配色改为项目令牌）
- Magnet → `src/components/cards/useDragPlay.ts` 中的近目标吸附（弹簧参数借用其实现）
- Counter → `src/components/cards/CoinCounter.tsx`（逐位滚动数字，裁剪为整数 0–99）
- ClickSpark → `src/components/cards/PlaySpark.tsx`（打出/买入迸溅短线；canvas 版改为零 rAF 的 DOM+CSS 实现，保留全局并发上限思路）

## WS3「文字与徽章」（2026-11-21）

以下条目同归 **React Bits by David Haz**（https://github.com/DavidHDev/react-bits），
许可证 **MIT + Commons Clause**，与上文 R10 各条同一出处、同一许可证。
本步新增（随各 commit 逐条登记）：

- Count Up → `src/components/bits/CountUp.tsx`（C4 `.coins-count` 币数读数；
  C7 `.bot-lap-gain` / `.order-chip-gain` 圈得币角标、C20 流水分组小计
  同用）。裁剪版：只留 count 式（数字插值滚动；逐位滚动仍归 C1
  CoinCounter），保留 easeOut/linear/expo/spring 缓动与格式化；动画由
  `motion` 的 `animate()` 驱动（原组件即 motion 实现）；reduced-motion
  直接落终值。
- Animated Content → `src/components/bits/AnimatedContent.tsx`（C5
  `.coin-delta-chip` 金币增减小片的升起+淡出，三处宿主：金币条、桌面钱包
  钮、手机钱包钮）。设计改写：原组件基于 gsap/ScrollTrigger，本项目未
  引入 gsap，用 `motion` 重写同形设计（抬升淡入 → 可选驻留 → 抬升淡出，
  单条 keyframes 时间轴）；reduced-motion 渲染静态终态。
- Swipe Toast → `src/components/cards/PendingChip.tsx` 引信倒计时（C12）。
  设计借用：借「燃烧引线 + 燃头火星」的倒计时视觉，组件结构与
  usePending/pendingCommit 时序为本仓库既有；燃烧进度由 `motion`
  `animate()` 在组件内驱动，原组件交互实现未搬入。
- Warm Tooltip → `src/components/bits/WarmTooltip.tsx` +
  `src/components/cards/MetaIcon.tsx`（C11 记号释义条）。暖组设计改写：
  第一枚提示先等 350ms，任一出现后 2.5s 暖窗内兄弟即答，同刻只出一条；
  点按切换、悬停臂出；原组件 gsap 实现未采用，弹出由 `motion` 驱动。
  提示条样式沿用本仓原 ::after 版式（.meta-tip 元素态）。
- Animated List（滑动选中）→ `src/components/bits/GlideRing.tsx` +
  `src/screens/Game.tsx` `.order-strip`（C8）。借「指示环弹簧滑到
  选中项」机制：选中片语义仍是 .order-chip--next，环为叠加指示，
  由 `motion` 弹簧驱动；行弹入式 AnimatedList 裁剪版另见 C20。
- Stepper → `src/screens/Game.tsx` 进度簇（C9：`.stop-pips`/`.lap-dots`/
  `.prog`）。借「可读步进轨」版式：珠间连轨线 + 当前步指示环
  （复用 GlideRing）；原组件的 hugeicons 对勾未引入——本仓珠为
  双色态色块，无图标需求；指示环由 `motion` 驱动。
- Split Text → `src/components/text/SplitText.tsx`（C15：`.game-title`、
  `.popup-title`）。原组件基于 gsap/SplitText + ScrollTrigger，本项目未
  引入 gsap，用 `motion` 重写同形设计（按词分组、逐字升起淡入错峰）；
  key=text 换文案重播；reduced-motion 静态直出。
- Blur Text → `src/components/text/BlurText.tsx`（C15：`.intro-title` 六处
  屏幕级标题）。原组件即 motion 实现，按本项目裁剪重写：逐字
  「失焦→聚焦」+ 微上浮错峰；reduced-motion 静态直出。
- Shiny Text → `src/components/bits/ShinyText.tsx`（C17 `.weather-result`
  结果词）。原版式 = 背景裁剪高光带循环扫过；本项目扫光由 `motion`
  驱动（不新增 CSS 动画），基色取元素计算色保对比，默认单次扫过；
  reduced-motion 无扫光。
- Animated List → `src/components/bits/AnimatedList.tsx`（C20：Feast
  「看看钱花到哪了」流水明细行弹入）。裁剪版：保留行项错峰弹簧入场
  （pop/slide/fade 三式）与可选滑动选中环（复用 GlideRing）；不搬原
  组件的滚动视口/渐变遮罩/键盘导航/点选（本仓流水为静态只读短表）；
  hugeicons 未引入（无图标需求）；动画由 `motion` 驱动。

## R10 Slice E「去框舞台」（2026-11-18；E9 登记订正）

以下两条同归 **React Bits by David Haz**（https://github.com/DavidHDev/react-bits），
许可证 **MIT + Commons Clause**（可用于本项目；不得将组件本身作为商品出售），
与上文 R10 卡片交互各条同一出处、同一许可证：

- ProfileCard → `src/components/cards/ProfileCard.tsx`（玩家角色高光卡）：
  借用范围 = 组件概念与高光卡形态（角色信息集中成一张可弹出的高光卡）。
  实现方式 = 本仓库重写：卡体结构与文案推导自写，倾转 / 箔光（foil）/
  glare 引擎复用上文已登记的 TiltedCard（`TiltCard.tsx`），未搬入原组件代码。
- ReflectiveCard → 同上 `ProfileCard.tsx` 的版式：借用范围 = 竖版 ID 卡
  版式骨架（头行小徽 + 状态点 / 中段头像砖 + 大名 + 头衔 / 底行属性栏 +
  右下方块钮）。实现方式 = 本仓库按本项目 token（奶油/橙/藏青）重写版式，
  未搬入原组件代码。

两条共同的「未引入项」（有意不移植，儿童课堂产品 + 低端平板帧率预算）：
- @hugeicons 图标库未引入——原组件用到的图标一律以本仓手写内联 SVG 替代
  （如 ProfileCard 的篮筐接触钮 BasketGlyph）；
- 未移植 ReflectiveCard 的 WebGL2 反射着色器管线；
- 无任何摄像头 / 视频采集路径（原组件的反射视频源不接）。

本步其余新增均为自写代码，未新引第三方代码或素材：

- `src/ui/coinDots.ts` / `src/ui/weatherMoment.ts` / `src/ui/spotlight.ts`：
  金币点、天气时刻相位机、名片内容推导，全部手写纯函数。
- `src/board/three/Scene.tsx` 的 `WeatherDresser` / `RainVeil`：灯光渐变与
  InstancedMesh 雨丝阵为手写（instanced 写法同 `Flora.tsx` 惯例）。
