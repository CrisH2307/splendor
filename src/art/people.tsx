import type { JSX } from 'preact';
import { useId } from 'preact/compat';

const INK = '#14323b';
const LINE = { stroke: INK, 'stroke-width': 2.4, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' } as const;
const THIN = { stroke: INK, 'stroke-width': 1.6, 'stroke-linecap': 'round', fill: 'none' } as const;
/** The right side of a form, where the shade falls. */
const SHADE = 'M54 0Q66 48 54 100H100V0Z';
const ell = (x: number, y: number, rx: number, ry = rx) =>
  `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z`;

const C = {
  cream: '#f7fbfc', navy: '#2b3d6b', pine: '#17463c', blue: '#2f60b4', sky: '#8fc3e8', slate: '#5b5c8c',
  violet: '#6e56c4', rose: '#d1497b', meadow: '#7daa4b', fern: '#3e7b47', teal: '#0f8f9c', red: '#b8323f',
  bronze: '#5f9c86', silver: '#c9d3d6', brown: '#5a4334', wood: '#a2794e', straw: '#d8d3bd', black: '#1c1410',
  hair: '#4a2c1c', auburn: '#6b3a2a', grey: '#cfd6d8', glass: '#d6e5fb', burnt: '#d9735b', blush: '#e0837a',
};
const S = { pale: '#f3d1b0', light: '#e9b98c', mid: '#c58b5e', warm: '#d9a074', tan: '#a86a44', umber: '#9a6440', brown: '#8a5a3a', deep: '#7a4a2e', dark: '#5e3a24' };

/** A flat shape with its right side in shade and the outline on top. */
function Shape({ d, fill, hi }: { d: string; fill: string; hi?: string }) {
  const id = `c${useId().replace(/\W/g, '')}`;
  return (
    <>
      <clipPath id={id}><path d={d} /></clipPath>
      <path d={d} fill={fill} />
      <path d={SHADE} fill={INK} opacity=".2" clip-path={`url(#${id})`} />
      {hi && <path d={hi} fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" opacity=".5" />}
      <path d={d} fill="none" {...LINE} />
    </>
  );
}

const TORSO = { broad: 'M8 100V84Q8 62 32 58H64Q88 62 88 84V100Z', slim: 'M22 100V82Q22 62 38 58H58Q74 62 74 82V100Z' };

function Body({ cloth, skin, collar = C.cream, broad = false }: { cloth: string; skin: string; collar?: string; broad?: boolean }) {
  return (
    <>
      <rect x="42" y="46" width="12" height="16" fill={skin} {...LINE} stroke-width="1.8" />
      <Shape d={broad ? TORSO.broad : TORSO.slim} fill={cloth} hi="M26 84Q26 70 36 64" />
      <path d="M38 58L48 70L58 58Z" fill={collar} {...LINE} stroke-width="1.8" />
    </>
  );
}

const HEADS = {
  round: ell(48, 38, 12.5),
  long: ell(48, 37, 10.5, 14.5),
  square: 'M37 26H59Q61 26 61 28V42Q61 52 50 53H46Q35 52 35 42V28Q35 26 37 26Z',
  pear: 'M36 30Q36 24 48 24Q60 24 60 30Q60 40 51 51Q48 54 45 51Q36 40 36 30Z',
};

function Head({ kind, skin, tilt = 0, children }: { kind: keyof typeof HEADS; skin: string; tilt?: number; children: JSX.Element | JSX.Element[] }) {
  return (
    <g transform={`translate(48 54) rotate(${tilt}) scale(1.18) translate(-48 -54)`}>
      <Shape d={HEADS[kind]} fill={skin} hi="M39 32Q38 38 39.5 43" />
      {children}
    </g>
  );
}

const HAIRS = {
  crop: 'M35 38Q33 25 48 23.5Q62 25 61 38Q58 31 48 30.5Q38 31 35 38Z',
  bob: 'M34 44V30Q34 21 48 21Q62 21 62 30V44Q61 36 58 33Q48 30 38 33Q35 36 34 44Z',
};
const DOTS: Record<'curl' | 'wild', [number, number, number][]> = {
  curl: [[36, 33, 4.4], [39, 26, 4.6], [46, 22, 4.8], [53, 22, 4.8], [60, 26, 4.6], [62, 33, 4.4], [48, 27, 5]],
  wild: [[31, 30, 5], [34, 21, 5.2], [42, 16, 5.4], [51, 15, 5.4], [60, 17, 5.2], [66, 23, 5], [67, 32, 4.6], [48, 24, 6]],
};

function Hair({ kind, color }: { kind: 'crop' | 'bob' | 'curl' | 'wild'; color: string }) {
  if (kind === 'curl' || kind === 'wild') {
    return <g fill={color} {...LINE} stroke-width="1.8">{DOTS[kind].map(([x, y, r]) => <circle cx={x} cy={y} r={r} />)}</g>;
  }
  return <Shape d={HAIRS[kind]} fill={color} />;
}

const BROWS = {
  up: 'M40.5 34.4Q43.5 32.6 46.5 34.2M49.5 34.2Q52.5 32.6 55.5 34.4',
  stern: 'M40.5 34H46.5M49.5 34H55.5',
  worry: 'M40.5 35.4L46.5 33.6M49.5 33.6L55.5 35.4',
};
const MOUTHS = {
  smile: 'M44.5 46Q48 49.6 51.5 46',
  flat: 'M44.5 47.4H51.5',
  frown: 'M44.5 49.6Q48 46 51.5 49.6',
  grin: 'M43.6 45.6H52.4Q52 50 48 50Q44 50 43.6 45.6Z',
};

function Face({ mouth = 'smile', shut = false, look = 0, brow, cheek, burnt = false }: {
  mouth?: keyof typeof MOUTHS | 'none'; shut?: boolean; look?: number; brow?: keyof typeof BROWS; cheek?: string; burnt?: boolean;
}) {
  return (
    <>
      {cheek && <path d={ell(39.5, 44, 2.6, 1.9) + ell(56.5, 44, 2.6, 1.9)} fill={cheek} opacity=".7" />}
      {burnt
        ? <path d={ell(48, 42.4, 3.4, 2.6)} {...THIN} fill={C.burnt} stroke-width="1.2" />
        : <path d="M48 39.5L46.9 43.2H48.9" {...THIN} stroke-width="1.5" />}
      {[43.5, 52.5].map((x) => (shut
        ? <path d={`M${x - 2} 38.4Q${x} 40.6 ${x + 2} 38.4`} {...THIN} />
        : <circle cx={x + look} cy="38" r="1.7" fill={INK} />))}
      {brow && <path d={BROWS[brow]} {...THIN} stroke-width="1.8" />}
      {mouth !== 'none' && <path d={MOUTHS[mouth]} fill={mouth === 'grin' ? INK : 'none'} stroke={INK} stroke-width="1.8" stroke-linecap="round" />}
    </>
  );
}

const BEARD = 'M37 41Q38 56 48 57Q58 56 59 41Q56 48 48 48.5Q40 48 37 41Z';
const MOUST = 'M41 45Q45 41.5 48 44.5Q51 41.5 55 45Q52 48.5 48 47Q44 48.5 41 45Z';
const HUGE = 'M33 46Q38 39 48 44Q58 39 63 46Q57 52 48 49Q39 52 33 46Z';
const ROUND_GLASSES = `${ell(43.5, 38, 4)}${ell(52.5, 38, 4)}M47.5 37.5Q48 36.8 48.5 37.5`;
const SAILOR = 'M34 30Q34 19 48 19Q62 19 62 30Z M29 30Q48 25 67 30Q66 34 48 35Q30 34 29 30Z';
const TOQUE = 'M37 26Q31 22 33 16Q34 10 42 10Q48 6 54 10Q62 10 63 16Q65 22 59 26Z';
const HEADSCARF = 'M34 40Q31 22 48 20Q65 22 62 40L60 33Q48 26 36 33Z M60 33Q67 29 66 40Q63 38 60 33Z';
const PILLBOX = 'M36 29Q36 19 48 19Q60 19 60 29Z M29 29Q48 25 67 29Q48 33 29 29Z';
const FEDORA = 'M37 29Q37 20 48 20Q59 20 59 29Z M30 29Q48 25 66 29Q63 33 48 33Q33 33 30 29Z';
const STRAW_HAT = 'M38 27Q38 19 48 19Q58 19 58 27Z M22 28Q48 22 74 28Q72 34 48 34Q24 34 22 28Z';
const TOY_CAP = 'M35 30Q34 19 48 19Q62 19 61 30Z M33 30Q48 25 63 30Q66 31 69 34Q50 38 33 31Z';

function Ferry() {
  return (
    <>
      <Body cloth={C.pine} skin={S.tan} broad />
      <path d="M12 100L76 58" stroke="#6b4a33" stroke-width="4.4" stroke-linecap="round" />
      <path d={ell(79, 54, 4.2, 6)} fill={C.brown} {...LINE} stroke-width="1.8" />
      <path d={ell(24, 82, 8, 5)} fill="#b9a48a" {...LINE} stroke-width="1.8" />
      <path d={ell(24, 82, 4.2, 2.6)} {...THIN} />
      <Head kind="long" skin={S.tan}>
        <path d={BEARD} fill={C.grey} {...LINE} />
        <path d="M40 31.5L46 31M50 31L56 31.5" {...THIN} stroke-width="1.2" />
        <Face mouth="flat" brow="stern" />
        <path d={SAILOR} fill={C.navy} {...LINE} />
      </Head>
    </>
  );
}

function Baker() {
  return (
    <>
      <Body cloth="#dde8ea" skin={S.pale} />
      <path d={ell(48, 76, 13, 8)} fill="#a06c3e" {...LINE} />
      <path d="M40 72Q48 68 56 72M42 80.5Q48 77.5 54 80.5" {...THIN} stroke="#e9c9a0" stroke-width="2" />
      <path d="M26 66A4.5 4.5 0 1 0 31 73A3.6 3.6 0 1 1 26 66Z" fill={C.glass} {...LINE} stroke-width="1.4" />
      <Head kind="round" skin={S.pale} tilt={-4}>
        <path d={ell(40.5, 43.5, 2.2, 1.5) + ell(56, 44.5, 1.5, 1.2)} fill={C.cream} stroke={INK} stroke-width="0.9" />
        <Face shut mouth="smile" />
        <path d={TOQUE} fill={C.cream} {...LINE} />
        <path d="M37 25.5H59" {...THIN} stroke-width="2" />
      </Head>
    </>
  );
}

function Bell() {
  return (
    <>
      <Body cloth={C.slate} skin={S.light} />
      <path d="M26 76L38 66" stroke={C.brown} stroke-width="3" stroke-linecap="round" />
      <rect x="35" y="60" width="9" height="6" fill={C.silver} {...LINE} stroke-width="1.6" transform="rotate(-38 39.5 63)" />
      <path d={ell(27, 77, 3.6)} fill={S.light} {...LINE} stroke-width="1.6" />
      <Shape d="M58 84Q58 66 70 64Q82 66 82 84Z" fill={C.bronze} hi="M62 79Q62 71 66 69" />
      <path d="M56 84H84" {...LINE} stroke-width="3" />
      <circle cx="70" cy="88" r="2" fill={INK} />
      <Head kind="long" skin={S.light} tilt={12}>
        <path d={ell(60.5, 40, 2.6, 3.8)} fill={S.light} {...LINE} stroke-width="1.8" />
        <Hair kind="crop" color={C.black} />
        <Face look={1} brow="up" />
      </Head>
    </>
  );
}

function Widow() {
  return (
    <>
      <Body cloth="#2d3340" skin={S.mid} collar={C.cream} />
      <path d="M28 74H68L64 98H32Z" fill={C.wood} {...LINE} />
      <path d={ell(38, 71, 5.4) + ell(48, 68, 5.8) + ell(58, 71, 5.4)} fill={C.red} {...LINE} stroke-width="1.8" />
      <path d="M48 62Q50 58 53 60" {...THIN} stroke-width="1.6" />
      <path d="M26 74H70" {...LINE} stroke-width="3" />
      <Head kind="pear" skin={S.mid}>
        <Hair kind="crop" color={C.grey} />
        <Face shut mouth="flat" />
        <path d="M36 29L31 46Q48 41 65 46L60 29Z" fill={INK} opacity=".25" />
        <path d="M31 46Q48 41 65 46" {...THIN} stroke-width="1" />
        <path d={PILLBOX} fill={C.black} {...LINE} />
      </Head>
    </>
  );
}

function Salt() {
  return (
    <>
      <Body cloth={C.cream} skin={S.warm} collar={C.sky} />
      <path d="M46 60C40 68 46 78 56 76" {...THIN} stroke-width="1.8" />
      <path d={ell(56, 76, 3)} fill={C.silver} {...LINE} stroke-width="1.6" />
      <path d="M20 74H40V94Q40 98 36 98H24Q20 98 20 94Z" fill={C.glass} {...LINE} />
      <path d="M21 70H39V74H21Z" fill={INK} />
      <path d="M26 80l3-3 3 3-3 3zM32 86l3-3 3 3-3 3zM25 90l3-3 3 3-3 3z" fill={C.cream} stroke={INK} stroke-width="1" />
      <Head kind="square" skin={S.warm}>
        <Hair kind="crop" color={C.grey} />
        <path d={ROUND_GLASSES} {...THIN} />
        <Face mouth="none" />
        <path d={MOUST} fill={C.cream} {...LINE} stroke-width="1.8" />
      </Head>
    </>
  );
}

function Soup() {
  return (
    <>
      <Body cloth={C.rose} skin={S.deep} />
      <path d="M90 98L76 70" stroke={C.brown} stroke-width="3.4" stroke-linecap="round" />
      <path d={ell(72, 66, 6.5, 4)} fill={C.silver} {...LINE} stroke-width="1.8" />
      <path d={ell(72, 66, 4.5, 2.4)} fill={C.red} />
      <path d="M70 58Q67 53 70 48T70 38" {...THIN} stroke="#466069" stroke-width="2" />
      <Head kind="round" skin={S.deep}>
        <Face mouth="grin" cheek={C.blush} />
        <path d={HEADSCARF} fill={C.red} {...LINE} />
      </Head>
    </>
  );
}

function Florist() {
  return (
    <>
      <Body cloth={C.meadow} skin={S.pale} />
      <path d="M48 96L44 74M48 96L56 74" stroke={C.fern} stroke-width="2.6" stroke-linecap="round" />
      <circle cx="40" cy="72" r="5" fill={C.violet} {...LINE} stroke-width="1.6" />
      <circle cx="50" cy="67" r="4.6" fill={C.violet} {...LINE} stroke-width="1.6" />
      <circle cx="58" cy="74" r="4.8" fill={C.cream} {...LINE} stroke-width="1.6" />
      <circle cx="46" cy="80" r="4.4" fill={C.cream} {...LINE} stroke-width="1.6" />
      <Head kind="round" skin={S.pale}>
        <Hair kind="curl" color={C.auburn} />
        <circle cx="41" cy="26" r="3.4" fill={C.cream} {...LINE} stroke-width="1.4" />
        <circle cx="41" cy="26" r="1" fill={INK} />
        <circle cx="56" cy="20" r="3" fill={C.violet} {...LINE} stroke-width="1.4" />
        <circle cx="62" cy="31" r="3" fill={C.violet} {...LINE} stroke-width="1.4" />
        <Face mouth="smile" cheek={C.blush} />
      </Head>
    </>
  );
}

function Pickle() {
  return (
    <>
      <Body cloth={C.fern} skin={S.brown} collar={C.cream} />
      <path d="M30 100V78H66V100Z" fill={C.cream} {...LINE} stroke-width="1.8" />
      <path d="M38 78V100M46 78V100M54 78V100M62 78V100" stroke={C.rose} stroke-width="3" opacity=".8" />
      <path d="M64 70H84V98Q84 100 82 100H66Q64 100 64 98Z" fill={C.glass} {...LINE} />
      <path d={ell(70, 82, 4, 2.6) + ell(78, 92, 4, 2.6)} fill={C.fern} stroke={INK} stroke-width="1.2" />
      <rect x="62" y="66" width="24" height="5" rx="1" fill={INK} />
      <Head kind="round" skin={S.brown}>
        <Hair kind="crop" color={C.grey} />
        <Face mouth="none" brow="up" />
        <path d={HUGE} fill={C.black} {...LINE} stroke-width="1.8" />
      </Head>
    </>
  );
}

function Tea() {
  return (
    <>
      <Body cloth={C.teal} skin={S.dark} collar={C.teal} />
      <path d="M58 78H76V86Q76 93 69 93H65Q58 93 58 86Z" fill={C.cream} {...LINE} />
      <path d="M76 81Q82 81 81 86Q80 89 76 88" {...THIN} stroke-width="2" />
      <path d="M63 74Q60 70 63 66M69 74Q66 70 69 66" {...THIN} stroke="#466069" stroke-width="1.6" />
      <Head kind="pear" skin={S.dark}>
        <Hair kind="crop" color={C.black} />
        <circle cx="48" cy="19" r="5.8" fill={C.black} {...LINE} stroke-width="1.8" />
        <Face mouth="smile" brow="up" />
        <path d="M41 22L55 16" stroke={C.brown} stroke-width="2.6" stroke-linecap="round" />
      </Head>
    </>
  );
}

function Inn() {
  return (
    <>
      <Body cloth={C.blue} skin={S.umber} broad />
      <path d="M14 100L34 78" stroke={INK} stroke-width="11" stroke-linecap="round" />
      <path d="M14 100L34 78" stroke={S.umber} stroke-width="7" stroke-linecap="round" />
      <path d="M84 100L70 80" stroke={INK} stroke-width="11" stroke-linecap="round" />
      <path d="M84 100L70 80" stroke={S.umber} stroke-width="7" stroke-linecap="round" />
      <path d="M66 46H72V76H66Z" fill={C.cream} {...LINE} stroke-width="1.8" />
      <path d="M69 36Q65 42 69 46Q73 42 69 36Z" fill={C.glass} {...LINE} stroke-width="1.4" />
      <path d={ell(24, 84, 7)} fill="none" stroke={C.slate} stroke-width="2.6" />
      <path d="M21 90V98M25 90V97M29 90V98" stroke={C.slate} stroke-width="2.2" stroke-linecap="round" />
      <Head kind="square" skin={S.umber}>
        <Hair kind="crop" color={C.black} />
        <Face mouth="smile" />
      </Head>
    </>
  );
}

function Wedding() {
  return (
    <>
      <Body cloth={C.sky} skin={S.pale} collar={C.cream} />
      <path d="M28 58L70 100" stroke={INK} stroke-width="8.4" stroke-linecap="round" />
      <path d="M28 58L70 100" stroke={C.rose} stroke-width="4.8" />
      <path d="M48 78L42 90M48 78L54 90" stroke={C.rose} stroke-width="1.8" />
      <path d={ell(42, 92, 3.4, 3.8) + ell(54, 92, 3.4, 3.8)} fill={C.silver} {...LINE} stroke-width="1.6" />
      <Head kind="round" skin={S.pale}>
        <Hair kind="bob" color={C.hair} />
        <Face mouth="smile" cheek={C.blush} />
        <path d={FEDORA} fill={C.violet} {...LINE} />
        <path d="M55 23Q67 15 69 6Q62 11 54 22Z" fill={C.sky} {...LINE} stroke-width="1.6" />
      </Head>
    </>
  );
}

function Clock() {
  return (
    <>
      <Body cloth="#466069" skin={S.warm} collar={C.cream} />
      <path d="M30 66Q34 72 38 72" {...THIN} stroke-width="1.2" />
      <path d={ell(38, 80, 7.5)} fill={C.silver} {...LINE} stroke-width="1.8" />
      <path d={ell(38, 80, 5)} {...THIN} fill={C.cream} stroke-width="1" />
      <path d="M38 80V76.5M38 80H41" {...THIN} stroke-width="1.2" />
      <Head kind="long" skin={S.warm}>
        <Hair kind="wild" color={C.cream} />
        <circle cx="53" cy="38" r="6" fill={C.glass} fill-opacity=".5" stroke={INK} stroke-width="2.4" />
        <Face mouth="flat" brow="up" />
        <path d="M58 43L64.5 49.5" stroke={INK} stroke-width="2.8" stroke-linecap="round" />
      </Head>
    </>
  );
}

function Beach() {
  return (
    <>
      <Body cloth={C.sky} skin={S.light} collar={C.cream} />
      <path d={ell(58, 78, 10, 8)} fill="#f2c6b4" {...LINE} stroke-width="1.8" />
      <path d="M58 78Q55 75 52 77Q51 82 56 83Q62 83 62 77Q62 72 56 72" {...THIN} stroke-width="1.5" />
      <Head kind="round" skin={S.light}>
        <Hair kind="crop" color={C.hair} />
        <Face mouth="smile" brow="up" burnt />
        <path d={STRAW_HAT} fill={C.straw} {...LINE} />
        <path d="M38 25H58" stroke={C.rose} stroke-width="2.6" />
      </Head>
    </>
  );
}

function Archivist() {
  return (
    <>
      <Body cloth={C.slate} skin={S.mid} collar={C.cream} />
      <path d="M39 40Q34 50 33 62" {...THIN} stroke-width="1.2" />
      <path d="M56 68H81V75H56Z" fill={C.rose} {...LINE} stroke-width="1.8" />
      <path d="M58 75H80V83H58Z" fill={C.blue} {...LINE} stroke-width="1.8" />
      <path d="M55 83H81V91H55Z" fill={C.pine} {...LINE} stroke-width="1.8" />
      <path d={ell(53, 94, 4.5, 3.4)} fill={S.mid} {...LINE} stroke-width="1.6" />
      <circle cx="49" cy="92" r="1.2" fill={INK} />
      <circle cx="51" cy="95" r="1.2" fill={INK} />
      <Head kind="square" skin={S.mid}>
        <Hair kind="bob" color={C.hair} />
        <path d="M39 36H47.5V40H39ZM48.5 36H57V40H48.5ZM47.5 37H48.5" {...THIN} stroke-width="1.4" />
        <Face mouth="flat" brow="stern" />
      </Head>
    </>
  );
}

function Toy() {
  return (
    <>
      <Body cloth={C.blue} skin={S.warm} collar="#ddeff6" />
      <path d="M22 86H74V91H22Z" fill={C.blue} {...LINE} stroke-width="1.6" />
      <circle cx="30" cy="94" r="3.4" fill={INK} />
      <circle cx="66" cy="94" r="3.4" fill={INK} />
      <path d="M32 84V88M38 84V88M52 84V88M58 84V88" stroke={INK} stroke-width="4.4" stroke-linecap="round" />
      <path d="M32 84V88M38 84V88M52 84V88M58 84V88" stroke={C.cream} stroke-width="2" stroke-linecap="round" />
      <path d="M28 66H60Q64 66 64 70V80Q64 84 58 84H32Q28 84 28 80Z" fill={C.cream} {...LINE} stroke-width="1.8" />
      <path d="M30 60H52V68H30Z" fill={C.blue} {...LINE} stroke-width="1.4" />
      <path d="M56 68L62 48L70 46L66 70Z" fill={C.cream} {...LINE} stroke-width="1.8" />
      <path d="M58 66L62 46L66 42L68 48L64 66Z" fill={C.red} {...LINE} stroke-width="1.2" />
      <path d="M66 46Q70 36 80 40L82 48Q78 52 70 52Z" fill={C.cream} {...LINE} stroke-width="1.8" />
      <path d="M70 44L72 38L75 43" fill={C.cream} {...LINE} stroke-width="1.2" />
      <path d="M77 45h.01" stroke={INK} stroke-width="2.2" stroke-linecap="round" />
      <Head kind="round" skin={S.warm}>
        <Hair kind="crop" color={C.auburn} />
        <path d="M41 43h.01M44 44.5h.01M53 43h.01M56 44.5h.01M48.5 46h.01" stroke={C.brown} stroke-width="1.8" stroke-linecap="round" />
        <Face mouth="smile" brow="up" />
        <path d={TOY_CAP} fill={C.meadow} {...LINE} />
        <path d="M42 21H50V27H42Z" fill={C.cream} stroke={INK} stroke-width="1.2" />
      </Head>
    </>
  );
}

const PEOPLE = [Ferry, Baker, Bell, Widow, Salt, Soup, Florist, Pickle, Tea, Inn, Wedding, Clock, Beach, Archivist, Toy];

/** A tiny figure on a panorama map: bold flat shapes, one prop each, with a hat, hair or cap that fits the name. */
export function CollectorPortrait({ id, size = 64 }: { id: number; size?: number }) {
  const Person = PEOPLE[id] ?? PEOPLE[0]!;
  return (
    <svg width={size} height={size} viewBox="0 0 96 96" data-collector={id} aria-hidden="true">
      <g transform="translate(0 4)"><Person /></g>
    </svg>
  );
}
