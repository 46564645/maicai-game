/**
 * DecisionPills.tsx —— 非物品决策的「自然」选项（R12，承接 12-12 线上版
 * 「non-item card fans → natural decision pills/buttons」）。
 *
 * 炉石式卡牌只留给「物品」（食材、诱惑品、菜谱、事件故事卡）——那些东西
 * 拿得起、放得进篮子，卡片的隐喻成立。「好呀 / 不用了」「付车费」「花 1 币
 * 买伞 / 先不花」这类是**表态**，不是东西：做成卡片要先「拿起来再打出去」，
 * 多一层翻译，6–9 岁孩子反而要想一想。这里改为一排大胶囊按钮：
 *   - 主选项 = 向日葵黄实心胶囊（一屏唯一主动作），次选项 = 白色玻璃胶囊；
 *   - 左侧 emoji 一眼读懂（👍 / 👋 / 🚌 / 🪙 / 🤲），要花钱的在右端挂价格丸；
 *   - 副行小字（余款预告 / 钱不够）挂在胶囊里，不另起一张说明卡；
 *   - 钱不够的选项仍可点：点了不派发，而是胶囊横摇 + 币条轻跳
 *     （与市场/事件站同一套「钱不够」反馈，由调用方的 onSelect 决定）；
 *   - 入场错峰弹出（每颗晚 60ms），按压沿用 .btn 的弹簧手感。
 * 测试钩子（data-testid / data-key）与旧卡片完全一致，键盘 1/2 照旧。
 */
import type { CSSProperties } from 'react';
import { Button } from './Button';
import './decisionPills.css';
import { withEmoji } from '../ui/emoji';

export interface DecisionOption {
  key: string;
  icon: string;
  label: string;
  /** 要花的币（有则右端挂价格丸） */
  price?: number;
  /** 胶囊内副行小字：余款预告 / 钱不够了 */
  note?: string;
  primary?: boolean;
  /** 视觉上「够不着」（钱不够）：仍可点，由 onSelect 给反馈 */
  locked?: boolean;
  /** 「钱不够」反馈计数：变化即重播横摇 */
  denying?: number;
  testid: string;
  dataKey: number;
  speakText?: string;
  onSelect: () => void;
}

export function DecisionPills({
  options,
  ariaLabel,
  className,
}: {
  options: DecisionOption[];
  ariaLabel: string;
  className?: string;
}) {
  return (
    <div
      className={'decision-pills' + (className ? ` ${className}` : '')}
      role="group"
      aria-label={ariaLabel}
    >
      {options.map((o, i) => (
        <div
          key={`${o.key}-${o.denying ?? 0}`}
          className={'decision-pill-slot' + (o.denying ? ' decision-pill-slot--deny' : '')}
          style={{ '--i': i } as CSSProperties}
        >
          <Button
            variant={o.primary ? 'primary' : 'secondary'}
            className={'decision-pill' + (o.locked ? ' decision-pill--locked' : '')}
            data-testid={o.testid}
            data-key={o.dataKey}
            data-primary={o.primary ? 'true' : undefined}
            aria-label={o.note ? `${o.label}. ${o.note}` : o.label}
            aria-disabled={o.locked || undefined}
            speakText={o.speakText}
            onClick={o.onSelect}
          >
            <span className="decision-pill-icon" aria-hidden="true">
              {typeof o.icon === 'string' ? withEmoji(o.icon) : o.icon}
            </span>
            <span className="decision-pill-text">
              <span className="decision-pill-label">{o.label}</span>
              {o.note && <span className="decision-pill-note">{o.note}</span>}
            </span>
            {o.price !== undefined && (
              <span className="decision-pill-price" aria-hidden="true">
                <span className="decision-pill-coin" />
                {o.price}
              </span>
            )}
          </Button>
        </div>
      ))}
    </div>
  );
}
