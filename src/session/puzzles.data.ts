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
    code: '13NbcLAAEBADEMMCVJWSVECBDAZLSBYOAODRTBCCVXSQBAUaeDEQCTEUD',
    chances: [0, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 0, 1, 1, 1, 1, 1, 1, 1, 0, 100],
    why: 'Wren can load this plate right now, worth 5 and one more with gold, and that would win the game. On your board Wren cannot reach it.',
  },
  {
    code: '12jF-MAADCEBDEQVAAdQCZEBPddDEBKRQQXaAOQBCVZJBDCADEX',
    chances: [0, 0, 100, 0, 0],
    why: 'It opens the kiln and is the vase the Toy Maker still wants from you. With those 3 renown you have 20. Without them Rook would win 18 to 17.',
  },
  {
    code: '12BrlMAADACNBEMYVBAYaDLUECAZdUBMYAQUDBNVWQCYYYbBCBA',
    chances: [58, 100, 0, 0, 0],
    why: 'This is the one oxblood you lack for the celadon plate worth 5. With that plate you have 22 when the kiln opens, and Rook has 17.',
  },
  {
    code: '12l10LAACDBMDASBQRELdDLeBOACXQDfdEQAQUDHADVWO',
    chances: [22, 99, 20, 9, 0, 10, 50],
    why: 'With five cobalt and your gold you can load the shino jar worth 5 next turn. It is your fourth mended pot, so the Clock Mender comes as well, and you finish on 18.',
  },
  {
    code: '13HRNMAAOOODBCACBOEUXSVEDQPXDEQAfCdPaDCBPAPEYAeCdDDEBAOdfAOBdAMLBEDdC',
    chances: [0, 0, 0, 0, 100, 0, 0, 0],
    why: "It is your second teapot. With your bowls it brings you the Tea Teacher and 3 renown, and you open the kiln at 22 to Rook's 21.",
  },
  {
    code: '12520LAACEBDTSAETCOTYQNCNRAADQWcBQCEZBDWUCEYac',
    chances: [0, 100, 0, 0, 0, 0, 0, 0],
    why: "Rook leads with 19 to 16, but Rook's bench is empty and cannot fill the last spot yet. With four cobalt you load the celadon jar next turn and win with 20.",
  },
  {
    code: '12dF-MAABDAEZODdBNPAUCLSAEMVUODEdaCEAMWBReA',
    chances: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 87, 0],
    why: "Rook can load this plate right now and open the kiln. With the Ferry Keeper's visit that makes 19 for Rook, one more than your 18.",
  },
  {
    code: '12ebcLAAABEATDMVEJBAZVCEDWZABSXTQdQMeUOPDACeD',
    chances: [11, 20, 6, 21, 7, 7, 8, 1, 11, 6, 22, 30, 22, 33, 34, 94, 33],
    why: "Rook can load this plate worth 5 next turn. On your board it is out of Rook's reach, and the pin brings you a gold as well.",
  },
  {
    code: '13vQNMAAEACDQBMCWcXOAEPBDAOReeVOOBCQXEDQdBAJfWJKCBAefCJJfVDE',
    chances: [53, 53, 54, 0, 54, 97, 54, 54, 54, 0, 0, 56, 0, 54, 55, 54, 0],
    why: 'Wren has 18 once the kiln counts. This vase is worth nothing, but it is the only pot Wren can load right now to fill the last spot. On your board it cannot do that.',
  },
  {
    code: '14FbcLAAQQDPCERCBADERCNWAVPCTDBDEcSbcAPBEXADYLVdSMEQKDSMPURVABAEATC',
    chances: [1, 84, 1, 5, 1, 38, 1, 13, 1, 1, 1, 1, 1, 42, 1, 1, 1, 31],
    why: "The pot is worth nothing, but it opens the kiln and is the whole tenmoku the Salt Doctor still wants. That visit lifts you from 12 to 15, past Rook's 13.",
  },
  {
    code: '12SbcLAABCNPEDAZZQDBQUWECUPRAQTVD',
    chances: [31, 34, 22, 27, 12, 47, 73, 26],
    why: 'It opens the kiln, and it is your second vase. With your two jars it brings you the Florist and 3 renown, and you draw level with Rook at 7.',
  },
  {
    code: '12DbcLAAEDBCDNSENYABTDScECVBAZaTDBbECadOAPDWa',
    chances: [0, 33, 1, 100, 0],
    why: 'You can then load four sketches, and Rook can pin only one of them. You fill the last spot next turn, and Rook cannot get past 17 before that.',
  },
  {
    code: '12310LAAEAMOBCDdYBODANREEcOCfMJeCBBKCXAIZCEDdBQeCKBCc',
    chances: [100, 22, 0, 0, 0, 0],
    why: 'Four celadon and your gold pay for the tenmoku jar on your board next turn. The Toy Maker lifts Rook to 24, but the jar brings you to 24 too, and with equal pots the later seat wins.',
  },
  {
    code: '13srlMAABDACBDRECHRWABJdYEDCYXPBEddQADXPKBPYbDPCLAO',
    chances: [66, 31, 7, 55, 22, 96],
    why: 'Your bench is full, so you can take no glaze. This vase clears five places. It is also the second one the Innkeeper wants, and that makes 6 renown when the kiln opens.',
  },
  {
    code: '13ibcLAAQEDAJOBBEXAQDddCCBSOEJXOROEAMeZTQKEHfABHXECCDDEebBPCABEUABVD',
    chances: [1, 1, 1, 0, 0, 100, 0, 34],
    why: 'The pot is worth nothing. But it opens the kiln and is the bowl the Toy Maker still wants from you, and those 3 renown take you to 18, two ahead of Wren.',
  },
  {
    code: '12lrlMAADCPBCUWAELPXDDbRBAOaDPZCDQUSABaeDMADRBBe',
    chances: [95, 1, 1, 0, 3, 1, 1, 20],
    why: 'You lack one celadon for the plate worth 5 on your board, and your bench has room for just that one. The shino plate worth 3 would leave Rook in front.',
  },
  {
    code: '131rlMAAEABPQAGEACBYbVEDSKNBCfAYPbMCQEBCWdWDABaQMGEVEUC',
    chances: [10, 37, 100, 15, 18, 18, 7, 16],
    why: 'Your own four let you load the celadon vase worth 4 next turn, and that brings the Florist too. Rook needs oxblood for a celadon teapot worth 5, and you leave only three in the jar.',
  },
  {
    code: '12-F-MAADAENOCDXdNABPPAUTEGADUAEaUQEBA',
    chances: [53, 100, 20, 32, 8, 8, 6, 44],
    why: 'Six oxblood and your gold pay for the celadon teapot worth 5. With its gold seams that takes you from 12 to 18, and Rook gets no further than 14.',
  },
  {
    code: '12yqlMAAEDAACNSAQcDESOABKSaCBMDYWAECTdTLEBOfRDfCKd',
    chances: [0, 0, 0, 0, 0, 100, 0, 0, 0],
    why: 'It opens the kiln, and it is the second vase the Innkeeper wants for 3 renown. Without that visit it would be 19 to 19, and Rook would win with fewer pots.',
  },
  {
    code: '12ZQNMAABACEYUDAANEQSEPeIBCVVVCOOUfOEAZVEDMdfOJ',
    chances: [1, 1, 1, 4, 100, 0, 0, 1, 1],
    why: 'It is the only shino in the jars, and both of you need it. Next turn it pays for your tenmoku vase worth 5, and then Rook can no longer catch up.',
  },
  {
    code: '12_bcLAABCAELBCRUNDQUQBfPDePQCPVUBEDCfdPFA',
    chances: [7, 3, 3, 100, 7, 2, 1, 3, 0],
    why: "With six tenmoku and your gold you can load the tenmoku jar worth 5. It is also your second jar, so the Pickle Merchant comes, and you finish on 23 to Rook's 17.",
  },
  {
    code: '12HQNMAAACEDSXPBAMTRSRRDEMTeCOaEPEJXBAcZCOZ',
    chances: [0, 0, 0, 0, 1, 0, 0, 0, 100, 0, 0, 0],
    why: 'The pot is worth nothing, but it opens the kiln and is the shino the Archivist still wants. You get those 4 renown now. If you wait, Rook opens and gets them.',
  },
  {
    code: '12LccLAAEABRADSECLDKVWABReVCHWDE',
    chances: [18, 94, 19, 18, 23, 45, 18, 17, 18, 21, 18, 20, 27, 23, 24, 23, 55, 16],
    why: 'The pot is worth nothing, but it opens the kiln and is the tenmoku the Archivist still wants. That brings 4 renown, and you keep the gold that the oxblood plate would cost.',
  },
  {
    code: '12MbcLAACABEZTACVGEQSYVBQACeVFYDKeAPCOXTLABdc',
    chances: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 51, 0, 0, 0, 0, 0, 0],
    why: 'Rook can load this vase right now, open the kiln and win with 19. On your board it cannot do that, and the game goes on.',
  },
  {
    code: '13NRNMAAPAECBCDDVRUPCEBXRVAVCPPZPZERBCBOZdCAQEQAebCQQB',
    chances: [24, 24, 20, 24, 100, 29, 24, 29, 29, 14, 29, 24, 29, 11, 30, 30, 14, 31, 17, 29, 23],
    why: 'These four shino and your gold pay for the oxblood teapot worth 4 on the hillside. Mended it is worth 5, and it takes you from 13 to 18. Rook needs shino as well, and this is all there is.',
  },
  {
    code: '13GF-MAAECPDEBCONZAeOWACPGADPdVBOOeEBEACCWWUCBOYCVPBDQdeAEOfQCBeB',
    chances: [3, 4, 100, 0, 8, 8, 8, 8, 8, 7, 8, 7, 0, 7, 0, 0],
    why: 'The celadon jar worth 4 on your board needs four tenmoku, and your bench has room for exactly four. Next turn it fills the last spot and opens the kiln.',
  },
  {
    code: '12010LAABECDPWWADREBSIASWcCBSAUbDJbEKYdPQC',
    chances: [1, 2, 1, 100, 13, 25, 0, 13, 13, 13, 1, 1, 1, 1, 1, 1, 1],
    why: 'Rook is about to load a teapot and reach 20. With this tenmoku and your gold you load the oxblood bowl right after that, and the kiln opens with you on 21.',
  },
  {
    code: '12J20LAABCDEPLEPCdSBAMRACcaBDOJAOSTEeYADYBCAUZEBQCdeK',
    chances: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 88, 0, 0, 0, 0, 0],
    why: "Rook can load this jar right now. With gold it is worth 3, and as Rook's fourth mended pot it also brings the Clock Mender. That makes 19 and wins.",
  },
  {
    code: '12x10LAADCAETOMDOZBPYDBOOACdfAEKCEGBdeDNPCeAOSCC',
    chances: [34, 8, 32, 11, 3, 7, 100, 2],
    why: "This is your second plate, and Rook could load it next turn. With one more jar it brings you the Pickle Merchant, and you finish on 20 to Rook's 19.",
  },
  {
    code: '13VccLAADABPDVAECOSEBHWXBADRPCADdPTPLSBZECCOXTTDCOUEDQCdBdGRFCADARD',
    chances: [100, 50, 11, 12, 62, 60, 2, 62],
    why: 'The pot is worth nothing, but it is the whole shino the Night Baker still wants from you. That visit brings 3 renown, and Rook could load this plate next turn.',
  },
  {
    code: '13grlMAABECABQECAUbdOQODDCbPNOBOEefDPKePELDCBABAeeCEQbQCK',
    chances: [3, 87, 0, 3, 5, 28, 2, 4, 24, 0],
    why: 'Rook needs two more cobalt for the oxblood teapot worth 4, which would also bring Rook the Innkeeper. Only two are in the jars, and your own teapot can wait a turn.',
  },
  {
    code: '13710LAABCQAEBVJCPMREeDQARDVCZKRBOUYAUGADfdOLBTCeAAJZVOKDBcABEe',
    chances: [1, 0, 0, 1, 100, 0, 0, 0, 0],
    why: 'It pays for the tenmoku bowl on your board. That is your fourth mended pot and brings the Clock Mender. You and Rook then both have 18, and you win with fewer pots.',
  },
  {
    code: '12sF-MAADCABBDXZCCALMEDRdPEDBbRBUDOOIZCAZBO',
    chances: [10, 7, 69, 9, 11, 26, 26, 12],
    why: 'The Ferry Keeper wants two whole celadon and one whole cobalt. You lack one celadon. This oxblood pays for the celadon jar without gold, so it stays whole.',
  },
  {
    code: '127F-MAACDBAUEDZREPUDAMOCYYBZXDJAVWMPDEeZIAE',
    chances: [0, 3, 0, 76, 0, 1],
    why: 'The Pickle Merchant wants two jars and two plates. You lack one jar, and this tenmoku pays for it. Rook lacks only one plate, so this is a race.',
  },
  {
    code: '13zqlMAACQDEBPSCAAdYOEADPBdOXCAPDdObKBPAfEPHXBCAdEaKRGAEDCeACGcdB',
    chances: [7, 13, 2, 12, 17, 20, 17, 17, 92, 14, 15, 15, 15, 15, 15, 14],
    why: 'You and Rook are level at 21, so one more renown decides it. This plate is worth nothing, but you can load it next turn, and the gold you get now mends it.',
  },
  {
    code: '13XQNMAABCDMBOCERAXBRONPDCTTSEPBTAOWSeDKCYVQREfRcMBCAEBAeZDNEcSZCaBBFD',
    chances: [0, 2, 0, 0, 100, 0, 0, 0, 0, 0],
    why: 'The shino pays for the shino bowl, the last shape the Toy Maker wants from you. The teapot worth 5 looks better, but then the Toy Maker goes to Wren.',
  },
];
