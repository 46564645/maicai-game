import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { initSplash } from './splash';
import { initInputMode } from './ui/inputMode';
import { initClickSpark } from './ui/clickSpark';
import '@fontsource-variable/plus-jakarta-sans';
import './theme/tokens.css';
import './theme/base.css';
import './components/bits/bits.css';
import './theme/layout.css';
import './board.css';
import './hud.css';
import './phone.css';
import './screens.css';
import './components/cards/cards.css';
import './components/reactbits/reactbits.css';
import './components/reactbits/GradientText.css';
import './demo/demo.css';
import './App.css';
// 12-12 线上版的 UI 溢出修复 + 决策去卡片化（最后引入，覆盖优先级同线上）
import './theme/ui-fixes.css';
import './theme/calm.css';

initSplash();
initInputMode();
initClickSpark();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
