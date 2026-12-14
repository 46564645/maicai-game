/**
 * CharacterSelect.tsx —— 选自己的角色（R13：挂绳工牌）。
 * 四张工牌从屏幕上方垂到中央 → 点一张：它往下拽一下，其它三张收上去 →
 * 它也收上去 → 才发 CHOOSE_CHARACTER 进入下一屏。可按 1–4、Tab 聚焦。
 * 旧版（Jelly Radio 角色卡网格）与线上 three.js 挂绳（四个 WebGL 场景，
 * 内存大、低端机卡）都换成 LanyardPicker 的纯 DOM 方案。
 */
import { useEffect } from 'react';
import { strings } from '../data/strings';
import type { Command } from '../game/types';
import { LanyardPicker } from '../components/LanyardPicker';
import { BlurText } from '../components/text/BlurText';
import { onSplashOut } from '../splash';
import { speakGuide } from '../ui/voice';
import '../components/lanyard.css';

export function CharacterSelect({
  send,
  seed,
}: {
  send: (c: Command) => unknown;
  seed?: number;
}) {
  // R13.3 引导音：缓冲页让开、挂绳垂下时说一句（首次打开页面时浏览器可能
  // 要求先有一次点击才允许出声——那时静默，不影响选角）
  useEffect(() => onSplashOut(() => speakGuide('characters')), []);
  return (
    <main className="lanyard-screen" data-testid="screen-characters">
      <LanyardPicker
        onPicked={(id) => send({ type: 'CHOOSE_CHARACTER', characterId: id })}
      />
      <BlurText
        as="h1"
        className="intro-title intro-title--sm lanyard-title"
        text={strings.screens.chooseTitle}
      />
      {/* 构建戳：标题页撤掉后挪到选角页角落（低调小字，验收时认版本） */}
      <span className="build-stamp" aria-hidden="true">
        build {__BUILD_COMMIT__}
        {/* R15：本局种子——复现问题时把它加到网址 ?seed= 后面 */}
        {seed !== undefined && <> · seed {seed}</>}
      </span>
    </main>
  );
}
