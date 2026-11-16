# MERGE_R5.md — R5 合并验收记录（PM-local，2026-11-17 07:35 CST）

> 合并：`devin/r5-art`（场景）+ `devin/r5-ui`（UI 美化）→ `canonical-source`（`4699c4d`，后补 `63c0a32` H4 措辞修正）。
> Devin CLI 路线已耗尽（VM 重启 + exec 会话回收共杀死 3 批会话）；合并与验收由 PM 本地完成，未再启动 Devin。

## 合并结果

- 无 src/ 冲突：`src/board/three/` 与场景分支 0 差异；`src/theme/`、`src/components/`、`src/screens/` 与 UI 分支 0 差异。
- 冲突仅在 `shots/`：10 张 `ui_*_after.png`（二进制）取场景侧；`shots/ui_rects_all.json` 按 tag 合并（`after`=场景侧、`before`=UI 侧重测，其余 tag 并集）。
- `ACCEPTANCE_R5.md` H4 措辞修正（PM 裁决）：按钮布局分视口——手机横屏 Buy 独占第一行整宽、Maybe later 与 Skip 并排第二行；桌面 Buy 与 Maybe later 并排第一行、Skip 第二行。以实际渲染为准，构建未改。
- 受保护路径：`src/data/cards.json` / `src/game/` 自 R4（`3dbf0fc`）起 0 改动；英文文案未改。

## 合并后验证（canonical-source）

- `npm run build` 干净；Board3D gzip **284.16 kB** ≤ ~300 kB。
- `npm test` **85/85**。
- 交互验收（`shots/interact-probe.mjs`，合并构建，桌面 1280×800）：
  - 棋盘屏 6 个可见按钮全部 ≥48px（最小 48px，最大主按钮 421×56）；低于 48px：0。
  - 按压反馈：主按钮 mousedown 时 transform 变化（translateY ≈ +2px）✅。
  - 声明的最大动效时长 300ms（≤1.5s）✅；转盘演出可跳过（拖动画布 → skip，见 `Scene.tsx:156`）。
  - 3D canvas 正常挂载 ✅；无 pageerror ✅。
  - 相机回正、棋子跟随顺滑度：代码层面已确认（FOLLOW_MIX + FIT_SHIFT 作用于全部跟随/回正目标）；VM 上无法实测（见下）。
- e2e（Playwright，VM）：3 通过 / 5 失败。5 个失败全部是完整对局类用例在 `stepOnce` 点击处超时（`action-primary` 点击 180–240s 未返回）。**已证实不是 R5 回退**：同一用例在 R4 基线（`3dbf0fc`，`maicai-work-r4` 工作树）上以同样方式失败（`--workers=1`，点击在"等待元素稳定"阶段即超时）。根因是 VM SwiftShader 渲染帧极慢（rAF 约 3–7 fps），主线程被渲染占满，点击/稳定检查等不到页面静止。真机完整对局实测仍欠着（与此前各轮一致）；引擎层面单测 85/85 含 200 种子完整对局模拟。
- safearea.spec.ts（F1）在 VM 上基线与 R5 均失败（同一超时机制），非 R5 回退；真机验证仍欠着。
- 合并后重拍：`shots/ui_board_desktop_merged.png`（CDP 截图，真实 3D，海满屏、岛居中、船可见、面板 0 遮挡，目视通过）。手机 merged 重拍因 SwiftShader 超时未完成，留待真机；手机证据沿用场景分支 `art_board_phone.png` + UI 分支 `ui_board_phone_after.png`。

## 遗留问题（进早晨报告）

1. A2 桌面可见陆地 flood-fill 复核 0.584（低于 0.60 下限 1.6 个点）；裁决口径 FIT_BOUNDS 通过（0.662）。一常量修复法见 ART_R5.md §5，留待下一轮。
2. 手机 rim-bbox 面板遮挡 1.0%（Reset view 浮层裁到一角）；桌面 0.0%。
3. e2e 完整对局 + ≥30 fps 证明需真机（VM 无法提供）。
4. safearea 真机验证仍欠着（R4 轮即已欠）。
5. 雾 60–120 → 90–180（A1 所需，机制不变）；CHANGELOG 措辞待同步更新。
