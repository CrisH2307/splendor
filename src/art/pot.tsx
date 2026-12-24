import type { JSX } from 'preact';
import { useId } from 'preact/compat';
import { Rng } from '../engine/rng.ts';
import { CLAY, GLAZE_TONES, GOLD_TONES } from './palette.ts';
import { recipeOf, type Point, type PotRecipe } from './recipe.ts';

const K = 80;
const f = (n: number) => n.toFixed(1);
const P = (x: number, y: number) => `${f(x)} ${f(y)}`;

/** Radius of the outer wall at a height, read from the nearest segment. */
function radiusAt(wall: readonly Point[], y: number): number {
  for (let i = 1; i < wall.length; i++) {
    const [r0, y0] = wall[i - 1]!;
    const [r1, y1] = wall[i]!;
    if (Math.min(y0, y1) <= y && y <= Math.max(y0, y1)) {
      const t = y1 === y0 ? 0 : (y - y0) / (y1 - y0);
      return r0 + (r1 - r0) * t;
    }
  }
  return wall.at(-1)![0];
}

/** The painted drawing of a pot. `seams` is how many gold seams it has. */
export function PotDrawing({ id, seams = 0, size = 96 }: { id: number; seams?: number; size?: number }) {
  const pot = recipeOf(id);
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const tilt = pot.form === 4 ? 0.5 : 0.3;
  const [rLip, yLip] = pot.wall.at(-1)!;
  const r0 = pot.wall[0]![0];
  const ry = (r: number) => r * K * tilt;

  // Glaze stops above a line that runs down in fingers, so the bare foot shows through.
  const edgeY = (u: number) => Math.max(0, pot.bare - pot.runs[Math.round((u * 0.5 + 0.5) * 31)]!);
  const edgeX = (u: number) => u * radiusAt(pot.wall, edgeY(u)) * K;
  const edgeP = (u: number) => P(edgeX(u), -edgeY(u) * K);

  const body = `M${P(r0 * K, 0)} ${pot.wall.map(([r, y]) => `L${P(r * K, -y * K)}`).join(' ')}`
    + ` A${f(rLip * K)} ${f(ry(rLip))} 0 0 0 ${P(-rLip * K, -yLip * K)}`
    + ` ${[...pot.wall].reverse().map(([r, y]) => `L${P(-r * K, -y * K)}`).join(' ')}`
    + ` A${f(r0 * K)} ${f(ry(r0) * 0.5)} 0 0 0 ${P(r0 * K, 0)} Z`;

  const glaze = `M${edgeP(-1)} ${Array.from({ length: 21 }, (_, i) => `L${edgeP(-1 + i / 10)}`).join(' ')}`
    + ` ${pot.wall.filter(([, y]) => y > edgeY(1)).map(([r, y]) => `L${P(r * K, -y * K)}`).join(' ')}`
    + ` A${f(rLip * K)} ${f(ry(rLip))} 0 0 0 ${P(-rLip * K, -yLip * K)}`
    + ` ${[...pot.wall].reverse().filter(([, y]) => y > edgeY(-1)).map(([r, y]) => `L${P(-r * K, -y * K)}`).join(' ')} Z`;

  const shadeSide = `M0 ${f(-yLip * K)} L${P(rLip * K, -yLip * K)} ${[...pot.wall].reverse().map(([r, y]) => `L${P(r * K, -y * K)}`).join(' ')} L0 0 Z`;

  const edgeLine = Array.from({ length: 21 }, (_, i) => edgeP(-1 + i / 10)).join(' L');

  return (
    <svg width={size} height={size} viewBox="-64 -104 128 120" aria-hidden="true">
      <defs>
        <clipPath id={`b${uid}`}><path d={body} /></clipPath>
      </defs>
      <ellipse cx="0" cy="2" rx={pot.radius * K * 1.25} ry={pot.radius * K * 0.2} fill="#5b5c8c" opacity="0.2" />
      <ellipse cx="0" cy="1" rx={pot.radius * K * 0.95} ry={pot.radius * K * 0.13} fill="#5b5c8c" opacity="0.3" />
      {pot.limbs.map((limb, i) => (
        <Limb key={i} limb={limb} tone={GLAZE_TONES[pot.glaze]!} />
      ))}
      <path d={body} fill={CLAY[pot.tier]} />
      <g clip-path={`url(#b${uid})`}>
        <path d={glaze} fill={GLAZE_TONES[pot.glaze]!.body} />
        <path d={shadeSide} fill={GLAZE_TONES[pot.glaze]!.pool} opacity="0.32" />
        <Decoration pot={pot} seed={pot.seed} />
      </g>
      <path d={`M${edgeLine}`} fill="none" stroke={GLAZE_TONES[pot.glaze]!.pool} stroke-width="2" opacity="0.55" />
      <ellipse cx="0" cy={f(-yLip * K)} rx={f(rLip * K)} ry={f(ry(rLip))} fill={GLAZE_TONES[pot.glaze]!.pool} />
      <ellipse cx="0" cy={f(-yLip * K)} rx={f(rLip * K * 0.8)} ry={f(ry(rLip) * 0.8)} fill={GLAZE_TONES[pot.glaze]!.pool} />
      <ellipse cx="0" cy={f(-yLip * K)} rx={f(rLip * K)} ry={f(ry(rLip))} fill="none" stroke={GLAZE_TONES[pot.glaze]!.thin} stroke-width="1.5" />
      {pot.form === 4 && <Well pot={pot} tilt={tilt} />}
      {pot.lid.length > 0 && <Lid pot={pot} tilt={tilt} />}
      {seams > 0 && (
        <g clip-path={`url(#b${uid})`} fill="none" stroke-linecap="round" stroke-linejoin="round">
          {crackPaths(pot, seams).map((d, i) => (
            <g key={i}>
              <path d={d} stroke={GOLD_TONES.pool} stroke-width="2.6" />
              <path d={d} stroke={GOLD_TONES.body} stroke-width="1.6" />
              <path d={d} stroke={GOLD_TONES.light} stroke-width="0.6" />
            </g>
          ))}
        </g>
      )}
    </svg>
  );
}

function Limb({ limb, tone }: { limb: PotRecipe['limbs'][number]; tone: { body: string; pool: string; light: string } }) {
  const d = `M${limb.path.map(([x, y]) => P(x * K, -y * K)).join(' L')}`;
  const w = Math.max(limb.from, limb.to) * K * 2;
  return (
    <g fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path d={d} stroke={tone.pool} stroke-width={f(w + 2.4)} />
      <path d={d} stroke={tone.body} stroke-width={f(w)} />
      <path d={d} stroke={tone.light} stroke-width={f(w * 0.22)} opacity="0.55" transform={`translate(${f(-w * 0.18)} ${f(-w * 0.1)})`} />
    </g>
  );
}

/** A plate's well: a shallow pool in the middle, with a ring of dots that carries the motif. */
function Well({ pot, tilt }: { pot: PotRecipe; tilt: number }) {
  const tone = GLAZE_TONES[pot.glaze]!;
  const [rLip, yLip] = pot.wall.at(-1)!;
  const rw = rLip * K * 0.6;
  const dots = Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2;
    return <circle key={i} cx={f(Math.sin(a) * rw * 0.82)} cy={f(-yLip * K + Math.cos(a) * rw * tilt * 0.82)} r="1.6" fill={tone.pool} opacity="0.55" />;
  });
  return (
    <g>
      <ellipse cx="0" cy={f(-yLip * K)} rx={f(rw)} ry={f(rw * tilt)} fill={tone.pool} opacity="0.35" stroke={tone.pool} stroke-width="1.4" />
      {dots}
    </g>
  );
}

/** A lid is a dome on the opening, with its own shade and a small knob. */
function Lid({ pot, tilt }: { pot: PotRecipe; tilt: number }) {
  const { lid } = pot;
  const tone = GLAZE_TONES[pot.glaze]!;
  const [r0, y0] = lid[0]!;
  const right = lid.slice(1).map(([r, y]) => `L${P(r * K, -y * K)}`).join(' ');
  const left = lid.slice(0, -1).reverse().map(([r, y]) => `L${P(-r * K, -y * K)}`).join(' ');
  const d = `M${P(r0 * K, -y0 * K)} ${right} ${left} Z`;
  return (
    <g>
      <ellipse cx="0" cy={f(-y0 * K)} rx={f(r0 * K)} ry={f(r0 * K * tilt)} fill={tone.pool} />
      <path d={d} fill={tone.body} stroke={tone.pool} stroke-width="1.2" stroke-linejoin="round" />
      <path d={`M${P(0, -lid.at(-1)![1] * K)} ${lid.slice().reverse().map(([r, y]) => `L${P(r * K, -y * K)}`).join(' ')} L${P(0, -y0 * K)} Z`} fill={tone.pool} opacity="0.32" />
      <ellipse cx={f(-r0 * K * 0.35)} cy={f(-y0 * K - (lid.at(-1)![1] - y0) * K * 0.5)} rx={f(r0 * K * 0.14)} ry={f(r0 * K * 0.08)} fill={tone.light} opacity="0.8" />
    </g>
  );
}

/** The motif and per-glaze marks, drawn as flat strokes that wrap the form. */
function Decoration({ pot, seed }: { pot: PotRecipe; seed: number }) {
  const rng = new Rng(seed ^ 0x51ed);
  const g = pot.glaze;
  const tone = GLAZE_TONES[g]!;
  const dark = g === 2 || g === 3;
  const ink = dark ? tone.light : tone.pool;
  const tilt = pot.form === 4 ? 0.5 : 0.3;
  /** A point on the front of the form at height y, angle t (0 is the middle of the face). */
  const front = (y: number, t: number) => {
    const r = radiusAt(pot.wall, y) * K;
    return [r * Math.sin(t), -y * K + r * tilt * Math.cos(t)] as const;
  };
  const parts: JSX.Element[] = [];

  if (g === 0) {
    // Celadon: a faint crackle and pooled grooves.
    for (let i = 0; i < 9; i++) {
      const x = (rng.next() - 0.5) * 80;
      const y = -pot.bare * K - rng.next() * pot.height * K * 0.6;
      parts.push(<path key={`c${i}`} d={`M${f(x)} ${f(y)} l${f(rng.next() * 9 - 4)} ${f(6 + rng.next() * 8)} l${f(rng.next() * 6 - 3)} ${f(5 + rng.next() * 6)}`} fill="none" stroke={tone.light} stroke-width="0.7" opacity="0.7" />);
    }
    for (const t of [-0.45, 0.4]) {
      const [x] = front(pot.bare * 0.5, t);
      parts.push(<path key={`g${t}`} d={`M${f(x)} ${f(-pot.wall.at(-1)![1] * K + 10)} Q${f(x * 1.05)} ${f(-pot.bare * K * 0.5)} ${f(x * 0.92)} ${f(-pot.bare * K + 4)}`} fill="none" stroke={tone.pool} stroke-width="2.4" opacity="0.45" />);
    }
  } else if (g === 1) {
    // Cobalt: brushed strokes with lighter streaks that follow the form.
    for (let i = 0; i < 7; i++) {
      const y = pot.bare + 0.05 + (i / 7) * pot.height * 0.7;
      const [x1, y1] = front(y, -1.1 + rng.next() * 0.3);
      const [x2, y2] = front(y, 0.2 + rng.next() * 0.9);
      parts.push(<path key={`b${i}`} d={`M${f(x1)} ${f(y1)} Q${f((x1 + x2) / 2)} ${f(y1 - 3)} ${f(x2)} ${f(y2)}`} fill="none" stroke={tone.light} stroke-width={f(2 + rng.next() * 2)} opacity="0.5" stroke-linecap="round" />);
    }
  } else if (g === 2) {
    // Oxblood: a pale lip and a dark pooled foot.
    const [lx, ly] = front(pot.wall.at(-1)![1] * 0.97, -1.3);
    const [rx, ry2] = front(pot.wall.at(-1)![1] * 0.97, 1.3);
    parts.push(<path key="lip" d={`M${f(lx)} ${f(ly)} Q0 ${f(ly + 14)} ${f(rx)} ${f(ry2)}`} fill="none" stroke={tone.thin} stroke-width="4" opacity="0.9" />);
    parts.push(<path key="foot" d={`M${f(-pot.radius * K * 0.9)} ${f(-pot.bare * K * 0.4)} Q0 ${f(4)} ${f(pot.radius * K * 0.9)} ${f(-pot.bare * K * 0.4)}`} fill="none" stroke={tone.pool} stroke-width="5" opacity="0.8" />);
  } else if (g === 3) {
    // Tenmoku: the black breaks to rust on the edges.
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const y = pot.height * (0.3 + 0.2 * i) * (i === 0 ? 1 : 0.9);
        const x = side * radiusAt(pot.wall, y) * K * 0.92;
        parts.push(<ellipse key={`r${side}${i}`} cx={f(x)} cy={f(-y * K)} rx={f(2 + rng.next() * 3)} ry={f(4 + rng.next() * 5)} fill={GLAZE_TONES[2]!.thin} opacity="0.75" />);
      }
    }
    parts.push(<path key="rim" d={`M${f(-pot.radius * K)} ${f(-pot.wall.at(-1)![1] * K)} Q0 ${f(-pot.wall.at(-1)![1] * K + 10)} ${f(pot.radius * K)} ${f(-pot.wall.at(-1)![1] * K)}`} fill="none" stroke={tone.thin} stroke-width="3" opacity="0.8" />);
  } else {
    // Shino: orange scorch patches and pinholes.
    for (let i = 0; i < 4; i++) {
      const [x, y] = front(pot.bare + 0.05 + rng.next() * pot.height * 0.5, -0.8 + rng.next() * 1.6);
      parts.push(<ellipse key={`s${i}`} cx={f(x)} cy={f(y)} rx={f(6 + rng.next() * 6)} ry={f(3 + rng.next() * 3)} fill={CLAY[0]} opacity="0.5" />);
    }
    for (let i = 0; i < 14; i++) {
      const [x, y] = front(pot.bare + 0.04 + rng.next() * pot.height * 0.6, -1 + rng.next() * 2);
      parts.push(<circle key={`p${i}`} cx={f(x)} cy={f(y)} r="0.9" fill={tone.pool} opacity="0.7" />);
    }
  }

  // The motif, wrapped round the form: bands, dots, waves, combing or leaves.
  const { kind, rows, count } = pot.motif;
  for (const y of rows) {
    if (kind === 'bands') {
      const r = radiusAt(pot.wall, y) * K;
      parts.push(<path key={`m${y}`} d={`M${f(-r)} ${f(-y * K)} A${f(r)} ${f(r * tilt)} 0 0 0 ${f(r)} ${f(-y * K)}`} fill="none" stroke={ink} stroke-width="2" opacity="0.6" />);
    } else {
      for (let i = 0; i < count; i++) {
        const t = -1.35 + (i / (count - 1)) * 2.7;
        const [x, yy] = front(y, t);
        if (kind === 'dots') parts.push(<circle key={`d${y}${i}`} cx={f(x)} cy={f(yy)} r="2" fill={ink} opacity="0.6" />);
        else if (kind === 'combed') parts.push(<path key={`k${y}${i}`} d={`M${f(x)} ${f(yy)} l0 -8`} stroke={ink} stroke-width="1.4" opacity="0.6" />);
        else if (kind === 'leaves') parts.push(<ellipse key={`l${y}${i}`} cx={f(x)} cy={f(yy - 3)} rx="2.2" ry="4" fill={ink} opacity="0.5" />);
        else if (kind === 'waves') parts.push(<path key={`w${y}${i}`} d={`M${f(x)} ${f(yy)} q2 -4 4 0`} fill="none" stroke={ink} stroke-width="1.4" opacity="0.6" />);
      }
    }
  }
  return <>{parts}</>;
}

/** One gold seam per index: a thin branching crack from the edge, the same every time for the same pot. */
function crackPaths(pot: PotRecipe, seams: number): string[] {
  const rng = new Rng(pot.seed ^ 0x6013);
  const top = pot.wall.at(-1)![1];
  return Array.from({ length: seams }, () => {
    const side = rng.next() < 0.5 ? -1 : 1;
    let y = top * (0.25 + rng.next() * 0.55);
    let x = side * radiusAt(pot.wall, y) * K * (0.9 + rng.next() * 0.1);
    let d = `M${f(x)} ${f(-y * K)}`;
    for (let s = 0; s < 4; s++) {
      x -= side * (4 + rng.next() * 5);
      y -= 0.04 + rng.next() * 0.1;
      x += (rng.next() - 0.5) * 6;
      d += ` L${f(x)} ${f(-y * K)}`;
      if (s === 1) d += ` M${f(x)} ${f(-y * K)} l${f(-side * (5 + rng.next() * 4))} ${f(4 + rng.next() * 6)}`;
    }
    return d;
  });
}
