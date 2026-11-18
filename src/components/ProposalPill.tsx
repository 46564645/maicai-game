/**
 * ProposalPill.tsx —— 等真人回应提议时的浮签卡（团队第 2 轮 ww 定稿，
 * 覆盖 R1 的「状态行 + 笼统短指令」方案）。
 *
 * bot 在伙伴站向真人发提议（换菜 swap / 一起买 invite）后，引擎停等
 * 真人回应。这张卡把提议写清：谁想用哪件换你的哪件（或想一起买哪件），
 * 配上两件菜的图，下面直接是 Yes（橙）/ No（藏青）两个 ≥48px 药丸
 * 按钮——孩子不用去角落找小气泡。角落气泡（SpeechBubble）保留，但
 * 不是唯一入口；两边走同一条 RESPOND_SWAP / RESPOND_INVITE 命令。
 * 不设任何计时、不自动回应，等孩子自己点（团队第 2 轮更正）。
 *
 * 按钮不挂 data-key：数字键 1/2 已由气泡按钮占位（useHotkeys 取首个
 * 命中），这里再挂会双绑定；键盘用户走气泡，触屏/鼠标用户走本卡。
 */
import { cards, getIngredient } from '../data/cards';
import { strings } from '../data/strings';
import { fmt } from '../game/stations/shared';
import { cardName, playerDisplayName } from '../i18n/cardText';
import type { CardId, Player, Proposal } from '../game/types';
import { Button } from './Button';
import { CardIcon } from './CardIcon';
import { cardArtFor } from './cards/cardArt';

function ItemThumb({ id }: { id: CardId }) {
  const art = cardArtFor(id);
  const icon =
    getIngredient(id)?.icon ??
    cards.temptations.find((t) => t.id === id)?.icon ??
    cards.invites.find((t) => t.id === id)?.icon ??
    '❔';
  return (
    <span className="board-await-thumb" data-thumb={id} aria-hidden="true">
      {art ? <img src={art} alt="" draggable={false} /> : <CardIcon icon={icon} />}
    </span>
  );
}

export function ProposalPill({
  from,
  proposal,
  onRespond,
}: {
  from: Player;
  proposal: Proposal;
  onRespond: (accept: boolean) => void;
}) {
  const invite = proposal.inviteCardId
    ? cards.invites.find((i) => i.id === proposal.inviteCardId)
    : null;
  const text = invite
    ? fmt(strings.bubble.proposalInvite, {
        name: playerDisplayName(from),
        item: cardName(invite.id),
      })
    : fmt(strings.bubble.proposalSwap, {
        name: playerDisplayName(from),
        want: cardName(proposal.wantCardId ?? ''),
        give: cardName(proposal.giveCardId ?? ''),
      });
  return (
    <div className="board-await" data-testid="await-proposal" aria-live="polite">
      <p className="board-await-text">{text}</p>
      <div className="board-await-thumbs" aria-hidden="true">
        {invite ? (
          <ItemThumb id={invite.id} />
        ) : (
          <>
            {/* 你的这件 ⇄ 对方的那件，与文案「your {want} for its {give}」同序 */}
            {proposal.wantCardId && <ItemThumb id={proposal.wantCardId} />}
            <span className="board-await-swap">⇄</span>
            {proposal.giveCardId && <ItemThumb id={proposal.giveCardId} />}
          </>
        )}
      </div>
      <div className="board-await-actions">
        <Button
          variant="primary"
          data-testid="proposal-yes"
          onClick={() => onRespond(true)}
        >
          {strings.bubble.proposalYes}
        </Button>
        <Button
          variant="secondary"
          className="board-await-no"
          data-testid="proposal-no"
          onClick={() => onRespond(false)}
        >
          {strings.bubble.proposalNo}
        </Button>
      </div>
    </div>
  );
}
