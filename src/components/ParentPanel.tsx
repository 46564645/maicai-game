/**
 * ParentPanel.tsx —— 06 AI 家长站（G5）。
 * parentUse：「现在用」/「这次先不用」（每人每局 1 次）。
 * parentAnswer：聊天气泡 + 图卡选项（数字键 1..n）+ 打字提交 + 「听一听
 *   问题」钮（R10D interaction #7：不再是假语音钮——点了用既有 TTS 把
 *   当前问题读出来、把图卡扇滚进视野；绝不派发答案，两条真输入路是
 *   图卡和打字）。判定在引擎（图卡 tags / 打字 keywords），判不出时
 *   AI 给图卡兜底（fallbackLine 进 log，这里显示为 AI 气泡）。
 * parentSettle：①②说清后「就这样吧（拿 1 币）」或「继续回答」。
 *
 * R7 真对话（src/parent/parentLive.ts）：本地构建注入了 DeepSeek key 时，
 * 问答区改为真对话——家长的话由大模型生成（按当前语言的系统提示词），
 * 图卡仍是快捷回复、打字照旧；孩子在真对话里给出的答案先记在面板里，
 * 道别后**原样回放给引擎**（PARENT_ANSWER 序列），说清判定与发币仍
 * 100% 由引擎按既有规则决定，LLM 碰不到币。对话任一步失败（超时/断网/
 * 接口错误）先由 parentLive 自动重试一次（~800ms，非超时失败才重试），
 * 仍失败则无缝切回下面的离线脚本流程（引擎对话还停在原地，
 * 孩子不会看到报错、不会卡住）。没有 key 时本文件行为与 R6/R8 完全一致。
 * R9：每个分支顶部有状态点——真对话绿「Live chat」/离线脚本灰
 * 「Offline script」，不再分不清当前走的是哪条路。
 */
import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { cards } from '../data/cards';
import type { ParentOption } from '../data/cards';
import { strings } from '../data/strings';
import { fmt } from '../game/stations/shared';
import {
  parentIntro,
  parentOptionLabel,
  parentQuestionText,
  parentSettleLabel,
} from '../i18n/cardText';
import type { Command, GameState, ParentAnswer, ParentDialog } from '../game/types';
import {
  fetchParentReply,
  PARENT_FREE_CHAT_TURN_CAP,
  PARENT_MAX_ROUNDS,
  parentLiveAvailable,
} from '../parent/parentLive';
import type { ParentTurn } from '../parent/parentLive';
import {
  canHangUp,
  nextOpenTopic,
  replayForEngine,
  TOPIC_COUNT,
  topicCoverage,
} from '../parent/topics';
import { speakText, stopVoice } from '../ui/voice';
import { AnswerModeToggle, ParentComposer, useAnswerMode } from './ParentComposer';
import { Button } from './Button';
import { CardView } from './CardView';
import { TextType } from './reactbits/TextType';
import { Hand } from './cards/Hand';
import { PendingChip } from './cards/PendingChip';
import { PlayableGlow } from './cards/PlayableGlow';
import { TiltCard } from './cards/TiltCard';
import { PENDING_MS } from './cards/pendingCommit';
import type { HandItem } from './cards/Hand';
import { withEmoji } from '../ui/emoji';

interface LiveBubble {
  who: 'ai' | 'me' | 'sys';
  text: string;
  /** 本地提示：只显示，不进 API 对话历史（R10D：假语音占位提示已撤） */
  local?: boolean;
}

interface LiveSession {
  bubbles: LiveBubble[];
  /** 孩子在真对话里给出的答案，道别后按顺序回放给引擎判定 */
  answers: ParentAnswer[];
  turns: number;
  busy: boolean;
  done: boolean;
}

/** R10 Slice B：图卡扇（§1.6）——每张是 PlayableGlow+TiltCard+CardView；
 *  点卡交给外层 flyCard 做选卡飞入。键位 1..n 与旧网格完全一致。 */
function OptionFan({
  options,
  locked,
  flyKey,
  onPick,
}: {
  options: ParentOption[];
  locked: boolean;
  flyKey: string | null;
  onPick: (o: ParentOption, el: HTMLElement) => void;
}) {
  const items: HandItem[] = options.map((o, i) => ({
    key: o.id,
    className: flyKey === o.id ? 'hand-item--src' : undefined,
    node: (
      <PlayableGlow active={!locked} className={locked ? 'pglow--dim' : ''}>
        <TiltCard
          glare
          front={
            <CardView
              icon={o.icon}
              name={parentOptionLabel(o)}
              locked={locked}
              keyHint={String(i + 1)}
              dataKey={i + 1}
              primary={i === 0}
              testid={i === 0 ? 'action-primary' : `action-parent-${o.id}`}
              ariaLabel={`${i + 1} ${parentOptionLabel(o)}`}
              onClick={(e) => onPick(o, e.currentTarget)}
            />
          }
        />
      </PlayableGlow>
    ),
  }));
  return <Hand className="parent-fan" items={items} ariaLabel={strings.parent.pickHint} />;
}

/** R10C（play #3）：家长形象常驻——圆形紫衬头像 + 「AI 家长」名签，
 *  让「这是在跟谁说话」先成立，再谈问题（不是一上来就答题卡） */
function ParentHero({ children }: { children?: ReactNode }) {
  return (
    <div className="parent-hero-row">
      <p className="parent-hero" aria-hidden="true">
        <span className="parent-hero-avatar">{withEmoji('👩')}</span>
        <span className="parent-hero-name">{strings.parent.parentName}</span>
      </p>
      {children}
    </div>
  );
}

/* 交互审 U4：原 R9 状态点（「Live chat / Offline script」）已撤——
   那是给开发者看的管线状态，孩子不需要知道背后走真对话还是脚本；
   i18n 的 statusLive/statusOffline 键保留未用，管线逻辑不变。 */

export function ParentPanel({
  state,
  send,
}: {
  state: GameState;
  send: (c: Command) => unknown;
}) {
  const pd = state.pendingDecision;
  const d = state.parentDialog;
  const me = state.players.find((p) => p.isHuman)!;
  const data = cards.parentStation;
  const fanRef = useRef<HTMLDivElement | null>(null);
  /* R14：说话 / 打字 两种回答模式（说话模式下家长的话自动读出来） */
  const [mode, setMode] = useAnswerMode();
  const parentSay = (t: string, onEnd?: () => void) => {
    if (mode === 'voice') speakText(t, { persona: 'parent', onEnd });
    else onEnd?.();
  };
  // 离开家长站就停掉朗读
  useEffect(() => () => stopVoice(), []);

  /* —— R7 真对话会话状态 —— */
  const [live, setLive] = useState<LiveSession | null>(null);
  const liveCtl = useRef({ started: false, completing: false, settleWatch: false });
  const liveChatRef = useRef<HTMLDivElement>(null);
  const dialogOpen = !!d && d.playerId === me.id;

  /* —— R10 Slice B：图卡扇 + 选卡飞入（§1.6 selection flight）——
     点图卡 → 克隆沿 transform 飞向聊天区（420ms）→ 落地才派发答案；
     reduced-motion 缩到 120ms。飞行中锁卡，防连点重复派发。 */
  const [fly, setFly] = useState<{
    key: string;
    rect: { x: number; y: number; w: number; h: number };
    dx: number;
    dy: number;
    icon: string;
    label: string;
    /** R10C 后悔窗口：飞行落定后卡「泊」在聊天区边上一小段，
        撤销片/点飞卡都能收回，泊停到期才真正派发答案 */
    parked?: boolean;
  } | null>(null);
  const flyTimer = useRef<number | null>(null);
  /* R10C（play #3 / education #2）：离线脚本里「已说清」那条要回声孩子
     自己的答句（发令时记下展示句）。示范对话（demoOff）已随审计
     E2 整体删除 */
  const [echoes, setEchoes] = useState<Record<number, string>>({});
  // 最新版 liveAnswer 的引用：飞行结束时回调仍用点击后的新闭包
  const liveAnswerRef = useRef<
    ((answer: ParentAnswer, displayText: string) => void) | null
  >(null);
  // 离线脚本聊天区锚点（飞行的落点量取对象）
  const offlineChatRef = useRef<HTMLDivElement | null>(null);
  useEffect(
    () => () => {
      if (flyTimer.current !== null) window.clearTimeout(flyTimer.current);
    },
    [],
  );

  const flyCard = (
    el: HTMLElement,
    key: string,
    icon: string,
    label: string,
    target: Element | null,
    locked: boolean,
    dispatch: () => void,
  ) => {
    if (locked || fly) return;
    const from = el.getBoundingClientRect();
    const to = target?.getBoundingClientRect();
    const dx = to ? to.x + to.width / 2 - (from.x + from.width / 2) : 0;
    const dy = to
      ? to.y + to.height - 20 - (from.y + from.height / 2)
      : -90;
    setFly({
      key,
      rect: { x: from.x, y: from.y, w: from.width, h: from.height },
      dx,
      dy,
      icon,
      label,
    });
    const rm =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
    const flyMs = rm ? 120 : 420;
    flyTimer.current = window.setTimeout(() => {
      // 落定 → 泊停：卡停在聊天区边上可点收回，撤销片同步显示
      setFly((f) => (f ? { ...f, parked: true } : f));
      flyTimer.current = window.setTimeout(() => {
        setFly(null);
        dispatch();
      }, PENDING_MS - flyMs);
    }, flyMs);
  };

  /** 后悔窗口撤销：清计时器 + 克隆消失 → 源卡重新露出（没派发过） */
  const cancelFly = () => {
    if (flyTimer.current !== null) window.clearTimeout(flyTimer.current);
    flyTimer.current = null;
    setFly(null);
  };

  /* 飞行克隆：fixed 层，左/top/宽高量自源卡 rect，沿 --fly-dx/dy 位移缩放淡出；
     泊停态（parked）去掉飞出动画、恢复可见可点——点它=收回这张答案 */
  const flyEl =
    fly &&
    createPortal(
      <div
        className={`card-fly${fly.parked ? ' card-fly--parked' : ''}`}
        style={
          {
            left: fly.rect.x,
            top: fly.rect.y,
            width: fly.rect.w,
            height: fly.rect.h,
            '--fly-dx': `${fly.dx.toFixed(1)}px`,
            '--fly-dy': `${fly.dy.toFixed(1)}px`,
          } as CSSProperties
        }
        role={fly.parked ? 'button' : undefined}
        aria-label={fly.parked ? fly.label : undefined}
        aria-hidden={fly.parked ? undefined : true}
        onClick={fly.parked ? cancelFly : undefined}
      >
        <CardView icon={fly.icon} name={fly.label} />
      </div>,
      document.body,
    );
  const flyChip =
    fly?.parked === true ? (
      <PendingChip label={fly.label} onCancel={cancelFly} />
    ) : null;

  // 对话打开且本地有 key → 开一场真对话（每场只开一次；失败后 started
  // 保持 true，本局内不再重试，面板回退到离线脚本）。对话关闭 → 复位。
  useEffect(() => {
    if (dialogOpen && parentLiveAvailable() && !liveCtl.current.started) {
      liveCtl.current.started = true;
      setLive({ bubbles: [], answers: [], turns: 0, busy: false, done: false });
    }
    if (!d) {
      liveCtl.current.started = false;
      liveCtl.current.completing = false;
      liveCtl.current.settleWatch = false;
      setLive(null);
    }
  }, [dialogOpen, d]);

  // 真对话收尾回放后看引擎落点：已结束 → 无事；停在「就这样吧」→ 对话
  // 已经道别，按既有 PARENT_SETTLE 信号收尾（币数仍由引擎定）；还剩
  // 步数没判完 → 关掉真对话层，离线脚本从当前步继续（不会卡住）。
  useEffect(() => {
    if (!liveCtl.current.settleWatch) return;
    if (!d) {
      liveCtl.current.settleWatch = false;
      return;
    }
    if (pd.kind === 'parentSettle') {
      liveCtl.current.settleWatch = false;
      send({ type: 'PARENT_SETTLE' });
    } else if (pd.kind === 'parentAnswer') {
      liveCtl.current.settleWatch = false;
      setLive(null);
    }
  }, [pd.kind, d, send]);

  // R14 说话模式：开场与每个新问题自动读出来（真对话的回复在 liveAnswer 里读）
  const spokenKey = useRef('');
  useEffect(() => {
    if (!dialogOpen || mode !== 'voice') return;
    const qs = cards.parentStation.questions;
    const key = live ? 'live-open' : `off-${d?.step ?? 0}`;
    if (spokenKey.current === key || (live && live.bubbles.length > 0)) return;
    spokenKey.current = key;
    const step = Math.min(d?.step ?? 0, qs.length - 1);
    const line = step === 0 ? `${parentIntro()} ${parentQuestionText(qs[0])}` : parentQuestionText(qs[step]);
    speakText(line, { persona: 'parent' });
  }, [dialogOpen, mode, live, d?.step]);

  // 真对话聊天区滚到最新一条
  useEffect(() => {
    const el = liveChatRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [live?.bubbles.length, live?.busy]);

  /* —— 开场：现在用 / 这次先不用 —— */
  if (pd.kind === 'parentUse') {
    return (
      <div className="panel-body">
        <ParentHero />
        <div className="chat">
          <p className="chat-bubble chat-bubble--ai">
            <TextType text={parentIntro()} />
          </p>
        </div>
        <div className="panel-actions">
          <Button
            variant="primary"
            keyHint="1"
            data-testid="action-primary"
            data-primary="true"
            data-key={1}
            speakText={strings.parent.useNow}
            onClick={() => send({ type: 'PARENT_BEGIN' })}
          >
            {strings.parent.useNow}
          </Button>
          <Button
            variant="secondary"
            keyHint="2"
            data-testid="action-2"
            data-key={2}
            onClick={() => send({ type: 'PARENT_SKIP' })}
          >
            {strings.parent.useLater}
          </Button>
        </div>
        {/* R10C：评分口径说明撤下——先聊天，币的夸奖在结算时事后给 */}
      </div>
    );
  }

  if (!d || d.playerId !== me.id) return null;
  const questions = data.questions;

  /* —— R7 真对话 / R14 自由对话（有 key 或代理，且会话进行中） ——
     孩子随便说，AI 家长自然接话，慢慢聊到四件事；四件事都聊到、或孩子点
     「说完啦」（①② 聊到后才出现）、或说满 10 句 → 家长道别 → 把能说清
     各问的话按顺序回放给引擎，币数照旧由引擎定。 */
  if (live) {
    const covered = topicCoverage(live.answers);
    const open = nextOpenTopic(covered);
    const liveQ = open >= 0 ? questions[open] : null;

    const completeLive = (answers: ParentAnswer[]) => {
      if (liveCtl.current.completing) return;
      liveCtl.current.completing = true;
      liveCtl.current.settleWatch = true;
      // R15 修：只回放「能让引擎正好停在结算点」的部分——四件都说清就全回放
      // （2 币）；否则只回放 ①②（1 币，引擎停在「就这样吧」由 settleWatch 收尾）。
      // 旧版把 ①②③ 都回放，引擎会停在第 4 问，道别后又冒出离线问题。
      const replay = replayForEngine(answers);
      const use = replay.length >= TOPIC_COUNT ? replay : replay.slice(0, 2);
      for (const a of use) send({ type: 'PARENT_ANSWER', answer: a });
    };

    const liveAnswer = async (answer: ParentAnswer, displayText: string, hangUp = false) => {
      if (live.busy || live.done) return;
      const turns = live.turns + 1;
      const answers = hangUp ? live.answers : [...live.answers, answer];
      const nowCovered = topicCoverage(answers);
      const capHit = turns >= PARENT_FREE_CHAT_TURN_CAP || turns >= PARENT_MAX_ROUNDS;
      // 道别：孩子点了「说完啦」、四件都聊到、或说满上限且 ①② 已说清。
      // 说满上限但 ①② 还没说清 → 不道别，转到图卡问答接着聊（handOff）
      const ending = hangUp || nowCovered.every(Boolean) || (capHit && canHangUp(nowCovered));
      const handOff = capHit && !ending;
      const history: ParentTurn[] = [
        { role: 'assistant', content: parentIntro() },
        { role: 'assistant', content: parentQuestionText(questions[0]) },
        ...live.bubbles
          .filter((b) => !b.local && b.who !== 'sys')
          .map<ParentTurn>((b) => ({
            role: b.who === 'ai' ? 'assistant' : 'user',
            content: b.text,
          })),
        { role: 'user', content: displayText },
      ];
      stopVoice();
      setLive({
        ...live,
        bubbles: [...live.bubbles, { who: 'me', text: displayText }],
        answers,
        turns,
        busy: true,
      });
      try {
        const reply = await fetchParentReply({
          history,
          childTurns: turns,
          free: { covered: nowCovered, ending },
        });
        setLive((cur) =>
          cur
            ? {
                ...cur,
                bubbles: [...cur.bubbles, { who: 'ai', text: reply }],
                busy: false,
                done: ending,
              }
            : cur,
        );
        if (ending) {
          // 让孩子看完/听完道别再收尾结算
          let fired = false;
          const fin = () => {
            if (fired) return;
            fired = true;
            completeLive(answers);
          };
          parentSay(reply, () => setTimeout(fin, 600));
          setTimeout(fin, mode === 'voice' ? 12000 : 1800);
        } else if (handOff) {
          parentSay(reply);
          setTimeout(() => completeLive(answers), 1200);
        } else {
          parentSay(reply);
        }
      } catch (err) {
        // 任一失败：无缝回退离线脚本（引擎对话未动，从当前步继续答）
        console.warn('[parent-live] 回退离线对话：', err instanceof Error ? err.message : err);
        setLive(null);
      }
    };
    // 飞行延迟回调拿最新版 liveAnswer（飞行中可能到了新回复，busy 等已更新）
    liveAnswerRef.current = liveAnswer;

    const hangUpBtn =
      canHangUp(covered) && !live.done ? (
        <Button
          variant="secondary"
          data-testid="parent-hangup"
          disabled={live.busy}
          onClick={() =>
            void liveAnswer({ mode: 'text', text: '' }, strings.parent.hangUp, true)
          }
        >
          {strings.parent.hangUp}
        </Button>
      ) : null;

    return (
      <div className="panel-body panel-body--parent">
        <ParentHero>
          <AnswerModeToggle mode={mode} setMode={setMode} />
        </ParentHero>
        <div className="chat" data-testid="parent-chat" ref={liveChatRef}>
          {/* B16：家长（AI）气泡逐字显出；孩子的话直出 */}
          <p className="chat-bubble chat-bubble--ai">
            <TextType text={parentIntro()} />
          </p>
          <p className="chat-bubble chat-bubble--ai">
            <TextType text={parentQuestionText(questions[0])} />
          </p>
          {live.bubbles.map((b, i) =>
            b.who === 'sys' ? null : (
              <p key={i} className={`chat-bubble chat-bubble--${b.who}`}>
                {b.who === 'ai' ? <TextType text={b.text} /> : b.text}
              </p>
            ),
          )}
          {live.busy && (
            <p className="chat-bubble chat-bubble--ai chat-bubble--thinking" aria-live="polite">
              <span className="typing-dots" aria-label={strings.game.thinking}>
                <i />
                <i />
                <i />
              </span>
            </p>
          )}
        </div>
        {/* 快捷回复：还没聊到的那件事给一排图卡（说不出口的孩子点一张也行） */}
        {liveQ && !live.done && (
          <div ref={fanRef}>
            <OptionFan
              options={liveQ.options}
              locked={live.busy || live.done}
              flyKey={fly?.key ?? null}
              onPick={(o, el) =>
                flyCard(
                  el,
                  o.id,
                  o.icon,
                  parentOptionLabel(o),
                  liveChatRef.current,
                  live.busy || live.done,
                  () =>
                    void liveAnswerRef.current?.(
                      { mode: 'card', optionId: o.id },
                      parentOptionLabel(o),
                    ),
                )
              }
            />
          </div>
        )}
        {flyEl}
        <div className="panel-foot">
          {flyChip}
          <ParentComposer
            mode={mode}
            setMode={setMode}
            disabled={live.busy || live.done}
            onAnswer={(t) => void liveAnswer({ mode: 'text', text: t }, t)}
            extra={hangUpBtn}
          />
        </div>
      </div>
    );
  }

  const step = Math.min(d.step, questions.length - 1);
  const q = questions[step];
  // AI 家长真正说的话带 asAi 标记（兜底/语音提示）；其余日志是系统提示，
  // 绝不放进 AI 气泡，单独用居中小字灰行展示（ADAPTATION 第 8 条）
  const mine = state.log.filter((e) => e.playerId === me.id);
  const lastAi = [...mine].reverse().find((e) => e.asAi)?.text;
  /* 消息减负审计 E1：系统行（lastSystem）不再取——ChatHistory 的
     chat-system 渲染已删，日志复述不进聊天区 */

  const answerText = (t: string) => {
    setEchoes((m) => ({ ...m, [step]: t }));
    send({ type: 'PARENT_ANSWER', answer: { mode: 'text', text: t } });
  };

  /* —— ①②说清后的「就这样吧 / 继续回答」—— */
  if (pd.kind === 'parentSettle') {
    return (
      <div className="panel-body">
        <ParentHero />
        <ChatHistory d={d} aiText={lastAi} echoes={echoes} />
        {/* 交互审 U7：卡面结算钮原文「That's all (get 1 coin)」把命令
            和报酬塞进一只按钮——钮面只留命令（parent.settleBtn），
            +1 币的事实平铺成钮上方一行普通文字；朗读仍用卡面全句 */}
        <p className="panel-text">{strings.parent.settleFact}</p>
        <div className="panel-actions">
          <Button
            variant="primary"
            keyHint="1"
            data-testid="action-primary"
            data-primary="true"
            data-key={1}
            speakText={parentSettleLabel()}
            onClick={() => send({ type: 'PARENT_SETTLE' })}
          >
            {strings.parent.settleBtn}
          </Button>
          <Button
            variant="secondary"
            keyHint="2"
            data-testid="action-2"
            data-key={2}
            onClick={() => send({ type: 'ACK' })}
          >
            {strings.parent.settleGo}
          </Button>
        </div>
      </div>
    );
  }

  /* —— 问答（图卡 + 打字 + 语音占位）—— */
  return (
    <div className="panel-body panel-body--parent">
      <ParentHero>
        <AnswerModeToggle mode={mode} setMode={setMode} />
      </ParentHero>
      <div ref={offlineChatRef} className="parent-scroll">
        <ChatHistory d={d} aiText={lastAi} echoes={echoes} />
      </div>
      <p className="panel-subtitle">
        {fmt(strings.parent.questionOf, { a: step + 1, b: questions.length })}
        {/* 消息减负审计 E3：pickHint 只在第一题出现 */}
        {d.step === 0 && <> · {strings.parent.pickHint}</>}
      </p>
      <div ref={fanRef}>
        <OptionFan
          options={q.options}
          locked={false}
          flyKey={fly?.key ?? null}
          onPick={(o, el) => {
            setEchoes((m) => ({ ...m, [step]: parentOptionLabel(o) }));
            flyCard(
              el,
              o.id,
              o.icon,
              parentOptionLabel(o),
              offlineChatRef.current,
              false,
              () => send({ type: 'PARENT_ANSWER', answer: { mode: 'card', optionId: o.id } }),
            );
          }}
        />
      </div>
      {flyEl}
      <div className="panel-foot">
        {flyChip}
        <ParentComposer mode={mode} setMode={setMode} disabled={false} onAnswer={answerText} />
      </div>
    </div>
  );
}

/** 聊天气泡：AI 家长提问在左，已答清的问题右侧回孩子的答句 + ✓；
 *  系统提示不进聊天区（消息减负审计 E1：原居中小字灰行已删）；
 *  R10C 的 Q1 示范对话已随审计 E2 删除 */
function ChatHistory({
  d,
  aiText,
  echoes = {},
}: {
  d: ParentDialog;
  aiText?: string;
  /** 每步孩子自己的答句（面板侧记，引擎不改） */
  echoes?: Record<number, string>;
}) {
  const questions = cards.parentStation.questions;
  // R15 修：停在「就这样 / 继续回答」时 step 已指向下一问——那一问还没问，
  // 不该提前显示（旧版会多出一问和一个假的「✓ 说清楚了」）
  const upto = d.offerSettle ? d.step - 1 : Math.min(d.step, questions.length - 1);
  const ref = useRef<HTMLDivElement>(null);
  // 竖屏聊天区限高：每次换问题都滚到最新一条，当前问题永远看得见
  useEffect(() => {
    const el = ref.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [d.step, d.offerSettle, aiText]);
  return (
    <div className="chat" data-testid="parent-chat" ref={ref}>
      {/* 消息减负审计 E1：原 chat-system 系统行渲染已删 */}
      <p className="chat-bubble chat-bubble--ai">
        <TextType text={parentIntro()} />
      </p>
      {questions.slice(0, upto + 1).map((qq, i) => (
        <span key={qq.id} className="chat-pair">
          {/* B16：家长问句同样走打字机定速显出（tap-to-complete 可点） */}
          <p className="chat-bubble chat-bubble--ai">
            <TextType text={parentQuestionText(qq)} />
          </p>
          {/* 消息减负审计 E2（§7 风险项，独立提交）：第一问前的
              「示范」对话块（示范标签 + 示范答句 + 提示 + 跳过钮，
              共 4 个消息件）整体删除——第一题的题面 + 选项卡 +
              pickHint 已经把「点一张卡回答」说清，示范是在孩子
              回答前先替他答一遍，属可删的教学冗余 */}
          {(i < upto || (i === upto && d.offerSettle)) && (
            <p className="chat-bubble chat-bubble--me">
              {echoes[i] !== undefined
                ? fmt(strings.parent.echoLine, { item: echoes[i] })
                : strings.parent.clearedMark}
            </p>
          )}
        </span>
      ))}
      {aiText && (
        <p className="chat-bubble chat-bubble--ai" aria-live="polite">
          <TextType text={aiText} />
        </p>
      )}
    </div>
  );
}
