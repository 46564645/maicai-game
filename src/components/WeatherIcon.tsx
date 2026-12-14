/**
 * WeatherIcon.tsx —— R13.4：天气转盘的三个图标（晴 / 雨 / 风）。
 * 不用系统 emoji；与 3D 棋盘中央转盘（WeatherSpinner3D 的 iconTexture）
 * 同一套造型、同一组品牌色，2D 弹窗和 3D 盘面看起来是同一只转盘。
 */
const INK = '#262B5E';
const YELLOW = '#FABF48';
const ORANGE = '#FF6D3B';
const BLUE = '#575FCC';
const MINT = '#3FB58A';

function Sun() {
  return (
    <>
      {Array.from({ length: 8 }, (_, i) => {
        const a = (i * Math.PI) / 4;
        return (
          <line
            key={i}
            x1={32 + Math.cos(a) * 20}
            y1={32 + Math.sin(a) * 20}
            x2={32 + Math.cos(a) * 27}
            y2={32 + Math.sin(a) * 27}
            stroke={ORANGE}
            strokeWidth={4}
            strokeLinecap="round"
          />
        );
      })}
      <circle cx={32} cy={32} r={14} fill={YELLOW} stroke={ORANGE} strokeWidth={2.5} />
      {/* 小笑脸：给孩子看的太阳 */}
      <circle cx={27.5} cy={30} r={1.6} fill={INK} />
      <circle cx={36.5} cy={30} r={1.6} fill={INK} />
      <path d="M27.5 35 q4.5 3.6 9 0" fill="none" stroke={INK} strokeWidth={1.8} strokeLinecap="round" />
    </>
  );
}

function Rain() {
  return (
    <>
      <path
        d="M17 37 a9 9 0 0 1 3 -17.4 a12 12 0 0 1 22.6 -2 a9 9 0 0 1 5.4 17.4 a6 6 0 0 1 -2 2z"
        fill="#EFF4FF"
        stroke={BLUE}
        strokeWidth={2.6}
        strokeLinejoin="round"
      />
      {[22, 32, 42].map((x) => (
        <line key={x} x1={x} y1={44} x2={x - 3} y2={53} stroke={BLUE} strokeWidth={3.6} strokeLinecap="round" />
      ))}
    </>
  );
}

function Wind() {
  return (
    <g fill="none" stroke={MINT} strokeLinecap="round" strokeWidth={4.2}>
      <path d="M10 26 H40 a7 7 0 1 0 -7 -7" />
      <path d="M14 36 H48 a7 7 0 1 1 -7 7" />
      <path d="M10 46 H26" strokeWidth={3.6} />
    </g>
  );
}

export function WeatherIcon({ id, className }: { id: string; className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 64 64"
      width="1em"
      height="1em"
      aria-hidden="true"
      focusable="false"
    >
      {id === 'wth-sunny' ? <Sun /> : id === 'wth-rainy' ? <Rain /> : <Wind />}
    </svg>
  );
}
