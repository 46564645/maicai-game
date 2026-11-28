/**
 * BusPanel.tsx —— 04 公交站（RB2 batch1：车票两步流）。
 * 付费与上车拆成两步：付款（PAY_BUS）后停在 boardBus 待决——票面撕票根
 * （已付视觉）+ 车费算式行「12 − 2 = 10」+ 独立 Undo 钮（UNDO_BUS_PAY，
 * 精确退款回票）与上车钮（BOARD_BUS，进位同旧 PAY_BUS）。两条等价路径：
 *   · 拖拽：车票拖到车门区 —— payBus 阶段松手 = 付+上车一气呵成（语义同旧版），
 *     boardBus 阶段松手 = 上车；
 *   · tap-tap：点车票付款（撕票根+金币飞钱包）→ 点「上车」。
 * 付完约 650ms 内车票/撤回键不响应（防连点把「付→撤」打成空气；
 * 引擎端重复 PAY_BUS 也被待决不匹配挡下，永不双扣）。
 *
 * R10D（interaction #6）+ RB2 #6：「钱不够」三通道主信号改为 图标+文字
 * （票副行 🪙 Not enough coins，≥4.5:1），币条柔红晕只做第三通道——
 * 180ms 横摇/价格宝石红闪已删。上车从不被拒：赊账上车（待付夹）照常派发。
 * 欠费 chip 与「车费一开始就说过啦」文案原样保留（REQUIREMENTS §5.04）。
 */
import { useRef, useState } from 'react';
import { gameConfig } from '../config/gameConfig';
import { coinWord, strings } from '../data/strings';
import { fmt } from '../game/stations/shared';
import { flyCoins } from '../ui/coinFlight';
import { denyCoinGlow } from '../ui/hudNudge';
import type { Command, GameState } from '../game/types';
import { Button } from './Button';
import { PlayableGlow } from './cards/PlayableGlow';
import { playSparkAt } from './cards/PlaySpark';
import { TearTicket } from './reactbits/TearTicket';
import { useDragPlay } from './cards/useDragPlay';
import type { DropZoneRef } from './cards/useDragPlay';

/** 付款后车票/撤回键的防连点窗（≈金币飞行时长内） */
const PAY_GUARD_MS = 650;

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
  const sub = state.turn?.sub;
  const paid = sub?.kind === 'bus' ? sub.paid : null;
  const boardStage = state.pendingDecision.kind === 'boardBus' && paid !== null;
  const payLabel =
    fee <= 0
      ? strings.actions.busFreeDone
      : canPay
        ? fmt(strings.actions.payBus, { n: fee })
        : strings.actions.busDebt;
  // R10D：「钱不够」重播键——连点重播光晕（不再重挂载车票本体）
  const [denyN, setDenyN] = useState(0);
  const [guard, setGuard] = useState(false); // 付/撤动画窗内的锁（double-click 防重）
  const doorRef = useRef<HTMLButtonElement | null>(null);
  const ticketRef = useRef<HTMLButtonElement | null>(null);
  const payGuardUntil = useRef(0);

  const lockGuard = () => {
    payGuardUntil.current = Date.now() + PAY_GUARD_MS;
    setGuard(true);
    window.setTimeout(() => setGuard(false), PAY_GUARD_MS);
  };

  const pay = (board = false) => {
    if (Date.now() < payGuardUntil.current) return;
    lockGuard();
    playSparkAt(ticketRef.current ?? doorRef.current);
    const flying = Math.min(me.coins, fee);
    if (flying > 0) flyCoins({ from: ticketRef.current, coins: flying });
    send({ type: 'PAY_BUS' });
    if (board) send({ type: 'BOARD_BUS' });
  };

  const undo = () => {
    if (Date.now() < payGuardUntil.current) return;
    lockGuard();
    if (paid && paid.coins > 0) flyCoins({ from: ticketRef.current, coins: -paid.coins });
    send({ type: 'UNDO_BUS_PAY' });
  };

  const drag = useDragPlay<null>({
    enabled: true,
    payload: null,
    zones: () => [{ id: 'door', el: doorRef.current, accepts: true }] as DropZoneRef[],
    onDrop: () => (boardStage ? send({ type: 'BOARD_BUS' }) : pay(true)),
  });
  const dragCls =
    `hand-drag bus-ticket-drag${drag.dragging ? ' hand-drag--up' : ''}`;

  const tapTicket = () => {
    if (boardStage) {
      undo(); // 点票 = 拿回付款（与 Undo 钮同效，票根弹簧贴回）
      return;
    }
    if (!canPay && fee > 0) {
      // 点一张盖不住票价的卡：图标+文字是主信号（已在票副行），
      // 币条柔红晕做第三通道——不派发，但车门「Pay later」随时可上
      setDenyN((n) => n + 1);
      denyCoinGlow();
      return;
    }
    pay();
  };

  /* 车费算式行：付过币才列式（纯欠费时方程无意义，只留 owe 行） */
  const mathBefore = paid ? me.coins + paid.coins : 0;
  const ticketSub = boardStage
    ? fee > 0
      ? strings.bus.undoHint
      : strings.actions.busFreeDone
    : fee <= 0
      ? strings.actions.busFreeDone
      : !canPay
        ? (
            <>
              <span aria-hidden="true">🪙 </span>
              {strings.panel.noCoins}
            </>
          )
        : undefined;

  return (
    <div className="panel-body">
      <div className="bus-stage">
        <div className={dragCls} ref={drag.ref} style={drag.style}>
          <PlayableGlow
            active
            sweepKey={`${state.lap}:${state.stationIndex}`}
            pulse={denyN > 0 ? 'warn' : undefined}
            pulseKey={denyN}
          >
            <button
              type="button"
              className="rb-tt-btn"
              data-testid="action-ticket"
              aria-label={boardStage ? strings.bus.undo : payLabel}
              aria-pressed={boardStage}
              onClick={tapTicket}
              disabled={guard}
              ref={ticketRef}
            >
              <TearTicket
                fare={fee > 0 ? `${fee} ${coinWord(fee)}` : undefined}
                name={strings.panel.busTicket}
                sub={ticketSub}
                torn={boardStage}
              />
            </button>
          </PlayableGlow>
        </div>
        <span className="bus-stage-arrow" aria-hidden="true">
          →
        </span>
        {boardStage ? (
          <div className="bus-actions">
            <PlayableGlow active={false} pulse="play" pulseKey={state.log.length}>
              <Button
                variant="primary"
                innerRef={doorRef}
                className="drop-zone drop-zone--door"
                data-testid="action-primary"
                data-primary="true"
                data-key={1}
                speakText={strings.bus.board}
                onClick={() => send({ type: 'BOARD_BUS' })}
              >
                <span className="dz-icon" aria-hidden="true">
                  🚌
                </span>
                {strings.bus.board}
              </Button>
            </PlayableGlow>
            <Button
              variant="secondary"
              className="bus-undo"
              data-key={2}
              speakText={strings.bus.undo}
              disabled={guard}
              onClick={undo}
            >
              <span className="dz-icon" aria-hidden="true">
                ↩
              </span>
              {strings.bus.undo}
            </Button>
          </div>
        ) : (
          <Button
            variant="primary"
            innerRef={doorRef}
            className="drop-zone drop-zone--door"
            data-testid="action-primary"
            data-primary="true"
            data-key={1}
            speakText={payLabel}
            onClick={() => pay()}
          >
            <span className="dz-icon" aria-hidden="true">
              🚌
            </span>
            {payLabel}
          </Button>
        )}
      </div>
      {boardStage && paid!.coins > 0 && (
        <p className="bus-math" data-testid="bus-math">
          {fmt(strings.bus.fareMath, { a: mathBefore, b: paid!.coins, c: me.coins })}
          <span className="bus-math-left">
            {fmt(strings.bus.fareLeft, { n: me.coins })}
          </span>
        </p>
      )}
      {boardStage && paid!.debt > 0 && (
        <p className="bus-owe">{fmt(strings.bus.fareOwe, { n: paid!.debt })}</p>
      )}
      {me.busDebt > 0 && (
        <p className="panel-text">{fmt(strings.game.debtLeft, { n: me.busDebt })}</p>
      )}
      {/* 消息减负审计 D4：面板底广播复读行删除——票面状态 + 欠费行
          已经把结果说清 */}
    </div>
  );
}
