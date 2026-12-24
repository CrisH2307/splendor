/** A turn with one clearly best move. `tools/puzzles.ts` finds them and proves them. */
export interface Puzzle {
  /** The game up to this turn, as in a link. */
  readonly code: string;
  /** Your chance to win after every legal move, in percent, in the order of `legalMoves`. */
  readonly chances: readonly number[];
  /** Why the best move is so much better. The rivals who play after you are Rook, Wren and Sable. */
  readonly why: string;
}

/** From easy to hard. */
export const PUZZLES: readonly Puzzle[] = [
  {
    code: '14FbcLAAQQDPCERCBADERCNWAVPCTDBDEcSbcAPBEXADYLVdSMEQKDSMPURVABAEATC',
    chances: [1, 84, 1, 5, 1, 38, 1, 13, 1, 1, 1, 1, 1, 42, 1, 1, 1, 31],
    why: 'The pot is worth nothing, but it is your second whole tenmoku. The kiln opens and the Salt Doctor brings you 3 renown.',
  },
  {
    code: '12HQNMAAACEDSXPBAMTRSRRDEMTeCOaEPEJXBAcZCOZ',
    chances: [0, 0, 0, 0, 1, 0, 0, 0, 100, 0, 0, 0],
    why: 'It opens the kiln, and now you have a whole pot of every glaze. The Archivist brings you 4 renown. Rook could have done the same next turn.',
  },
  {
    code: '12DbcLAAEDBCDNSENYABTDScECVBAZaTDBbECadOAPDWa',
    chances: [0, 33, 1, 100, 0],
    why: 'You can then load four sketches, and Rook can pin only one of them. You fill the last spot next turn, and Rook cannot get past 17 before that.',
  },
];
