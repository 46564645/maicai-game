/**
 * BusPanel.tsx —— 04 公交站。
 * R12（承接 12-12 线上版「非物品决策去卡片化」）：付车费是表态不是物品，
 * 撕票 + 拖到车门的两段式交互改为「一行车费说明 + 一颗上车胶囊」：
 *   🚌 Bus ticket · 2 coins        [ 🚌  Pay 2 coins ]
 * 规则不变（REQUIREMENTS §5.04）：币不够也能上车——赊账进待付夹是合法
 * 规则，胶囊照常派 PAY_BUS，只是先让币条轻跳一下（与市场/事件站同一
 * 「钱不够」反馈通道，绝不挡路）。上车时在按钮上迸一次 PlaySpark。
 */
import { useRef } from 'react';
import { gameConfig } from '../config/gameConfig';
import { coinWord, strings } from '../data/strings';
import { fmt } from '../game/stations/shared';
import { denyCoinGlow } from '../ui/hudNudge';
import type { Command, GameState } from '../game/types';
import { Button } from './Button';
import './decisionPills.css';
import { playSparkAt } from './cards/PlaySpark';
import { withEmoji } from '../ui/emoji';

export function BusPanel({
  state,
  send,
}: {
  state: GameState;
  send: (c: Command) => unknown;
}) {
  const me = state.players.find((p) => p.isHuman)!;
  const fee = gameConfig.busFeeByLap[state.lap - 1] ?? 0;
  const canPay = me.coins >= fee;
  const label =
    fee <= 0
      ? strings.actions.busFreeDone
      : canPay
        ? fmt(strings.actions.payBus, { n: fee })
        : strings.actions.busDebt;
  const doorRef = useRef<HTMLButtonElement | null>(null);

  const pay = () => {
    if (!canPay && fee > 0) denyCoinGlow();
    playSparkAt(doorRef.current);
    send({ type: 'PAY_BUS' });
  };

  const fareText =
    fee <= 0 ? strings.actions.busFreeDone : `${strings.panel.busTicket} · ${fee} ${coinWord(fee)}`;

  return (
    <div className="panel-body bus-panel">
      <span className="bus-fare-row">
        <span className="decision-pill-icon" aria-hidden="true">
          {withEmoji('🎫')}
        </span>
        {fareText}
      </span>
      <div className="decision-pills">
        <div className="decision-pill-slot">
          <Button
            variant="primary"
            innerRef={doorRef}
            className="decision-pill"
            data-testid="action-primary"
            data-primary="true"
            data-key={1}
            aria-label={!canPay && fee > 0 ? `${label}. ${strings.panel.noCoins}` : label}
            speakText={label}
            onClick={pay}
          >
            <span className="decision-pill-icon" aria-hidden="true">
              {withEmoji('🚌')}
            </span>
            <span className="decision-pill-text">
              <span className="decision-pill-label">{label}</span>
              {!canPay && fee > 0 && (
                <span className="decision-pill-note">{strings.panel.noCoins}</span>
              )}
            </span>
          </Button>
        </div>
      </div>
      {me.busDebt > 0 && (
        <p className="panel-text">{fmt(strings.game.debtLeft, { n: me.busDebt })}</p>
      )}
    </div>
  );
}
