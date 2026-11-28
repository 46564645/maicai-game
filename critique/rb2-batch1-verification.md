# RB2 第一批（车票两步流）验收记录

分支 `rb2/batch1-ticket`，基线 `ffd2b51`。评审要求见
`../maicai-work/critique/reactbits-round2-discussion.md` §7「第一批」1–6 条 + 全轮 §13
（帧率测量条件）。本文件只记验收实测，不改实现结论。

环境：headless Chromium + SwiftShader（软渲），Playwright 驱动；`?board=3d&seed=1&fast=1&demo=1`
导航到公交站，交付帧均无 demo 条（每帧断言 `demo-bar` 不在 DOM）。

- AFTER：`dist/`（`VITE_DEMO_BAR=1 npx vite build`，含修复 8404229），`http.server :4173`
- BEFORE：`.rb2-wt-before/dist`（ffd2b51 同法构建），`http.server :4174`
- 脚本：`shots/rb2-batch1/capture.mjs`（截图）、`measure.mjs`（DOM/对比度/飞行/帧率）、
  `dbg-tap.mjs`（缺陷复现）、`dbg-flight.mjs`（飞行轨迹探针）
- 截图：`shots/rb2-batch1/{before,after}/bus-S<1..4>-<WxH>.png`，手机两尺寸另有
  `bus-S2top-*`（竖栏上半截）与 `bus-S2-flight-667x375.png` 辅助帧

## 构建 / 测试

| 项 | 值 |
|---|---|
| `npm run build` | 通过（tsc + vite），dist = **10,576,281 B** |
| 基线 ffd2b51 dist | 10,570,556 B → **Δ +5,725 B**（其中本修复 +100 B） |
| `VITE_DEMO_BAR=1` dist | 10,576,375 B（验收实际跑的构建） |
| `npm run test` | **22 files / 315 tests passed** |

## 逐条验收（§7 第一批）

### 1. 算式写「12 − 2 = 10」文字呈现 ≥18px ≥4.5:1 ✅

S2 态底部浮丸 `.bus-math`：`12 − 2 = 10` + `还剩 10 币`（"= 10 + left" 双写，无箭头）。
DOM 实测 `font-size:18px; font-weight:800; color rgb(30,30,42)`。浮丸底是
`color(srgb 1 1 1 / 0.84)` 半透明 → 有效底按 E1 口径叠截图环带实测像素：

| 视口 | 环带最坏像素 | 有效底 | 对比度 |
|---|---|---|---|
| 667×375 / 874×402 | rgb(60,83,95) | rgb(217,236,230) | **16.32:1**（worst=p95） |
| 1024×768–1440×900 | rgb(116,109,88)~ | rgb(231,225,208)~ | **14.06:1** worst / 13.81–13.94:1 p95 |

附注 `.bus-math-left` 16px。全部 ≥4.5:1，余量很大。
证据：`after/bus-S2-*.png`（手机滚动到算式行的交付帧）+ `measurements.json`。

### 2. 只用既有规则 ✅（附引擎改动申报）

- 车费表未动：`gameConfig.ts` `busFeeByLap=[2,0,0]`；单测「第 2 圈车费 0」走通两步流。
- 待付夹复用既有 `busDebt`/PendingChip：S3 主钮为「🚌记待付夹」（赊账上车照旧派发）。
- **唯一引擎改动（§7-3 批准的窄口径）**：`PAY_BUS` 后停在 `pendingDecision=boardBus`
  待上车态，新增 `BOARD_BUS`/`UNDO_BUS_PAY` 两条命令；bot 外部行为不变。已于 5fb95db 落地。

### 3. 引擎真退款 + 单测 ✅

`tests/unit/stations.test.ts` 新 describe **「公交站 · 撤回付款（RB2 两步流）」**，5 条：
`付→撤回→再付：每一步币数与待付夹都对`（含旧债不动）、`钱不够（部分付+记债）→撤回：
币与待付夹精确还原`、`boardBus 期间重复 PAY_BUS 不再扣；上车后 UNDO 被拒、状态不变`
（连点/越窗 ERR_PHASE）、`第 2 圈车费 0：两步流照样走完`、`上车后下一位的待决是 payBus
（paid 不串人）`。315/315 全绿。

### 4. 可见 ≥48px 撤回入口 + 独立 48px「先等等」✅

| 钮 | 667×375 | 874×402 | 1024×768+ | 判定 |
|---|---|---|---|---|
| 车票整体 `.rb-tt-btn` | 112px | 112px | 112px | ✅ |
| 「上车」`.bus-actions primary` | 48px | 48px | 56px | ✅ |
| 「↩ 撤回」`.bus-undo` | 56px | 56px | 56px | ✅ |
| 「投 2 币/记待付夹」门钮 | 48px | 48px | 56px | ✅ |

撤回是独立 DOM 按钮（非提示文字），票副行同时写「付了币，点车票可以拿回来」。
**手机横屏注意**：竖栏高 ~330px 装不下整个 S2——交付帧按「滚到算式行」取
（`bus-S2-*.png`），上半截留 `bus-S2top-*.png`；撤回钮在初始折线处露半、需一滚见全。
建议 ww 知晓（内容完整、无溢出，仅折下）。

### 5. 点按撕票 ≤~1s + 不拦输入 + reduced-motion + 667 内含 ✅（附环境限制）

- 点一下即撕（tap，无需拖拽）；真 Playwright tap 复验（见下方缺陷修复）。
- 预算：`--popup-in-ms` 入场 180ms；金币飞行单枚 460ms + 80ms 错峰（n=2 实耗 ~540ms，
  源码 `coinFlight.ts` COIN_MS/STAGGER_MS），460+80+120ms 后元素自删；撕票 spring + 跳字
  同窗口内。合计在 ~1s 内。
- 不拦输入：`.coin-fly { pointer-events: none }`；付/撤窗内 650ms pay-guard 防连点
  （`BusPanel.tsx:32`，源码内注释说明）。
- **reduced-motion（模拟 reduce）**：667×375 与 1280×800 各跑一遍——付款全程
  `.coin-fly` 出现 **0 次**，`.bus-math` 与「10 币」新余额照常出现（measurements.json
  `reducedMotion`；mathAt 计时含 Playwright 点击在本环境的排队延迟，非动画时长）。
- **667×375 飞行内含**：DOM 轮询 ~40ms 每个 `.coin-fly` 的 bounding box（25 个采样，
  并集 x[531..555] y[222.5..242.5]）+ 端点盒模型核对：起点=票中心 (543,229.5)，
  落点=钱包钮 `.phone-fab` 中心 (51.5,339)（`--fly-dx=-486.4px/dy=+109.5px` 实测），
  **全部在视口内**。⚠️ 本环境 `getComputedStyle(transform)` 全程为 identity——
  合成器动画在软渲+主线程饿死下未推进（与下方 rAF 读数一致），**「飞行可见位移」
  只能按端点+在 DOM 期采样证明内含，位移观感未能目验**；该方法与任务允许的
  端点核对口径一致，已如实标注。

### 6. 「币不够了」图标+文字 ≥4.5:1 ✅

S3（`demo-spend-all` 落到公交站、1 币 < 2 币车费）：票面副行 `🪙 币不够了`
（**图标+文字**，BEFORE 同位为纯文字「币不够了」），DOM 实测 14px、前景 80% 墨
叠票身底 → **4.89:1**（五尺寸一致；BEFORE 同位亦 4.89:1，差异在新增 🪙 图标与
待付夹门径，不在对比度）。门钮为「🚌记待付夹」接既有待付夹。
注：BEFORE 的拒付已是 F20/F21 的 warn 柔光脉冲（旧横摇+红闪当时已删），
非评审假设的摇/红——`before/bus-S3*` 帧如实记录。

## §13 帧率读数（1280×800，页面置前，rAF 计数 2s 窗口，付款动画段）

| CPU 降速 | 帧数/窗口 | fps |
|---|---|---|
| 1× | 1 / 3581ms | **0.3** |
| 4× | 2 / 7402ms | **0.3** |

测量条件：headless Chromium + **SwiftShader 软件光栅**，无 GPU；3D 棋盘整页软渲把
主线程打满（顺带现象：Playwright 注入轮询被饿死，`elementHandle`/`dispatchEvent`
连 `body` 都解析超时，demo 条 chip 须走页内 `.click()`）。两组读数相同说明瓶颈在
软渲而非 JS——**本环境得不出有代表性的真实帧率**，4× 数据已按 §13 要求留档，
真实设备上的动画性能此项标为**未验**。

## 本次新发现并修复（已单独申报）

**8404229 `fix(drag): defer pointer capture until drag actually starts`** —
验收时发现「点车票付款」真点按整体失灵：`useDragPlay` 在 pointerdown 即
`setPointerCapture`，随后的 pointerup/click 被重定向到 `.hand-drag` 拖拽壳
（最近公共祖先），按钮 `onClick` 永远收不到（`dbg-tap.mjs` 事件轨迹实锤；
ffd2b51 基线同样存在，属存量缺陷非本批引入；market/store 卡靠 `onFocus`+幂等
`setSelected` 侥幸存活故从未暴露）。最小修复：捕获推迟到 `onMove` 首次起拖分支，
tap 零捕获 → click 落回按钮；tap-rescue 补放捕；拖后 click 仍由 `onClickCapture`
吞（语义不变）。复验：真 tap → `pointerup`/`click` 落 `rb-tt-body`、`aria-pressed`
翻转、`.bus-math`/`.bus-actions` 出现、二次点按撤回；315/315 仍绿。

## 无法在本环境验证 / 遗留说明

1. **真实帧率与飞行动观感**：SwiftShader 软渲 + 主线程饿死（rAF 0.3fps），
   compositor 动画读数恒 identity；飞行内含按端点+DOM 采样证明，「看得到飞」
   需真机复核。同机制 `card-fly` keyframe 与既有 Magnet 飞行系统同族（线上在用）。
2. **手机竖栏折下**：667×375/874×402 撤回钮与算式行需滚一下才全见（`bus-S2top-*`
   vs `bus-S2-*` 两帧并呈）——是布局事实不是缺陷，但请 ww 确认可接受。
3. BEFORE 侧「付款即过站」无 S2 对应态，`before/bus-S2-*` 记的是付款推进后的画面，
   差异已在帧说明中注明。
4. S3-tap 柔脉冲帧为 90ms 时机尽力截帧；脉冲本体是 opacity/halo 动画，静态帧可见
   性一般，DOM 态（副行+门径）已在 S3 帧坐实。
