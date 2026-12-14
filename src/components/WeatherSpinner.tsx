/**
 * WeatherSpinner.tsx —— 天气转盘（唯一转盘，不决定步数）。
 * 结果由引擎先定（sub.weatherId），本组件只负责演出：CSS 旋转 → 停在结果，
 * prefers-reduced-motion 时直接停在结果不做动画。
 */
import type { CSSProperties } from 'react';
import { cards } from '../data/cards';
import { strings } from '../data/strings';
import { fmt } from '../game/stations/shared';
import { cardName } from '../i18n/cardText';
import { WeatherIcon } from './WeatherIcon';
/* ShinyTextOnce 随结果文字行退役（审计 D10） */
import type { CardId } from '../game/types';

/** 扇区底色：与 WeatherSpinner3D 的 SECTOR_TINT 同值 */
const SECTOR: Record<string, string> = {
  'wth-sunny': '#FFE9A8',
  'wth-rainy': '#CFE0FF',
  'wth-windy': '#D5F2E3',
};

export function WeatherSpinner({ weatherId }: { weatherId: CardId | null }) {
  const items = cards.weather;
  const n = items.length;
  const idx = Math.max(0, items.findIndex((w) => w.id === weatherId));
  const step = 360 / n;
  // 转两圈后让目标停在顶部指针：轮盘转 (720 - idx*step)，
  // 图标反向补偿保持选中项水平。
  const endDeg = 720 - idx * step;
  const landed = items[idx];
  return (
    <div
      className="weather-spin"
      data-testid="weather-spinner"
      role="img"
      aria-label={fmt(strings.event.spunTo, { name: landed ? cardName(landed.id) : '' })}
    >
      <div className="weather-dial">
        <span className="weather-pointer" aria-hidden="true">
          <svg viewBox="0 0 20 16" width="1em" height="0.8em">
            <path d="M3 2 H17 L10 14 Z" fill="currentColor" stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
          </svg>
        </span>
        <div
          className="weather-wheel"
          style={
            {
              '--spin-end': `${endDeg}deg`,
              // R13.4：与 3D 盘面同色的扇区（每项居中于自己的扇区）
              background: `conic-gradient(from ${-step / 2}deg, ${items
                .map((w, i) => `${SECTOR[w.id] ?? '#FFF8EA'} ${i * step}deg ${(i + 1) * step}deg`)
                .join(', ')})`,
            } as CSSProperties
          }
        >
          {items.map((w, i) => (
            <span
              key={w.id}
              className="weather-wheel-item"
              style={
                {
                  '--item-deg': `${i * step}deg`,
                  '--item-upright': `${(idx - i) * step}deg`,
                } as CSSProperties
              }
            >
              <span className="weather-wheel-icon">
                <WeatherIcon id={w.id} />
              </span>
            </span>
          ))}
        </div>
      </div>
      {/* 消息减负审计 D10：转盘下的结果文字行删除——落点天气由
          转盘高亮 + 随后的天气布景说清；读屏口径保留在根节点
          aria-label（上方 spunTo） */}
    </div>
  );
}
