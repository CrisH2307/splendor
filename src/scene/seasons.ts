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
  /** Snow falls while the kiln burns. */
  readonly falling: boolean;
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
  falling: false,
};
export const SPRING: Land = {
  ...SUMMER,
  meadow: '#4d9150',
  light: '#93c25c',
  trees: ['#1c5142', '#2b685f', '#5a9a55'],
  // Orchards in blossom.
  bushes: ['#f7f4ee', '#f3e6e2', '#57a04c', '#7bb656'],
  flowers: ['#ffffff', '#c7b6f0', '#9a7ee6', '#f7f4ee'],
  snow: 4,
};
export const AUTUMN: Land = {
  ...SUMMER,
  meadow: '#76833f',
  light: '#b3aa5c',
  wood: '#3d4a30',
  trees: ['#24493a', '#c2502a', '#9a5a2a'],
  bushes: ['#a8502a', '#b96f3a', '#7d3a35', '#80803c'],
  flowers: ['#d9c6a8', '#b98f7a', '#9a7ea6', '#e6dccb'],
  snow: 2,
};
export const WINTER: Land = {
  ...SUMMER,
  meadow: '#c3d3e2',
  light: '#f4f8fc',
  wood: '#7f9ba6',
  trees: ['#24494c', '#8fabb8', '#c9d8e2'],
  bushes: ['#dce6ee', '#a9bdc6', '#7f9894', '#8b7f78'],
  flowers: ['#ffffff', '#f4f8fc', '#dfe8f2', '#c9d8e6'],
  roofs: ['#f4f8fc', '#e6edf5', '#c8452e', '#dfe8f2', '#a8382a'],
  barn: '#eef3f8',
  straw: '#eef3f8',
  snow: 9,
  falling: true,
};

/** The season of a date, in the mountains north of the equator. */
export const landOn = (date: Date): Land => [WINTER, SPRING, SUMMER, AUTUMN][Math.floor(((date.getMonth() + 1) % 12) / 3)]!;

/** The land as it lies today. */
export const LAND = landOn(new Date());
