/** @jsxRuntime automatic */
/** The kopitiam behind the icon, in flat layers that fade as they go back. `flying.tsx` draws the rest. */
// From far to near
const HAZE = '#a9d8c0', FAR = '#84c2a9', MID = '#4f9d86', NEAR = '#267060', DARK = '#124b41', INK = '#0a2c28';
const WHITE = '#eef6f1', RED = '#d6321f', DEEP = '#8f1a14';
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

const Lamp = ({ x, y, size, fill, light }: { x: number; y: number; size: number; fill: string; light: string }) => (
  <g transform={`translate(${x} ${y}) scale(${size})`}><path d="M-3 -900h6v862h-6z" fill={fill} /><circle cy="6" r="25" fill={light} /><path d="M-14 -44h28l8 20q52 10 62 34h-168q10 -24 62 -34z" fill={fill} /></g>
);
const Fan = ({ x, y, size, fill }: { x: number; y: number; size: number; fill: string }) => (
  <g transform={`translate(${x} ${y}) scale(${size})`} fill={fill}><path d="M-5 -600h10v600h-10zM-30 -20h60l-8 34h-44zM-20 -10L-210 -26q-22 8 -16 24L-20 8zM20 -10L190 -38q24 4 20 22L20 8zM-12 6L36 46q26 8 34 -8L18 0z" /></g>
);
const Chair = ({ x, y, size, fill, shade }: { x: number; y: number; size: number; fill: string; shade: string }) => (
  <g transform={`translate(${x} ${y}) scale(${size})`}><path d="M-52 60L-66 200h16L-34 60zM52 60L66 200h-16L34 60z" fill={shade} /><path d="M-56 -90q56 -26 112 0l6 130q-62 18 -124 0z" fill={fill} /><path d="M-34 -70h12v84h-12zM-6 -74h12v88h-12zM22 -70h12v84h-12z" fill={shade} /><path d="M-66 40q66 -16 132 0l4 26q-70 16 -140 0z" fill={fill} /></g>
);

/**
 * 1920 x 1080. The lamps hang to the right of the title. `blur` softens the room but not the table, and `shade` darkens
 * the room's edges, from 0 to 1.
 */
export function Kopitiam({ blur = 0, shade = 0 }: { blur?: number; shade?: number }) {
  return (
    <>
      <defs>
        <filter id="soft" filterUnits="userSpaceOnUse" x="-60" y="-60" width="2040" height="1200"><feGaussianBlur stdDeviation={blur} /></filter>
        <radialGradient id="shade" cx=".5" cy=".5" r=".62"><stop offset=".45" stopColor={INK} stopOpacity="0" /><stop offset="1" stopColor={INK} stopOpacity={shade} /></radialGradient>
      </defs>
      {/* A little larger than the picture, so that the blur's pale edge falls outside it */}
      <g filter={blur ? 'url(#soft)' : undefined} transform={blur ? 'translate(960 540) scale(1.03) translate(-960 -540)' : undefined}>
      <rect width="1920" height="1080" fill={HAZE} />
      {/* Across the street: shophouses */}
      <g fill="#97cdb4">{range(7).map((i) => <path key={i} d={`M${330 + i * 180} 760V${300 - (i % 3) * 26}h172V760z`} />)}</g>
      <g fill={HAZE}>{range(7).flatMap((i) => range(3).map((j) => <path key={`${i}${j}`} d={`M${352 + i * 180 + j * 46} 470v-84q17 -26 34 0v84z`} />))}</g>
      {/* The front of the shop, open to the street */}
      <path fillRule="evenodd" fill={FAR} d="M0 0H1920V800H0zM300 800V330Q300 190 440 190H560Q700 190 700 330V800zM745 800V310Q745 160 895 160H1025Q1175 160 1175 310V800zM1220 800V330Q1220 190 1360 190H1480Q1620 190 1620 330V800z" />
      <path d="M0 120H1920V136H0z" fill="#72b49b" />
      {[430, 960, 1490].map((x) => <Fan key={x} x={x} y={118} size={0.62} fill="#5fa68e" />)}
      {/* Stalls down each side */}
      {[1, -1].map((s) => (
        <g key={s} transform={s < 0 ? 'translate(1920 0) scale(-1 1)' : undefined}>
          <path d="M0 0H250L330 150V730L0 900z" fill={MID} />
          <path d="M0 150L310 236V330L0 270z" fill={WHITE} /><path d="M0 150L310 236V256L0 172zM0 250L310 312V330L0 270z" fill={RED} />
          <path d="M0 300L310 352V560L0 580z" fill="#c9e6d2" /><path d="M0 420L310 446V456L0 434z" fill={MID} />
          <g fill={NEAR}>{range(5).map((i) => <path key={i} d={`M${24 + i * 58} ${352 + i * 9}h30v${70 - i * 5}h-30z`} />)}{range(4).map((i) => <path key={i} d={`M${40 + i * 68} ${500 + i * 2}q16 -18 32 0v${72 - i * 8}h-32z`} />)}</g>
          <path d="M0 580L330 556V730L0 900z" fill={NEAR} />
        </g>
      ))}
      <path d="M0 800L330 700H1590L1920 800V1080H0z" fill="#68af97" />
      {[[420, 0.66], [650, 0.56], [1270, 0.56], [1500, 0.66]].map(([x, n]) => <Chair key={x} x={x} y={690} size={n} fill="#c96a55" shade="#a04c3e" />)}
      {/* Nearer: pillars, lamps and chairs */}
      {[[60, 1], [1700, -1]].map(([x, s]) => <g key={x}><path d={`M${x} 0h160v900h-160z`} fill={DARK} /><path d={`M${s > 0 ? x + 118 : x} 0h42v900h-42z`} fill={NEAR} /><path d={`M${x} 560h160v340h-160z`} fill={INK} /><path d={`M${s > 0 ? x + 118 : x} 560h42v340h-42z`} fill={DARK} /><path d={`M${x} 548h160v12h-160z`} fill={MID} /></g>)}
      <Lamp x={1130} y={92} size={0.8} fill={NEAR} light={WHITE} /><Lamp x={800} y={146} size={1.05} fill={DARK} light={WHITE} />
      <Chair x={300} y={690} size={1.25} fill={RED} shade={DEEP} /><Chair x={1620} y={690} size={1.25} fill={RED} shade={DEEP} />
      </g>
      {shade > 0 && <rect width="1920" height="1080" fill="url(#shade)" />}
      {/* The table */}
      <ellipse cx="960" cy="1210" rx="1190" ry="440" fill={INK} /><ellipse cx="960" cy="1196" rx="1180" ry="432" fill="#6e2f1d" /><ellipse cx="960" cy="1170" rx="1170" ry="420" fill="#e6eeea" />
      <path d="M960 750C1500 750 2000 900 2110 1080H-190C-80 900 420 750 960 750z" fill="#c6d5ce" opacity=".55" transform="translate(0 40)" />
      <g stroke="#97aca3" strokeWidth="5" fill="none" strokeLinecap="round"><path d="M70 1010q120 -60 250 -40t190 -60" /><path d="M1450 900q90 40 210 20t200 70" /><path d="M820 1040q120 -30 190 10" /></g>
    </>
  );
}
