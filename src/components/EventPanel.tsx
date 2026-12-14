/**
 * EventPanel.tsx —— 05 随机事件站（R10 Slice B）：天气转盘照旧演出；
 * 事件卡先入「牌堆翻牌」仪式——点牌堆、卡背顶卡翻开成事件卡
 * （TiltCard 翻面引擎，事件插画为卡面）；落定天气同时以小天气卡立在
 * 事件卡旁（weather 插画）。翻开后两个选择进扇形手牌：花钱卡带价格
 * 宝石、免费卡无宝石；点卡即打出 CHOOSE_EVENT_OPTION——命令、选项、
 * 键位（1=花钱 2=免费）与旧按钮流程完全一致。
 * R10D：花钱卡带余款预告（花 p 币 · 还剩 n 币）；两个方案都进后悔
 * 窗口，窗口里播「后果回声」（买菜钱还够 / 差 n 币 / 一个币没花）。
 * 钱不够时花钱卡仍可点——点出 shake+宝石红闪+币条轻跳（不发命令），
 * 「币不够了」标签做第二通道（interaction #6）。
 */
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { cards } from '../data/cards';
import { strings } from '../data/strings';
import { availableCommands, missingCost } from '../game/selectors';
import { fmt } from '../game/stations/shared';
import { cardName, eventFreeLabel, eventSpendLabel, eventText } from '../i18n/cardText';
import { eventEchoKind } from '../ui/eventEcho';
import { denyCoinGlow } from '../ui/hudNudge';
import {
  nextWeatherPhase,
  weatherCardDelayMs,
} from '../ui/weatherMoment';
import type { WeatherMomentPhase } from '../ui/weatherMoment';
import type { CardId, Command, GameState } from '../game/types';
import { DecisionPills } from './DecisionPills';
import type { DecisionOption } from './DecisionPills';
import { CardView } from './CardView';
/* KeyHelp 已删（审计 C5） */
import { WeatherSpinner } from './WeatherSpinner';
import { AnimatedContent } from './motion/AnimatedContent';
import { FadeContent } from './motion/FadeContent';
import { Deck } from './cards/Deck';
import { playSparkAt } from './cards/PlaySpark';
import { PendingChip } from './cards/PendingChip';
import { usePending } from './cards/usePending';
import { AUTO_DECK_DELAY_MS, dwellMs, keyboardMode, stepOn } from '../ui/stepFlags';


export function EventPanel({
  state,
  send,
  revealed,
  onReveal,
  onWeatherDone,
  momentFloatEl,
}: {
  state: GameState;
  send: (c: Command) => unknown;
  /** R10C（play #1）：翻开状态上移到 Game——它要用它压制翻牌前的
      剧透 toast（「转到XX：『事件名』」在翻开完成前不该上屏） */
  revealed: boolean;
  onReveal: () => void;
  /** R10E（§2 天气时刻）：大卡被点掉 → Game 给世界换天气布景
      （DOM 洗色 + 3D 灯光/雨丝/云速）。引擎结果不动。 */
  onWeatherDone?: (weatherId: CardId) => void;
  /** R2 验收修复：手机横屏时天气时刻的浮层挂载点（Game 在棋盘区
   *  上方提供）；给了就用 portal 把 .weather-moment 送过去浮在压暗
   *  棋盘上（与市场卡扇同一模式），桌面不传、原地渲染 */
  momentFloatEl?: HTMLElement | null;
}) {
  const sub = state.turn?.sub;
  const card =
    sub?.kind === 'event' ? cards.events.find((e) => e.id === sub.eventCardId) : null;
  const weather =
    sub?.kind === 'event'
      ? cards.weather.find((w) => w.id === sub.weatherId)
      : null;
  const me = state.players.find((p) => p.isHuman)!;
  const cmds = availableCommands(state);
  const canSpend = cmds.some((c) => c.type === 'CHOOSE_EVENT_OPTION' && c.option === 'spend');
  const orderIdx = state.turn?.orderIndex ?? 0;
  // R10C 后悔窗口：花钱方案挂起 ~1.5s（撤销片回收）
  // R10D：免费方案同挂窗口——窗口期=「后果回声」的播报位，也是误触收回位
  const pending = usePending();
  const [echo, setEcho] = useState<{ text: string; warn: boolean } | null>(null);
  // denyN 记「哪张卡被拒+第几次」——动画 key 带计数，连点重播
  const [denyN, setDenyN] = useState<{ opt: 'spend' | 'free'; n: number }>({
    opt: 'spend',
    n: 0,
  });
  /* R10E（§2 天气电影时刻）：转盘演出 → 大天气卡浮在舞台等点 →
     点掉后世界换天气（onWeatherDone）再继续事件流程；
     相位推进走纯机 nextWeatherPhase，节奏走 weatherCardDelayMs */
  const [moment, setMoment] = useState<WeatherMomentPhase>('spin');
  /* R10E（§3 大卡时刻）：故事卡也是「点一下继续」的卡——
     open 展示 → sinking 下沉退场 → done 换选项卡扇 */
  const [story, setStory] = useState<'open' | 'sinking' | 'done'>('open');
  const reduced =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

  /* 手感审计 #5：翻牌落定的一瞬在牌堆中心迸一次 PlaySpark——旧版翻开
     只有 event-reveal-pop 独自收尾，比同流程的天气仪式明显安静。Deck
     的 onDraw 正好在翻牌动画结束（或跳过落定）时回调，先量牌堆位置
     再通知 Game 揭晓（揭晓后牌堆卸载，火花挂在 body 上播完）。 */
  const stageRef = useRef<HTMLDivElement | null>(null);
  const handleReveal = () => {
    playSparkAt(stageRef.current?.querySelector('.deck-top'));
    onReveal();
  };

  /* R1-E2：spin 段可点击跳过——定时器存 ref，点舞台任意处即清掉
     定时器并按「已落定」推进相位（nextWeatherPhase 的 landed 迁移），
     不等 1.5s 转完；落定后的大卡仍须点掉（阅读时间归孩子） */
  const spinTimer = useRef<number | null>(null);
  useEffect(() => {
    if (moment !== 'spin') return undefined;
    spinTimer.current = window.setTimeout(
      () => setMoment((p) => nextWeatherPhase(p, 'landed')),
      weatherCardDelayMs(reduced),
    );
    return () => {
      if (spinTimer.current !== null) window.clearTimeout(spinTimer.current);
      spinTimer.current = null;
    };
  }, [moment, reduced]);

  /* R15 E1：天气大卡停一会儿（按字数 1.2–2.5s）自己收起；仍可点一下提前收。
     用键盘在玩时不自动收，节奏归孩子。 */
  const autoWeather = stepOn('E1') && !keyboardMode();
  useEffect(() => {
    if (moment !== 'card' || !autoWeather || sub?.kind !== 'event') return undefined;
    const wid = sub.weatherId;
    if (!wid) return undefined;
    const t = window.setTimeout(() => {
      setMoment((p) => nextWeatherPhase(p, 'tap'));
      onWeatherDone?.(wid);
    }, dwellMs(cardName(wid)));
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moment, autoWeather]);

  const skipSpin = () => {
    if (moment !== 'spin') return;
    if (spinTimer.current !== null) window.clearTimeout(spinTimer.current);
    spinTimer.current = null;
    setMoment((p) => nextWeatherPhase(p, 'landed'));
  };

  // 后悔窗口开→关（命令落地或撤销）时回声同步收掉
  useEffect(() => {
    if (pending.pendingLabel === null) setEcho(null);
  }, [pending.pendingLabel]);

  if (!card || sub?.kind !== 'event') return null;
  const storyWithChoices = stepOn('E3');
  const busy = pending.pendingLabel !== null;
  const price = card.spendOption.coins ?? 0;
  // R10D 回声判定（纯函数）：花后是否还够买菜钱（菜谱缺口=市场价合计）
  const coinsAfter = me.coins - price;
  const gap = missingCost(me);

  /** 「可点不可打」：买不起/后悔窗口占用中再点 → 摇+闪+币条跳，不发令 */
  const deny = (opt: 'spend' | 'free') => {
    setDenyN((d) => ({ opt, n: d.opt === opt ? d.n + 1 : 1 }));
    denyCoinGlow();
  };

  const commit = (option: 'spend' | 'free') => {
    if (option === 'spend') {
      if (!canSpend || busy) {
        deny('spend');
        return;
      }
      if (
        pending.arm(eventSpendLabel(card), () =>
          send({ type: 'CHOOSE_EVENT_OPTION', option: 'spend' }),
        )
      ) {
        const kind = eventEchoKind(price, coinsAfter, gap);
        setEcho(
          kind === 'spendOk'
            ? { text: fmt(strings.event.echoSpendOk, { p: price }), warn: false }
            : { text: fmt(strings.event.echoSpendGap, { n: gap - coinsAfter }), warn: true },
        );
      }
    } else {
      if (busy) {
        deny('free');
        return;
      }
      if (
        pending.arm(eventFreeLabel(card), () =>
          send({ type: 'CHOOSE_EVENT_OPTION', option: 'free' }),
        )
      ) {
        setEcho({ text: strings.event.echoFree, warn: false });
      }
    }
  };

  /* R12：花不花钱是表态不是物品 → 两颗胶囊（DecisionPills）。
     余款预告/钱不够挂在胶囊副行；钱不够仍可点 → commit 里走 deny 反馈 */
  const options: DecisionOption[] = [
    {
      key: 'opt-spend',
      icon: '🪙',
      label: eventSpendLabel(card),
      price,
      note: canSpend
        ? fmt(strings.event.spendPreview, { p: price, n: coinsAfter })
        : strings.panel.noCoins,
      primary: canSpend,
      locked: !canSpend || busy,
      denying: denyN.opt === 'spend' ? denyN.n : 0,
      testid: canSpend ? 'action-primary' : 'action-1',
      dataKey: 1,
      speakText: eventSpendLabel(card),
      onSelect: () => commit('spend'),
    },
    {
      key: 'opt-free',
      icon: '🤲',
      label: eventFreeLabel(card),
      primary: !canSpend,
      locked: busy,
      denying: denyN.opt === 'free' ? denyN.n : 0,
      testid: canSpend ? 'action-2' : 'action-primary',
      dataKey: 2,
      speakText: eventFreeLabel(card),
      onSelect: () => commit('free'),
    },
  ];

  /* R10E（§2）：大天气卡点掉——相位进 done、世界换天气（Game 侧布景） */
  const dismissWeather = () => {
    setMoment((p) => nextWeatherPhase(p, 'tap'));
    if (sub.weatherId) onWeatherDone?.(sub.weatherId);
  };
  /* R10E（§3）：故事卡点掉——先 220ms 下沉退场再放选项扇。
     F31（WS5）：退场走 FadeContent 'sink'——'sinking' 翻转 show，
     退出播完 onExitComplete 才进 'done'（reduced 照旧直切） */
  const dismissStory = () => {
    if (story !== 'open') return;
    if (reduced) {
      setStory('done');
      return;
    }
    setStory('sinking');
  };

  /* R2 验收修复：天气时刻整块抽成变量——手机横屏走 portal 浮到
     压暗棋盘上（相位机/点按跳过/点卡收走的逻辑一字不动） */
  const momentBlock = (
    <div
      className="weather-moment"
      data-testid="weather-moment"
      onClick={moment === 'spin' ? skipSpin : undefined}
    >
      {moment === 'spin' ? (
        <WeatherSpinner
          key={`${sub.weatherId}-${orderIdx}`}
          weatherId={sub.weatherId}
        />
      ) : (
        weather && (
          /* F29（WS5）：大卡时刻入场收编为 AnimatedContent 'moment' */
          <AnimatedContent variant="moment">
            <button
              type="button"
              className="moment-card"
              data-testid="weather-card"
              data-key={1}
              data-primary="true"
              aria-label={cardName(weather.id)}
              onClick={dismissWeather}
            >
              <CardView
                cardId={weather.id}
                icon={weather.icon}
                name={cardName(weather.id)}
              />
              {/* R13 减负：卡面已写天气名，下方重复的大标题撤掉 */}
              {!autoWeather && (
                <span className="moment-tap" aria-hidden="true">
                  {strings.event.cardTap}
                </span>
              )}
            </button>
          </AnimatedContent>
        )
      )}
    </div>
  );

  return (
    <div className="panel-body panel-body--event">
      {/* R10E（§2 天气电影时刻）：转盘推近演出 → 大天气卡浮在舞台等点。
          DOM 路线仍是全部操作的权威（3D 转盘只是跟着演） */}
      {moment !== 'done' ? (
        momentFloatEl ? (
          createPortal(momentBlock, momentFloatEl)
        ) : (
          momentBlock
        )
      ) : (
        <div className="event-stage" ref={stageRef}>
          {/* 落定天气：小天气卡立在边上（wth-* 插画已入册） */}
          {weather && (
            /* F12（WS5）：落定天气卡的滑入由 AnimatedContent 'slide'
               承担——延迟与转盘节奏同走 weatherCardDelayMs */
            <AnimatedContent
              variant="slide"
              distance={14}
              delay={weatherCardDelayMs(reduced)}
              className="event-weather"
              testid="event-weather"
            >
              <CardView
                cardId={weather.id}
                icon={weather.icon}
                name={cardName(weather.id)}
              />
            </AnimatedContent>
          )}
          {revealed ? (
            storyWithChoices ? (
              /* R15 E3：故事卡只展示，不再要点掉——两个选项就在下面 */
              <div className="event-story event-story--inline" data-testid="event-story">
                <span className="event-story-art">
                  <CardView cardId={card.id} icon={card.icon} name={cardName(card.id)} />
                </span>
                <span className="event-story-text">{eventText(card)}</span>
              </div>
            ) : story === 'done' ? null : (
              /* R3 修复（ww 必改 3b）：故事卡不再整卡当按钮——卡面只
                 展示（左图右文），「Tap to go on」是说明文字下方一颗
                 真按钮（≥48px、全宽一行）。旧版把提示丸挤在正文右侧，
                 窄栏下正文被压成细条、丸还只有 44px 高。键盘 1 键与
                 data-testid="event-card" 都落在新按钮上，行为不变。
                 F31：'sinking' 由 FadeContent 'sink' 播退场（enter=false
                 ——入场仍走自身 event-reveal-pop），播完回调 done */
              <FadeContent
                show={story === 'open'}
                variant="sink"
                enter={false}
                duration={220}
                className="event-story"
                onExitComplete={() => setStory('done')}
              >
                <span className="event-story-art">
                  <CardView
                    cardId={card.id}
                    icon={card.icon}
                    name={cardName(card.id)}
                  />
                </span>
                <span className="event-story-text">{eventText(card)}</span>
                <button
                  type="button"
                  className="btn btn--primary event-story-next"
                  data-testid="event-card"
                  data-key={1}
                  data-primary="true"
                  aria-label={strings.event.storyDone}
                  onClick={dismissStory}
                >
                  {strings.event.cardTap}
                </button>
              </FadeContent>
            )
          ) : (
            <Deck
              testid="action-primary"
              dataKey={1}
              ariaLabel={strings.event.deckHint}
              hint={stepOn('E2') ? undefined : strings.event.deckHint}
              autoAfterMs={stepOn('E2') ? AUTO_DECK_DELAY_MS : undefined}
              face={
                <CardView cardId={card.id} icon={card.icon} name={cardName(card.id)} />
              }
              onDraw={handleReveal}
            />
          )}
        </div>
      )}

      {moment === 'done' && revealed && (story === 'done' || storyWithChoices) && (
        <>
          <div className="panel-foot">
            {/* R13 减负：「你会怎么做？」小标题撤掉——两颗胶囊本身就是问题 */}
            {/* R10D（education #7）：后悔窗口里播「后果回声」——花了币
                买菜钱还够不够 / 一个币没花留给后面；窗口关（落地或撤销）
                回声同步收掉 */}
            {pending.pendingLabel !== null && (
              <PendingChip label={pending.pendingLabel} onCancel={pending.cancel} />
            )}
            {echo !== null && (
              <p
                className={'panel-echo' + (echo.warn ? ' panel-echo--warn' : '')}
                role="status"
                data-testid="event-echo"
              >
                {echo.text}
              </p>
            )}
            <DecisionPills options={options} ariaLabel={strings.event.choose} />
            {/* 消息减负审计 C5：键盘帮助行删除（统一进指南第 2 页） */}
          </div>
        </>
      )}
    </div>
  );
}
