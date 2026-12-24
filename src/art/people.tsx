const INK = '#14323b';

type HatKind = 'peaked' | 'chef' | 'brim' | 'scarf' | 'bandana' | 'bun' | 'straw' | 'bowler' | 'flower' | 'cap' | 'pointed' | 'feather' | 'visor';

/** Bold flat figures, one per collector, in the order of COLLECTORS. */
const PEOPLE: readonly {
  skin: string; hair: string; cloth: string; hat: HatKind; wide: boolean; old: boolean;
}[] = [
  { skin: '#a86a44', hair: '#2b1d17', cloth: '#17463c', hat: 'peaked', wide: false, old: true },
  { skin: '#f1c7a0', hair: '#4a2c1c', cloth: '#f7fbfc', hat: 'chef', wide: true, old: false },
  { skin: '#7a4a2e', hair: '#1c1410', cloth: '#2f60b4', hat: 'brim', wide: false, old: false },
  { skin: '#d9a074', hair: '#1c1410', cloth: '#14323b', hat: 'scarf', wide: false, old: true },
  { skin: '#e9b98c', hair: '#cfd6d8', cloth: '#5b5c8c', hat: 'bowler', wide: true, old: true },
  { skin: '#8a5a3a', hair: '#1c1410', cloth: '#d1497b', hat: 'bandana', wide: true, old: false },
  { skin: '#f1c7a0', hair: '#8a3d1e', cloth: '#7daa4b', hat: 'flower', wide: false, old: false },
  { skin: '#5e3a24', hair: '#1c1410', cloth: '#3e7b47', hat: 'cap', wide: true, old: false },
  { skin: '#c58b5e', hair: '#2b1d17', cloth: '#6e56c4', hat: 'bun', wide: false, old: false },
  { skin: '#f3d1b0', hair: '#7a4a2e', cloth: '#dd6b20', hat: 'visor', wide: true, old: false },
  { skin: '#a86a44', hair: '#1c1410', cloth: '#8fc3e8', hat: 'feather', wide: false, old: false },
  { skin: '#d9a074', hair: '#cfd6d8', cloth: '#0f8f9c', hat: 'cap', wide: false, old: true },
  { skin: '#7a4a2e', hair: '#2b1d17', cloth: '#e8d9a8', hat: 'straw', wide: true, old: false },
  { skin: '#f1c7a0', hair: '#cfd6d8', cloth: '#466069', hat: 'bun', wide: false, old: true },
  { skin: '#c58b5e', hair: '#1c1410', cloth: '#ddeff6', hat: 'pointed', wide: false, old: false },
];

const STROKE = { stroke: INK, 'stroke-width': 2, 'stroke-linejoin': 'round' as const };

function Hat({ kind, color }: { kind: HatKind; color: string }) {
  switch (kind) {
    case 'peaked':
      return <g {...STROKE} fill={color}><path d="M20 22c0-7 5-10 12-10s12 3 12 10z" /><path d="M14 22h36" stroke-width="3" fill="none" /></g>;
    case 'chef':
      return <path d="M20 22c-4-1-5-6-1-8c0-5 4-7 7-5c1-3 5-3 6 0c4-1 6 3 5 6c3 1 3 6 0 7z" fill="#f7fbfc" {...STROKE} />;
    case 'brim':
      return <g {...STROKE} fill={color}><path d="M22 22c0-6 4-9 10-9s10 3 10 9z" /><path d="M14 22h36" stroke-width="3" fill="none" /></g>;
    case 'scarf':
      return <path d="M19 30c0-11 5-15 13-15s13 4 13 15c-3-3-6-4-13-4s-10 1-13 4z" fill={color} {...STROKE} />;
    case 'bandana':
      return <path d="M19 23c4-6 22-6 26 0l-13 13z" fill={color} {...STROKE} />;
    case 'bun':
      return <circle cx="32" cy="12" r="5" fill={color} {...STROKE} />;
    case 'straw':
      return <g {...STROKE} fill={color}><path d="M22 22c0-7 4-10 10-10s10 3 10 10z" /><path d="M9 23h46" stroke-width="3" fill="none" /></g>;
    case 'bowler':
      return <g {...STROKE} fill={color}><path d="M20 22c0-7 5-10 12-10s12 3 12 10z" /><path d="M18 22h28" stroke-width="2.5" fill="none" /></g>;
    case 'flower':
      return <g {...STROKE} fill={color}><circle cx="44" cy="19" r="3.5" /><circle cx="40" cy="15" r="3" /><circle cx="48" cy="15" r="3" /></g>;
    case 'cap':
      return <g {...STROKE} fill={color}><path d="M20 22c0-6 4-9 12-9s11 3 11 8c-4 1-8 1-12 1s-8 0-11 0z" /><path d="M30 21h16" stroke-width="2.5" fill="none" /></g>;
    case 'pointed':
      return <path d="M22 21L32 2l10 19z" fill={color} {...STROKE} />;
    case 'feather':
      return <g {...STROKE} fill={color}><path d="M20 21c0-5 4-8 10-8s10 3 10 8z" /><path d="M34 14c4-6 10-8 14-10c-2 6-4 12-10 14" fill="none" /></g>;
    case 'visor':
      return <g {...STROKE} fill={color}><path d="M20 22c0-5 4-8 10-8s10 3 10 8z" /><path d="M16 22h32" stroke-width="3" fill="none" /></g>;
  }
}

/** A tiny figure on a panorama map, with a clear outline and a hat or hair that fits the name. */
export function CollectorPortrait({ id, size = 64 }: { id: number; size?: number }) {
  const p = PEOPLE[id] ?? PEOPLE[0]!;
  const bw = p.wide ? 22 : 17;
  const headR = p.old ? 11 : 12.5;
  const hatColor = p.hat === 'brim' || p.hat === 'bowler' ? '#3b251c' : p.hat === 'straw' ? '#e8d9a8' : INK;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" data-collector={id} aria-hidden="true">
      <path d={`M${32 - bw} 64V52Q${32 - bw} 38 32 38Q${32 + bw} 38 ${32 + bw} 52V64z`} fill={p.cloth} {...STROKE} />
            <rect x="28" y="36" width="8" height="7" fill={p.skin} {...STROKE} />
      <path d={`M${32 - headR} 26a${headR} ${headR} 0 1 0 ${headR * 2} 0a${headR} ${headR} 0 1 0 ${-headR * 2} 0z`} fill={p.skin} {...STROKE} />
      <path d={`M${32 - headR} 24c0-6 4-9 ${headR} -9s${headR} 3 ${headR} 9c-3-2-5-3-${headR} -3s-${headR - 2} 1-${headR} 3z`} fill={p.hair} />
      <circle cx="28" cy="27" r="1.2" fill={INK} />
      <circle cx="36" cy="27" r="1.2" fill={INK} />
      <path d="M28.5 32.5q3.5 2 7 0" fill="none" stroke={INK} stroke-width="1.4" stroke-linecap="round" />
      <Hat kind={p.hat} color={hatColor} />
    </svg>
  );
}
