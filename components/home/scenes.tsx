/**
 * Three night scenes behind the search ticket, drawn as flat SVG layers.
 * "Back" and "Front" are separate so they can move by different amounts.
 */
const VIEW = { viewBox: "0 0 1440 760", preserveAspectRatio: "xMidYMax slice", "aria-hidden": true, className: "absolute inset-0 h-full w-full" } as const;

const SKY = "#0b1f24";
const HILL_FAR = "#17404a";
const HILL_MID = "#12343d";
const GROUND = "#081619";
const LINE = "#2b4f57";
const PAPER = "#f4efe2";
const AMBER = "#ffb627";
const VERMILION = "#f2542d";

const STARS: readonly [number, number, number][] = [
  [90, 80, 1.6], [210, 150, 1.1], [330, 60, 1.3], [470, 120, 1], [560, 46, 1.7], [690, 96, 1.1], [760, 170, 1.2], [905, 58, 1.4],
  [1010, 130, 1], [1120, 72, 1.7], [1230, 150, 1.2], [1340, 90, 1.3], [1395, 200, 1], [60, 230, 1], [395, 210, 1.2], [640, 220, 1], [1180, 236, 1],
];

function Stars() {
  return <g fill={PAPER} opacity="0.75">{STARS.map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} />)}</g>;
}

/** A palmyra palm, the state tree of Tamil Nadu. */
function Palmyra({ x, base, height, fill }: { x: number; base: number; height: number; fill: string }) {
  const top = base - height;
  const r = height * 0.2;
  return (
    <g fill={fill}>
      <path d={`M${x - 3.5} ${base} L${x - 2.5} ${top} h5 L${x + 4.5} ${base}Z`} />
      {Array.from({ length: 13 }, (_, i) => {
        const angle = (i / 13) * Math.PI * 2;
        const tipX = x + Math.cos(angle) * r;
        const tipY = top + Math.sin(angle) * r * 0.9;
        const sideX = Math.cos(angle + 0.28) * r * 0.72;
        const sideY = Math.sin(angle + 0.28) * r * 0.65;
        return <path key={i} d={`M${x} ${top} L${tipX.toFixed(1)} ${tipY.toFixed(1)} L${(x + sideX).toFixed(1)} ${(top + sideY).toFixed(1)}Z`} />;
      })}
    </g>
  );
}

/** A temple tower, built from stepped tiers. */
function Gopuram({ x, base, scale, fill }: { x: number; base: number; scale: number; fill: string }) {
  return (
    <g transform={`translate(${x} ${base}) scale(${scale})`} fill={fill}>
      <rect x="-50" y="-34" width="100" height="34" />
      {Array.from({ length: 7 }, (_, i) => {
        const half = 44 - i * 4.6;
        return <path key={i} d={`M${-half} ${-34 - i * 17} h${half * 2} l-3 -13 h${-(half * 2 - 6)}Z`} />;
      })}
      <path d="M-15 -153 h30 q-2 -15 -15 -15 t-15 15Z" />
      {[-9, -3, 3, 9].map((dx) => <rect key={dx} x={dx - 0.9} y="-176" width="1.8" height="11" />)}
    </g>
  );
}

// ------------------------------------------------------------------ highway

export function HighwayBack() {
  return (
    <svg {...VIEW}>
      <rect width="1440" height="760" fill={SKY} />
      <Stars />
      <path d="M1215 92a34 34 0 1 0 32 46 27 27 0 1 1-32-46Z" fill={PAPER} opacity="0.9" />
      <path d="M0 372 120 318 205 340 330 268 430 322 560 286 690 352 820 318 905 356 1010 300 1120 342 1230 276 1340 330 1440 296V460H0Z" fill={HILL_FAR} />
      <path d="M0 410 150 372 300 398 470 350 640 402 800 378 960 404 1130 366 1290 398 1440 362V480H0Z" fill={HILL_MID} />
      <Gopuram x={655} base={412} scale={0.52} fill="#0d2930" />
      {[560, 585, 712, 735, 752].map((x, i) => <Palmyra key={x} x={x} base={414} height={38 + (i % 3) * 9} fill="#0d2930" />)}
    </svg>
  );
}

export function HighwayFront() {
  return (
    <svg {...VIEW}>
      <path d="M0 412H1440V760H0Z" fill={GROUND} />
      <path d="M972 412H988L1560 760H130Z" fill="#12272c" />
      <path d="M974 412 L170 760 M986 412 L1520 760" stroke={PAPER} strokeWidth="2.5" opacity="0.5" fill="none" />
      {[0.05, 0.11, 0.19, 0.3, 0.45, 0.66, 0.92].map((t) => {
        const y = 412 + 348 * t;
        const x = 980 - 135 * t;
        const h = 4 + 40 * t;
        const w = 1 + 11 * t;
        return <path key={t} d={`M${x - w / 2} ${y}h${w}l${-h * 0.34 + w * 0.2} ${h}h${-w * 1.4}Z`} fill={PAPER} opacity="0.75" />;
      })}
      {[0.08, 0.16, 0.28, 0.46, 0.72].map((t) => <circle key={t} cx={986 + 534 * t + 14 * t} cy={412 + 348 * t - 8 * t} r={1 + 4 * t} fill={AMBER} />)}
      {/* The oncoming bus whose headlights light up the page */}
      <defs>
        <linearGradient id="headlight" gradientUnits="userSpaceOnUse" x1="980" x2="2100" y1="404" y2="404">
          <stop offset="0" stopColor="#ffe2a0" stopOpacity="0.75" />
          <stop offset="0.45" stopColor={AMBER} stopOpacity="0.2" />
          <stop offset="1" stopColor={AMBER} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path className="beam" d="M980 401 2200 190V618L980 407Z" fill="url(#headlight)" />
      <g transform="translate(980 398)">
        <rect x="-15" y="-19" width="30" height="31" rx="4" fill="#26474f" />
        <rect x="-12" y="-14" width="24" height="12" rx="1.5" fill="#8fb0b0" />
        <rect x="-10" y="-18.4" width="20" height="3" fill={AMBER} />
        <circle cx="-9" cy="6" r="3.6" fill="#fff4d2" /><circle cx="9" cy="6" r="3.6" fill="#fff4d2" />
      </g>
      <Palmyra x={1270} base={520} height={210} fill="#061114" />
      <Palmyra x={1345} base={560} height={290} fill="#061114" />
      <Palmyra x={74} base={500} height={180} fill="#061114" />
      <Milestone x={1180} y={560} />
    </svg>
  );
}

function Milestone({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M-27 0V-46A27 27 0 0 1 27 -46V0Z" fill={PAPER} />
      <path d="M-27 -42V-46A27 27 0 0 1 27 -46V-42Z" fill={AMBER} />
      <text textAnchor="middle" y="-24" fontSize="13" fontWeight="700" fill={SKY}>மதுரை</text>
      <text textAnchor="middle" y="-7" fontSize="15" fontWeight="800" fill={SKY}>46</text>
    </g>
  );
}

// ------------------------------------------------------------------- cinema

export function CinemaBack() {
  return (
    <svg {...VIEW}>
      <rect width="1440" height="760" fill={SKY} />
      <Stars />
      <path d="M0 430V330h90v-46h70v60h110v-90h84v70h120v-36h96v72h150v-50h90v46h140v-82h72v60h140v-40h110v84h168V430Z" fill={HILL_MID} />
      {[116, 300, 322, 520, 690, 850, 1200, 1226].map((x, i) => <rect key={x} x={x} y={306 + (i % 3) * 26} width="8" height="11" fill={AMBER} opacity="0.55" />)}
    </svg>
  );
}

export function CinemaFront() {
  return (
    <svg {...VIEW}>
      <path d="M0 430H1440V760H0Z" fill={GROUND} />
      {/* A single-screen theatre with a vertical sign */}
      <path d="M770 470V210q0-40 40-40h420q40 0 40 40V470Z" fill="#1b4650" />
      <path d="M810 470V226q0-18 18-18h384q18 0 18 18V470Z" fill="#163a43" />
      {Array.from({ length: 9 }, (_, i) => <rect key={i} x={838 + i * 42} y="222" width="5" height="104" fill="#215560" />)}
      <rect x="976" y="86" width="88" height="250" rx="8" fill={VERMILION} />
      <rect x="983" y="93" width="74" height="236" rx="4" fill="none" stroke={PAPER} strokeWidth="2" />
      {["நி", "ல", "வு"].map((t, i) => <text key={t} x="1020" y={158 + i * 68} textAnchor="middle" fontSize="50" fontWeight="800" fill={PAPER}>{t}</text>)}
      <path d="M786 342h468l20 52H766Z" fill={PAPER} />
      <text x="1020" y="377" textAnchor="middle" fontSize="27" fontWeight="800" fill={SKY}>இன்று இரவு காட்சி 9.45</text>
      {Array.from({ length: 21 }, (_, i) => <circle key={i} cx={776 + i * 24.4} cy="400" r="4.2" fill={AMBER} />)}
      {[824, 900, 1092, 1168].map((x, i) => (
        <g key={x}>
          <rect x={x} y="412" width="52" height="58" fill={[AMBER, PAPER, VERMILION, AMBER][i]} opacity="0.92" />
          <path d={`M${x + 6} 464 l14-26 12 16 8-10 8 20Z`} fill={SKY} opacity="0.75" />
        </g>
      ))}
      <rect x="968" y="410" width="104" height="60" fill="#ffd98a" />
      <path d="M1020 410V470M994 410V470M1046 410V470" stroke={SKY} strokeWidth="2.5" />
      <path d="M968 470H1072L1300 760H640Z" fill={AMBER} opacity="0.13" />
      {/* People arriving */}
      {[[930, 1], [948, 0.92], [1094, 1.05], [1130, 0.96], [880, 0.98], [1196, 1]].map(([x = 0, s = 1]) => (
        <g key={x} transform={`translate(${x} 500) scale(${s})`} fill="#050e10"><circle cy="-44" r="6.5" /><path d="M-8 0 -9-32q9-8 18 0L8 0Z" /></g>
      ))}
      <path d="M0 506H1440" stroke={LINE} strokeWidth="2" />
    </svg>
  );
}

// --------------------------------------------------------------- city street

/** The left of the street stays open so the headline is easy to read. */
const SHOPS: readonly { x: number; w: number; h: number; sign: string; colour: string }[] = [
  { x: 690, w: 150, h: 150, sign: "பூக்கடை", colour: VERMILION },
  { x: 840, w: 120, h: 130, sign: "டீ கடை", colour: PAPER },
  { x: 960, w: 170, h: 250, sign: "ஜவுளி", colour: AMBER },
  { x: 1130, w: 130, h: 160, sign: "ஹோட்டல்", colour: VERMILION },
  { x: 1260, w: 180, h: 230, sign: "புத்தகம்", colour: PAPER },
];

export function StreetBack() {
  return (
    <svg {...VIEW}>
      <rect width="1440" height="760" fill={SKY} />
      <Stars />
      <path d="M0 400V250h60v-40h90v70h100v-110h74v90h130v-60h60v80h120v-130h92v110h110v-50h120v70h90v-120h86v100h110v-60h100v90h198V400Z" fill={HILL_MID} />
      {/* Metro viaduct */}
      <path d="M0 262H1440V284H0Z" fill={HILL_FAR} />
      {[80, 320, 560, 800, 1040, 1280].map((x) => <rect key={x} x={x} y="284" width="26" height="160" fill={HILL_FAR} />)}
      <rect x="860" y="232" width="330" height="30" rx="8" fill={PAPER} opacity="0.85" />
      {Array.from({ length: 11 }, (_, i) => <rect key={i} x={876 + i * 28} y="239" width="18" height="11" fill={AMBER} />)}
    </svg>
  );
}

export function StreetFront() {
  return (
    <svg {...VIEW}>
      {SHOPS.map((s) => (
        <g key={s.x}>
          <rect x={s.x} y={478 - s.h} width={s.w} height={s.h} fill={s.h > 200 ? "#1b4650" : "#163a43"} />
          {Array.from({ length: Math.floor((s.h - 110) / 44) }, (_, r) => Array.from({ length: Math.floor(s.w / 44) }, (_, c) => (
            <rect key={`${r}-${c}`} x={s.x + 16 + c * 42} y={492 - s.h + r * 44} width="20" height="24" fill={(r + c + s.x) % 3 === 0 ? AMBER : SKY} opacity="0.7" />
          )))}
          <rect x={s.x + 8} y="398" width={s.w - 16} height="28" rx="3" fill={s.colour} />
          <text x={s.x + s.w / 2} y="418" textAnchor="middle" fontSize="18" fontWeight="800" fill={SKY}>{s.sign}</text>
          <rect x={s.x + 14} y="430" width={s.w - 28} height="48" fill="#ffd98a" opacity="0.8" />
          <path d={`M${s.x + s.w / 2} 430V478`} stroke={SKY} strokeWidth="2" />
        </g>
      ))}
      {/* Compound wall */}
      <path d="M0 452H690V478H0Z" fill="#163a43" /><path d="M0 447H690V453H0Z" fill="#1b4650" />
      <path d="M0 478H1440V760H0Z" fill={GROUND} />
      <path d="M0 496H1440" stroke={LINE} strokeWidth="5" />
      {Array.from({ length: 12 }, (_, i) => <rect key={i} x={20 + i * 125} y="560" width="60" height="6" fill={PAPER} opacity="0.55" />)}
      {[1100, 1330].map((x) => (
        <g key={x}>
          <path d={`M${x} 496V300q0-18 18-18h34`} stroke="#050e10" strokeWidth="6" fill="none" />
          <path d={`M${x + 42} 286h28l46 210h-120Z`} fill={AMBER} opacity="0.14" /><rect x={x + 42} y="280" width="28" height="7" rx="3" fill="#ffe3a3" />
        </g>
      ))}
      {/* A rider on a bike */}
      <g transform="translate(880 470) scale(1.3)">
        <circle cx="-26" cy="26" r="13" fill="none" stroke={PAPER} strokeWidth="4" /><circle cx="32" cy="26" r="13" fill="none" stroke={PAPER} strokeWidth="4" />
        <path d="M-26 26-12 8H16L32 26M16 8 12-6H21" stroke={VERMILION} strokeWidth="6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M-10 6-8-18q3-9 11-7l11 20-4 4-10-9v12l6 16h-7Z" fill={PAPER} /><circle cx="5" cy="-34" r="9" fill={AMBER} />
        <path d="M42 6 190-8V58L42 16Z" fill={AMBER} opacity="0.25" />
      </g>
    </svg>
  );
}
