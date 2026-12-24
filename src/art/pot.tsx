import type { JSX } from 'preact';
import { useId } from 'preact/compat';
import { Rng } from '../engine/rng.ts';
import { CLAY, GLAZE_TONES, GOLD_TONES } from './palette.ts';
import { recipeOf, type Point, type PotRecipe } from './recipe.ts';

const K = 80;
const f = (n: number) => n.toFixed(1);
const P = (x: number, y: number) => `${f(x)} ${f(y)}`;
/** Whole units, for decoration and seams: a pixel at 240px, and about a fifth of the markup. */
const whole = (n: number) => Math.round(n).toString();
/** How far the mouth is seen from above: plates tip toward the viewer so the well shows. */
const tiltOf = (form: number) => (form === 4 ? 0.62 : 0.3);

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

/** Every fifth point of a smooth outline: still smooth at 240px, and it keeps the markup small. */
const thin = <T,>(pts: readonly T[], step = 5): T[] => pts.filter((_, i) => i % step === 0 || i === pts.length - 1);

/** The painted drawing of a pot. `seams` is how many gold seams it has. */
export function PotDrawing({ id, seams = 0, size = 96 }: { id: number; seams?: number; size?: number }) {
  const pot = recipeOf(id);
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const tilt = tiltOf(pot.form);
  const tone = GLAZE_TONES[pot.glaze]!;
  const [rLip, yLip] = pot.wall.at(-1)!;
  const r0 = pot.wall[0]![0];
  const ry = (r: number) => r * K * tilt;

  // Glaze stops above a line that runs down in fingers, so the bare foot shows through.
  const edgeY = (u: number) => Math.max(0, pot.bare - pot.runs[Math.round((u * 0.5 + 0.5) * 31)]!);
  const edgeX = (u: number) => u * radiusAt(pot.wall, edgeY(u)) * K;
  const edgeP = (u: number) => P(edgeX(u), -edgeY(u) * K);
  const edge = Array.from({ length: 9 }, (_, i) => edgeP(-1 + i / 4));

  const front = thin(pot.wall);
  const back = thin([...pot.wall].reverse());
  const body = `M${P(r0 * K, 0)} ${front.map(([r, y]) => `L${P(r * K, -y * K)}`).join(' ')}`
    + ` A${f(rLip * K)} ${f(ry(rLip))} 0 0 0 ${P(-rLip * K, -yLip * K)}`
    + ` ${back.map(([r, y]) => `L${P(-r * K, -y * K)}`).join(' ')}`
    + ` A${f(r0 * K)} ${f(ry(r0) * 0.5)} 0 0 0 ${P(r0 * K, 0)} Z`;

  // The glaze is the body clipped to everything above the runs line, so the outline is written only once.
  const above = `M${edge.join(' L')} L${f(1.6 * K)} ${f(-(yLip + 1) * K)} L${f(-1.6 * K)} ${f(-(yLip + 1) * K)} Z`;

  // Four cracks at most: more gold still mends the pot, but the drawing stays under 6 KB.
  const seamPaths = crackPaths(pot, Math.min(seams, 4));

  return (
    <svg width={size} height={size} viewBox="-64 -104 128 120" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round">
      <defs>
        <path id={`body${uid}`} d={body} />
        <clipPath id={`b${uid}`}><use href={`#body${uid}`} /></clipPath>
        {pot.limbs.map((limb, i) => (
          <path key={i} id={`limb${uid}${i}`} d={`M${thin(limb.path, 3).map(([x, y]) => P(x * K, -y * K)).join(' L')}`} />
        ))}
      </defs>
      <ellipse cy="1.5" rx={pot.radius * K * 1.1} ry={pot.radius * K * 0.17} fill="#5b5c8c" opacity="0.3" />
      {pot.limbs.map((limb, i) => (
        <Limb key={i} href={`#limb${uid}${i}`} limb={limb} tone={tone} />
      ))}
      <use href={`#body${uid}`} fill={CLAY[pot.tier]} />
      <g clip-path={`url(#b${uid})`}>
        <path d={above} fill={tone.body} />
        <rect x="0" y="-130" width="100" height="140" fill={tone.pool} opacity="0.32" />
        <Decoration pot={pot} seed={pot.seed} />
      </g>
      <path d={`M${edge.join(' L')}`} stroke={tone.pool} stroke-width="2" opacity="0.55" />
      <ellipse cy={f(-yLip * K)} rx={f(rLip * K)} ry={f(ry(rLip))} fill={tone.pool} stroke={tone.thin} stroke-width="1.5" />
      {pot.form === 4 && <Well pot={pot} tilt={tilt} />}
      {pot.lid.length > 0 && <Lid pot={pot} tilt={tilt} />}
      {seams > 0 && (
        <g clip-path={`url(#b${uid})`}>
          <path id={`seam${uid}`} d={seamPaths.join(' ')} stroke={GOLD_TONES.pool} stroke-width="2.6" />
          <use href={`#seam${uid}`} stroke={GOLD_TONES.body} stroke-width="1.6" />
          <use href={`#seam${uid}`} stroke={GOLD_TONES.light} stroke-width="0.6" />
        </g>
      )}
    </svg>
  );
}

function Limb({ href, limb, tone }: { href: string; limb: PotRecipe['limbs'][number]; tone: { body: string; pool: string; light: string } }) {
  const w = Math.max(limb.from, limb.to) * K * 2;
  return (
    <g>
      <use href={href} stroke={tone.pool} stroke-width={f(w + 2.4)} />
      <use href={href} stroke={tone.body} stroke-width={f(w)} />
      <use href={href} stroke={tone.light} stroke-width={f(w * 0.22)} opacity="0.55" transform={`translate(${f(-w * 0.18)} ${f(-w * 0.1)})`} />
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
    return [Math.sin(a) * rw * 0.82, -yLip * K + Math.cos(a) * rw * tilt * 0.82] as const;
  });
  return (
    <g>
      <ellipse cy={f(-yLip * K)} rx={f(rw)} ry={f(rw * tilt)} fill={tone.pool} opacity="0.8" stroke={tone.pool} stroke-width="1.8" />
      <path d={`M${f(-rw * 0.85)} ${f(-yLip * K - rw * tilt * 0.3)} Q0 ${f(-yLip * K - rw * tilt * 1.9)} ${f(rw * 0.85)} ${f(-yLip * K - rw * tilt * 0.3)}`} stroke={tone.light} stroke-width="1.6" opacity="0.8" />
      <path d={dotPath(dots)} stroke={tone.pool} stroke-width="3.2" opacity="0.55" />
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
      <ellipse cy={f(-y0 * K)} rx={f(r0 * K)} ry={f(r0 * K * tilt)} fill={tone.pool} />
      <path d={d} fill={tone.body} stroke={tone.pool} stroke-width="1.2" />
      <path d={`M${P(0, -lid.at(-1)![1] * K)} ${lid.slice().reverse().map(([r, y]) => `L${P(r * K, -y * K)}`).join(' ')} L${P(0, -y0 * K)} Z`} fill={tone.pool} opacity="0.32" />
      <ellipse cx={f(-r0 * K * 0.35)} cy={f(-y0 * K - (lid.at(-1)![1] - y0) * K * 0.5)} rx={f(r0 * K * 0.14)} ry={f(r0 * K * 0.08)} fill={tone.light} opacity="0.8" />
    </g>
  );
}

/** Dots as one path of round caps, so a motif costs a few bytes per dot. */
const dotPath = (pts: readonly (readonly [number, number])[]) => pts.map(([x, y]) => `M${whole(x)} ${whole(y)}l0.01 0`).join('');

/** The motif and per-glaze marks, drawn as flat strokes that wrap the form. */
function Decoration({ pot, seed }: { pot: PotRecipe; seed: number }) {
  const rng = new Rng(seed ^ 0x51ed);
  const g = pot.glaze;
  const tone = GLAZE_TONES[g]!;
  const dark = g === 2 || g === 3;
  const ink = dark ? tone.light : tone.pool;
  const tilt = tiltOf(pot.form);
  /** A point on the front of the form at height y, angle t (0 is the middle of the face). */
  const front = (y: number, t: number) => {
    const r = radiusAt(pot.wall, y) * K;
    return [r * Math.sin(t), -y * K + r * tilt * Math.cos(t)] as const;
  };
  const parts: JSX.Element[] = [];

  if (g === 0) {
    // Celadon: a faint crackle and pooled grooves.
    const crackle = Array.from({ length: 9 }, () => {
      const x = (rng.next() - 0.5) * 80;
      const y = -pot.bare * K - rng.next() * pot.height * K * 0.6;
      return `M${whole(x)} ${whole(y)} l${whole(rng.next() * 9 - 4)} ${whole(6 + rng.next() * 8)} l${whole(rng.next() * 6 - 3)} ${whole(5 + rng.next() * 6)}`;
    });
    parts.push(<path key="crackle" d={crackle.join(' ')} stroke={tone.light} stroke-width="1.2" opacity="0.85" />);
    for (const t of [-0.45, 0.4]) {
      const [x] = front(pot.bare * 0.5, t);
      parts.push(<path key={`g${t}`} d={`M${whole(x)} ${whole(-pot.wall.at(-1)![1] * K + 10)} Q${whole(x * 1.05)} ${whole(-pot.bare * K * 0.5)} ${whole(x * 0.92)} ${whole(-pot.bare * K + 4)}`} stroke={tone.pool} stroke-width="2.4" opacity="0.45" />);
    }
  } else if (g === 1) {
    // Cobalt: brushed strokes with lighter streaks that follow the form.
    for (let i = 0; i < 7; i++) {
      const y = pot.bare + 0.05 + (i / 7) * pot.height * 0.7;
      const [x1, y1] = front(y, -1.1 + rng.next() * 0.3);
      const [x2, y2] = front(y, 0.2 + rng.next() * 0.9);
      parts.push(<path key={`b${i}`} d={`M${whole(x1)} ${whole(y1)} Q${whole((x1 + x2) / 2)} ${whole(y1 - 3)} ${whole(x2)} ${whole(y2)}`} stroke={tone.light} stroke-width={f(2 + rng.next() * 2)} opacity="0.5" />);
    }
  } else if (g === 2) {
    // Oxblood: a pale lip and a dark pooled foot.
    const [lx, ly] = front(pot.wall.at(-1)![1] * 0.97, -1.3);
    const [rx, ry2] = front(pot.wall.at(-1)![1] * 0.97, 1.3);
    parts.push(<path key="lip" d={`M${whole(lx)} ${whole(ly)} Q0 ${whole(ly + 14)} ${whole(rx)} ${whole(ry2)}`} stroke={tone.thin} stroke-width="4" opacity="0.9" />);
    parts.push(<path key="foot" d={`M${whole(-pot.radius * K * 0.9)} ${whole(-pot.bare * K * 0.4)} Q0 ${whole(4)} ${whole(pot.radius * K * 0.9)} ${whole(-pot.bare * K * 0.4)}`} stroke={tone.pool} stroke-width="5" opacity="0.8" />);
  } else if (g === 3) {
    // Tenmoku: the black breaks to rust on the edges.
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const y = pot.height * (0.3 + 0.2 * i) * (i === 0 ? 1 : 0.9);
        const x = side * radiusAt(pot.wall, y) * K * 0.92;
        parts.push(<ellipse key={`r${side}${i}`} cx={f(x)} cy={f(-y * K)} rx={f(2 + rng.next() * 3)} ry={f(4 + rng.next() * 5)} fill={GLAZE_TONES[2]!.thin} opacity="0.75" />);
      }
    }
    parts.push(<path key="rim" d={`M${whole(-pot.radius * K)} ${whole(-pot.wall.at(-1)![1] * K)} Q0 ${whole(-pot.wall.at(-1)![1] * K + 10)} ${whole(pot.radius * K)} ${whole(-pot.wall.at(-1)![1] * K)}`} stroke={tone.thin} stroke-width="3" opacity="0.8" />);
  } else {
    // Shino: orange scorch patches and pinholes.
    for (let i = 0; i < 4; i++) {
      const [x, y] = front(pot.bare + 0.05 + rng.next() * pot.height * 0.5, -0.8 + rng.next() * 1.6);
      parts.push(<ellipse key={`s${i}`} cx={f(x)} cy={f(y)} rx={f(6 + rng.next() * 6)} ry={f(3 + rng.next() * 3)} fill={CLAY[0]} opacity="0.5" />);
    }
    const holes = Array.from({ length: 14 }, () => front(pot.bare + 0.04 + rng.next() * pot.height * 0.6, -1 + rng.next() * 2));
    parts.push(<path key="holes" d={dotPath(holes)} stroke={tone.pool} stroke-width="1.8" opacity="0.7" />);
  }

  // The motif, wrapped round the form: bands, dots, waves, combing or leaves.
  const { kind, rows, count } = pot.motif;
  for (const y of rows) {
    if (kind === 'bands') {
      const r = radiusAt(pot.wall, y) * K;
      parts.push(<path key={`m${y}`} d={`M${whole(-r)} ${whole(-y * K)} A${whole(r)} ${whole(r * tilt)} 0 0 0 ${whole(r)} ${whole(-y * K)}`} stroke={ink} stroke-width="2" opacity="0.6" />);
      continue;
    }
    const spots = Array.from({ length: count }, (_, i) => front(y, -1.35 + (i / (count - 1)) * 2.7));
    if (kind === 'dots') parts.push(<path key={`d${y}`} d={dotPath(spots)} stroke={ink} stroke-width="4" opacity="0.6" />);
    else if (kind === 'combed') parts.push(<path key={`k${y}`} d={spots.map(([x, yy]) => `M${whole(x)} ${whole(yy)}l0 -8`).join('')} stroke={ink} stroke-width="1.4" opacity="0.6" />);
    else if (kind === 'leaves') parts.push(<path key={`l${y}`} d={spots.map(([x, yy]) => `M${whole(x - 2.2)} ${whole(yy - 3)}a2.2 4 0 1 0 4.4 0a2.2 4 0 1 0-4.4 0`).join('')} fill={ink} opacity="0.5" />);
    else if (kind === 'waves') parts.push(<path key={`w${y}`} d={spots.map(([x, yy]) => `M${whole(x)} ${whole(yy)}q2 -4 4 0`).join('')} stroke={ink} stroke-width="1.4" opacity="0.6" />);
  }
  return <>{parts}</>;
}

/**
 * One gold seam per index: a crack that starts on the wall near the lip, runs down and in, and throws a short
 * branch. Points are (fraction of the radius, height), so the crack follows the form. Clipped to the body.
 */
function crackPaths(pot: PotRecipe, seams: number): string[] {
  const rng = new Rng(pot.seed ^ 0x6013);
  const top = pot.wall.at(-1)![1];
  const walk = ([u, y]: readonly [number, number], steps: number, dy: number, du: number): [number, number][] => {
    const out: [number, number][] = [[u, y]];
    for (let s = 0; s < steps; s++) {
      y -= dy * (0.7 + rng.next() * 0.6);
      u += du * (0.7 + rng.next() * 0.6) + (rng.next() - 0.5) * 0.04;
      out.push([Math.min(0.97, Math.max(0.05, u)), y]);
    }
    return out;
  };
  return Array.from({ length: seams }, () => {
    const side = rng.next() < 0.5 ? -1 : 1;
    const dy = top * (0.07 + rng.next() * 0.03);
    const main = walk([0.9 + rng.next() * 0.06, top * (0.55 + rng.next() * 0.35)], 4, dy, -0.07);
    const branch = walk(main[2]!, 2, dy * 0.8, rng.next() < 0.5 ? 0.08 : -0.08);
    return [main, branch].map((pts) => {
      const [first, ...rest] = pts.map(([u, y]) => `${whole(side * u * radiusAt(pot.wall, y) * K)} ${whole(-y * K)}`);
      return `M${first} L${rest.join(' L')}`;
    }).join(' ');
  });
}
