# DISCUSSION_R5 — R5 设计讨论结论（PM 裁决 + 两轮讨论）

日期：2026-11-17（凌晨，R5 执行夜）。讨论方：PM（Muse）与 Devin（SWE-2-max，CLI 免费路线）。
轮次：round-1 已完成（/tmp/devin_discuss.log）；round-2 进行中（/tmp/devin_discuss2.log），
聚焦唯一未决问题：跟随手感方案（mix 0.15 vs per-goal distance）。本文先记录已裁决部分，
round-2 结论出来后由 PM 追加一节。

## PM 裁决（已定，不再讨论）

- **R1 口径（定 C-3）**：fill = 小岛投影 bbox（rim 外廓，FIT_BOUNDS，含浅滩）÷ 自由带面积。
  合格带 0.60–0.70，两视口（桌面 1280×800、手机 874×402）分别达标。
  报告须同时给出 core-bbox ÷ 自由带、core-bbox ÷ 视口 两组数字，不得只报其一。
  A2 条文已按此口径修订（见 ACCEPTANCE_R5.md）。
- **R2 字体**：本轮不引入新字体文件。现有字栈 + 字重 / 字距 /
  `font-variant-numeric: tabular-nums` 处理。捆绑 OFL woff2（Nunito/Baloo 2 等）
  列为 R5 之后跟进项，不阻塞本轮。
- **R3 分支**：CameraRig.tsx 本轮只属于 art 分支；UI 分支不碰它。
- **R4 手机自由带**：必须扣除 262px 右竖栏（874px 画布的 30%，DOM 浮层盖在画布上）。
  桌面自由带 = 顶条下沿 → 底部栈顶沿，两侧 bot 列内缘之间；
  手机自由带 = 画布 − 顶端头像排 − fabs 区 − 右竖栏。
- **R5 拍摄协议**：fresh load、post-resetKey、固定 4.5s 等待后截图；游戏状态钉死，
  否则数字不可复现。量测须同时输出 rim-bbox ÷ 自由带、core ÷ 自由带、core ÷ 视口，
  外加求解器预测 fill（对冲 SwiftShader lerp 收敛抖动）。

## Round-1 共识（已采纳，scene 实现已按此走）

- **海**：保留 r=14.5 渐变圆盘（近岸浅水环、渐变贴图不动）+ 底下垫一块超大深水平面
  （y≈−0.76，平铺 waterDeep，roughness 0.62 / envMapIntensity 0.3），接缝不可见；
  相机 far → 400。不得把径向渐变贴图直接铺到大平面上（"shallow" 会拉伸到 45+ 单位）。
- **雾**：60–120 不动；若新机位下帧顶出现"天空带"观感，改 90–180 或雾色偏向 waterDeep，
  绝不低于 60（T5 教训：岛沿起雾）。
- **船**：程序化玩具小船 2–3 艘 + 浮标，SCENE 配色；起伏走 `useAmbient(90–130)`
  （约 15fps 合并 invalidate，合乎 `frameloop="demand"` D4），不用 raw `useFrame`；
  不投阴影；放在侧向中段、站点视线外、模糊带外、面板下之外；默认视图两视口至少 1 艘可见。
- **验证清单**：海角/边缘（默认 + 最大拉远 + 极角 0.62–1.05 + 若干方位角）全为水面；
  圆盘/平面接缝拉远检查；N8AO 开/关水线对照；太阳反光斑不裁切；船不在模糊带内；
  云位置合理；转盘推近不受影响；桌面 3D 挂载/看门狗抖动必须修好，否则桌面验收证据无效。
- **UI 分支**：tokens 先行（UI_TOKENS.md → tokens.css，只增角色变量不改名）；
  布局指标与文案冻结；按压态 ≤300ms；改字号后重跑 G4/H4 wrap/overflow 检查；每屏 before/after。

## 未决：跟随手感（round-2 讨论中）

- Round-1 推荐 **per-goal distance**（d_g = max(d_home, d_fit(g))），并明确反对只砍 mix，
  称 mix ≈0.15 会"掏空 C11 手感"。
- Scene 实现已先行采用 **FOLLOW_MIX 0.15 + FIT_SHIFT**（注视基线偏移：桌面 z+1.2，
  手机 x+2.4/z+0.7；手机 FIT_RECT r 0.03→0.30 把竖栏建进取景）。
- Round-2 须裁定：(a) mix-cut vs per-goal distance，二选一，并给出可量测的跟随手感判定标准
  （如跟随站棋子向帧心移动的 px 数、孩子回合棋子离帧心的距离）；(b) 交互后位置冻结规则——
  若采用 per-goal distance，用户转过视角后跟随是否仍可向外推远（平滑、只向外、尊重用户缩放）；
  (c) FIT_SHIFT 保留 / 修改 / 丢弃，及与转盘特写、回正行为的相互作用。
- **在 round-2 结论出来之前，scene 分支不改动跟随方案**；结论一到，PM 以 correction run
  形式发给 scene 实现（若其已结束，则开 follow-up run）。

## Round-2 结论（待追加）
