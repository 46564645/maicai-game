/**
 * CharacterSelect.tsx —— 选自己的角色：4 张角色卡，真人选 1 个，
 * 其余自动给电脑玩家。卡片可点、可按 1–4、方向键移动焦点。
 */
import { cards } from '../data/cards';
import { strings } from '../data/strings';
import { cardName } from '../i18n/cardText';
import type { Command } from '../game/types';
import { CardView } from '../components/CardView';
import { BlurText } from '../components/text/BlurText';

export function CharacterSelect({ send }: { send: (c: Command) => unknown }) {
  return (
    <main className="intro-shell" data-testid="screen-characters">
      {/* WS3 C15：屏幕级标题——错峰 + Blur Text 焦点回落 */}
      <BlurText as="h1" className="intro-title intro-title--sm" text={strings.screens.chooseTitle} />
      <p className="intro-tagline">{strings.screens.chooseHint}</p>
      <div className="char-grid">
        {cards.characters.map((c, i) => (
          <CardView
            key={c.id}
            icon={c.icon}
            name={cardName(c.id)}
            keyHint={String(i + 1)}
            testid={`action-char-${c.id}`}
            dataKey={i + 1}
            onClick={() => send({ type: 'CHOOSE_CHARACTER', characterId: c.id })}
            ariaLabel={cardName(c.id)}
          />
        ))}
      </div>
    </main>
  );
}
