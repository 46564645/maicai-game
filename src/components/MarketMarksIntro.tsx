import { firstMarketMarksStrings as ms } from '../data/strings';
import { Button } from './Button';
import { MetaIcon } from './cards/MetaIcon';
import { StationPopup } from './StationPopup';

export function MarketMarksIntro({ onClose }: { onClose: () => void }) {
  return (
    <StationPopup title={ms.title} onClose={onClose} testid="market-marks-intro">
      <div className="marks-intro">
        <p className="marks-intro-line">{ms.line}</p>
        <div className="marks-intro-list">
          <span className="marks-intro-item">
            <MetaIcon kind="list" />
            <span>{ms.list}</span>
          </span>
          <span className="marks-intro-item">
            <MetaIcon kind="food" />
            <span>{ms.food}</span>
          </span>
          <span className="marks-intro-item">
            <MetaIcon kind="fun" />
            <span>{ms.fun}</span>
          </span>
        </div>
        <Button
          variant="primary"
          data-testid="market-marks-ok"
          data-primary="true"
          data-key={1}
          onClick={onClose}
        >
          {ms.ok}
        </Button>
      </div>
    </StationPopup>
  );
}
