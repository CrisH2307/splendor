/** What lies on the land. The rock, the walls, the kiln and the road of gold are the same all year. */
export interface Land {
  /** Grass in shade and in light, or snow. */
  readonly meadow: string;
  readonly light: string;
  /** The ground below the trees. */
  readonly wood: string;
  readonly trees: readonly [string, string, string];
  readonly bushes: readonly string[];
  readonly flowers: readonly string[];
  readonly roofs: readonly string[];
  readonly barn: string;
  readonly straw: string;
  /** How far the snow comes down the mountains, against summer. */
  readonly snow: number;
}

export const SUMMER: Land = {
  meadow: '#3e7b47',
  light: '#7daa4b',
  wood: '#17463c',
  trees: ['#17463c', '#244f5e', '#2f6b4f'],
  bushes: ['#2f7a3e', '#3e8f4a', '#1f5e3a', '#5a9a40'],
  flowers: ['#f7f4ee', '#f0c8d8', '#e0609e', '#9a7ee6'],
  roofs: ['#c8452e', '#b53d2a', '#a8382a', '#8a3324', '#c24a33'],
  barn: '#5a3a2a',
  straw: '#d2cba4',
  snow: 0,
};
