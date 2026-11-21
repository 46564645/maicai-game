/**
 * Intro.tsx —— 开场：标题 + 一句话 + 4 个开局数字卡 + 开始（可跳过）。
 */
import { useRef } from 'react';
import { gameConfig } from '../config/gameConfig';
import { strings } from '../data/strings';
import type { Command } from '../game/types';
import { Button } from '../components/Button';
import { SpotlightLayer } from '../components/reactbits/SpotlightCard';
import { GradientText } from '../components/reactbits/GradientText';

/* E1（React Bits "Gradient Text"）：开场标题的活渐变。全停靠色
   派生自暖橙色板，最亮端 ≥3:1（大字号展示体底线）、最深 5.18:1
   ——渐变扫到任何位置标题都清晰可读，无外来色。 */
const TITLE_GRADIENT = [
  'var(--color-primary-deep)',
  'color-mix(in srgb, var(--color-primary) 70%, var(--color-primary-deep))',
  'var(--color-primary-lo)',
];

/** B22（React Bits "Spotlight Card"，与 B8 共用移植件）：数字卡区域
 *  加按压柔光——卡本体/版式/文案不动，只贴一层光（pointerdown 点亮）。 */
function StatCard({ value, suffix, label }: { value: number; suffix: string; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div className="stat-card" role="listitem" ref={ref}>
      <SpotlightLayer host={ref} size={130} intensity={0.5} />
      <span className="stat-card-value">
        {value}
        <span className="stat-card-unit"> {suffix}</span>
      </span>
      <span className="stat-card-label">{label}</span>
    </div>
  );
}

export function Intro({ send }: { send: (c: Command) => unknown }) {
  const stats = [
    { value: gameConfig.startCoins, ...strings.intro.statCards.startCoins },
    { value: gameConfig.recipeTotal, ...strings.intro.statCards.recipeTotal },
    { value: gameConfig.busFeeByLap.reduce((a, b) => a + b, 0), ...strings.intro.statCards.busFee },
    { value: gameConfig.freeCoins, ...strings.intro.statCards.freeCoins },
  ];

  return (
    <main className="intro-shell" data-testid="screen-intro">
      <h1 className="intro-title">
        <GradientText colors={TITLE_GRADIENT}>{strings.title}</GradientText>
      </h1>
      <p className="intro-tagline">{strings.tagline}</p>

      <div className="intro-stats" role="list">
        {stats.map((s) => (
          <StatCard key={s.label} value={s.value} suffix={s.suffix} label={s.label} />
        ))}
      </div>

      <Button
        variant="primary"
        data-testid="action-primary"
        data-primary="true"
        data-key={1}
        aria-label={strings.intro.startButton}
        onClick={() => send({ type: 'START_GAME' })}
      >
        {strings.intro.startButton}
      </Button>

      <p className="intro-hint" aria-live="polite">
        {strings.intro.startHint}
      </p>

      {/* 构建戳（ww 网页审核）：开始页角落小字标版本，低调、不占
          版面、不进游戏流程；commit 由构建注入，拿不到显示 dev */}
      <span className="build-stamp" aria-hidden="true">
        build {__BUILD_COMMIT__}
      </span>
    </main>
  );
}
