/**
 * ParentComposer.tsx —— R14：家长站回答区（说话 / 打字 两种模式）。
 *
 * - 说话模式：一颗大麦克风钮（≥72px）。点一下开始听，边说边把识别出的字
 *   显示在钮旁；停顿后自动结束并发送；再点一下 = 提前结束并发送。
 *   麦克风被拒/连不上 → 友好提示并自动切到打字模式。
 * - 打字模式：原来的输入框 + 句首启口片 + 「说好了」。
 * - 模式记在 localStorage（下次进家长站保持孩子上次的选择）。
 * 浏览器不支持语音识别（如 Firefox）时只显示打字模式，不出切换钮。
 */
import { useEffect, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { strings } from '../data/strings';
import { getLang } from '../i18n/store';
import { listenOnce, speechInputSupported } from '../parent/speechInput';
import type { ListenError } from '../parent/speechInput';
import { stopVoice } from '../ui/voice';
import { Button } from './Button';

export type AnswerMode = 'voice' | 'type';
const MODE_KEY = 'maicai-parent-mode';

export function initialAnswerMode(): AnswerMode {
  if (!speechInputSupported) return 'type';
  try {
    const v = localStorage.getItem(MODE_KEY);
    if (v === 'voice' || v === 'type') return v;
  } catch {
    /* 无 localStorage */
  }
  return 'voice';
}

export function useAnswerMode(): [AnswerMode, (m: AnswerMode) => void] {
  const [mode, setModeState] = useState<AnswerMode>(initialAnswerMode);
  const setMode = (m: AnswerMode) => {
    setModeState(m);
    try {
      localStorage.setItem(MODE_KEY, m);
    } catch {
      /* 忽略 */
    }
  };
  return [mode, setMode];
}

function MicIcon() {
  return (
    <svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true">
      <rect x="8.5" y="2.5" width="7" height="12" rx="3.5" fill="currentColor" />
      <path
        d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3.5M8.5 21.5h7"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function KeyboardIcon() {
  return (
    <svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true">
      <rect x="2.5" y="6" width="19" height="12" rx="3" fill="none" stroke="currentColor" strokeWidth="2" />
      <path
        d="M6.5 10h1M10.5 10h1M14.5 10h1M17.5 10h.5M7 14h10"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** 说话 / 打字 切换钮（放在家长名签那一行右侧；浏览器不支持语音识别时不显示） */
export function AnswerModeToggle({
  mode,
  setMode,
}: {
  mode: AnswerMode;
  setMode: (m: AnswerMode) => void;
}) {
  if (!speechInputSupported) return null;
  return (
    <div className="answer-mode" role="radiogroup" aria-label={strings.parent.modeLabel}>
      {(['voice', 'type'] as const).map((m) => (
        <button
          key={m}
          type="button"
          role="radio"
          aria-checked={mode === m}
          data-testid={`parent-mode-${m}`}
          className={`answer-mode-btn${mode === m ? ' answer-mode-btn--on' : ''}`}
          onClick={() => setMode(m)}
        >
          {m === 'voice' ? <MicIcon /> : <KeyboardIcon />}
          <span>{m === 'voice' ? strings.parent.modeVoice : strings.parent.modeType}</span>
        </button>
      ))}
    </div>
  );
}

export function ParentComposer({
  mode,
  setMode,
  disabled,
  onAnswer,
  extra,
}: {
  mode: AnswerMode;
  setMode: (m: AnswerMode) => void;
  /** 家长正在想/说、或对话已结束：不收新回答 */
  disabled: boolean;
  /** 孩子说完/写完一句 */
  onAnswer: (text: string) => void;
  /** 回答区右侧的附加钮（如「说完啦，再见」） */
  extra?: ReactNode;
}) {
  const [text, setText] = useState('');
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState('');
  const [note, setNote] = useState<string | null>(null);
  const stopRef = useRef<(() => void) | null>(null);

  // 离开 / 切模式 / 被禁用：停掉正在进行的录音
  useEffect(() => () => stopRef.current?.(), []);
  useEffect(() => {
    if ((disabled || mode !== 'voice') && stopRef.current) {
      stopRef.current();
      stopRef.current = null;
    }
  }, [disabled, mode]);

  useEffect(() => setNote(null), [mode]);

  const onListenError = (err: ListenError) => {
    if (err === 'no-speech') {
      setNote(strings.parent.micNoSpeech);
      return;
    }
    setNote(err === 'network' ? strings.parent.micNetwork : strings.parent.micDenied);
    if (err === 'not-allowed' || err === 'network') setMode('type');
  };

  const toggleMic = () => {
    if (disabled) return;
    if (listening) {
      stopRef.current?.(); // 提前结束 → onend 里提交已听到的
      return;
    }
    stopVoice(); // 家长还在说就先打断，孩子要说话了
    setNote(null);
    setHeard('');
    setListening(true);
    stopRef.current = listenOnce(getLang(), {
      onInterim: setHeard,
      onFinal: (t) => {
        if (t) onAnswer(t);
        else setNote((n) => n ?? strings.parent.micNoSpeech);
      },
      onError: onListenError,
      onEnd: () => {
        setListening(false);
        stopRef.current = null;
        setHeard('');
      },
    });
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const t = text.trim();
    if (!t || disabled) return;
    setText('');
    onAnswer(t);
  };


  if (mode === 'voice' && speechInputSupported) {
    return (
      <div className="composer composer--voice">
        <div className="talk-row">
          <button
            type="button"
            className={`mic-btn${listening ? ' mic-btn--on' : ''}`}
            data-testid="parent-mic"
            aria-pressed={listening}
            aria-label={listening ? strings.parent.micListening : strings.parent.micStart}
            disabled={disabled && !listening}
            onClick={toggleMic}
          >
            <span className="mic-ring" aria-hidden="true" />
            <span className="mic-ring mic-ring--2" aria-hidden="true" />
            <MicIcon />
          </button>
          <p className="talk-status" aria-live="polite">
            {listening
              ? heard || strings.parent.micListening
              : (note ?? (disabled ? '' : strings.parent.micStart))}
          </p>
          {extra}
        </div>
      </div>
    );
  }

  return (
    <div className="composer composer--type">
      {note && <p className="talk-status">{note}</p>}
      <div className="starter-chips">
        {strings.parent.starters.map((s) => (
          <button
            key={s}
            type="button"
            className="starter-chip"
            onClick={() => setText((t) => (t ? t + s : s))}
          >
            {s}
          </button>
        ))}
      </div>
      <form className="parent-input-row" onSubmit={submit}>
        <input
          className="parent-input"
          type="text"
          value={text}
          data-testid="parent-text-input"
          placeholder={strings.parent.typePlaceholder}
          aria-label={strings.parent.typePlaceholder}
          onChange={(e) => setText(e.target.value)}
        />
        <Button
          variant="secondary"
          type="submit"
          data-testid="action-parent-text"
          disabled={!text.trim() || disabled}
        >
          {strings.parent.sendText}
        </Button>
        {extra}
      </form>
    </div>
  );
}
