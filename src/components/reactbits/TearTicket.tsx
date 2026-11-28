/**
 * TearTicket.tsx —— React Bits「Tear Ticket」自包含改写（MIT +
 * Commons Clause，署名见 THIRD_PARTY_NOTICES.md）。原版是按住票根
 * 往外撕（drag-to-tear）的车票；本游戏给 1–3 年级孩子用，精细拖拽
 * 不合适 → 改成「点一下就撕」（tap-to-tear），撕裂状态由外部受控：
 * BusPanel 的「选中车票」即撕，再点取消 = 票根贴回。
 *
 * 视觉：横版车票 = 票身（打孔撕缝线 + 上下检票口缺口）+ 票根。
 * RB2：票根撕离由 CSS transition 收编进 motion 弹簧（SPRING_SNAP
 * 快而稳档）：撕 = 向下向外飞旋渐隐，贴回 = 同弹簧归位；票身留一抖
 * （左移 2px）。reduced-motion 直落终态（duration 0），不播位移。
 * 纯展示组件：交互语义由外层元素（按钮/拖拽壳）承担。
 */
import { motion, useReducedMotion } from 'motion/react';
import type { ReactNode } from 'react';
import { SPRING_SNAP } from '../motion/springs';

export interface TearTicketProps {
  /** 票价主字（如 '2 coins'；免票时不给） */
  fare?: string;
  /** 票名（'Bus ticket'） */
  name: string;
  /** 副行小字（如 'Not enough coins' / 'I already have my ticket'） */
  sub?: ReactNode;
  /** 票根内容（默认 🚌） */
  stub?: ReactNode;
  /** true = 已撕（票根飞走），false = 整票 */
  torn: boolean;
  className?: string;
}

export function TearTicket({ fare, name, sub, stub, torn, className = '' }: TearTicketProps) {
  const reduce = useReducedMotion();
  const instant = { duration: 0 } as const;
  return (
    <span className={`rb-tt${torn ? ' rb-tt--torn' : ''}${className ? ` ${className}` : ''}`}>
      <span className="rb-tt-notch rb-tt-notch--top" aria-hidden="true" />
      <span className="rb-tt-notch rb-tt-notch--bottom" aria-hidden="true" />
      <motion.span
        className="rb-tt-body"
        initial={false}
        animate={{ x: torn ? -2 : 0 }}
        transition={reduce ? instant : SPRING_SNAP}
      >
        <span className="rb-tt-ico" aria-hidden="true">
          🚌
        </span>
        {fare && <span className="rb-tt-fare">{fare}</span>}
        <span className="rb-tt-name">{name}</span>
        {sub && <span className="rb-tt-sub">{sub}</span>}
      </motion.span>
      <motion.span
        className="rb-tt-stub"
        aria-hidden="true"
        initial={false}
        animate={
          torn ? { x: 34, y: 46, rotate: 16, opacity: 0 } : { x: 0, y: 0, rotate: 0, opacity: 1 }
        }
        transition={reduce ? instant : SPRING_SNAP}
      >
        {stub ?? '🚌'}
      </motion.span>
    </span>
  );
}
