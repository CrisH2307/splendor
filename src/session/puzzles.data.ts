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
    code: '14hQNMAADECAPBVEOVDWIBECAQNVSAVECRDVeAaBHZQZEABJfPPVOQVPCVDEAAfPEAFbVBABEgEDDDBUVAcDBV',
    chances: [0, 0, 66, 0, 0, 1],
    why: 'Once the kiln counts, you and Rook both have 17. This jar holds exactly the six oxblood that the vase worth 5 on the hillside needs, so you can load it next turn.',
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
    code: '145rlMAAPQACEDBEAKRRSIPQBACDDEVVbdAPCBUEQDZeOHPABdDQeKZPLAEABDHdASZOVdCCEFXDgCUcAR',
    chances: [3, 95, 5, 3, 0, 0, 0, 0],
    why: 'Rook needs six cobalt for the shino jar worth 5. Your bench has room for all seven, and the new glaze that is poured then comes in all five colours.',
  },
  {
    code: '14fF-MAAEPBABDEKOCDAOWZEPBNVeYCPLDZPBEFBAVIWBPEDUAAWCcZCfPAVE',
    chances: [37, 76, 41, 47, 42, 38, 46, 33, 50],
    why: 'Five cobalt and your gold are enough for the cobalt bowl worth 5 on your board. Nobody else can load a pinned sketch, so it waits for you.',
  },
  {
    code: '12520LAACEBDTSAETCOTYQNCNRAADQWcBQCEZBDWUCEYac',
    chances: [0, 100, 0, 0, 0, 0, 0, 0],
    why: "Once the kiln counts, Rook leads with 19 to 16. But Rook's bench is empty and cannot fill the last spot yet. With four cobalt you load the celadon jar next turn and win with 20.",
  },
  {
    code: '14HccLAAEDABPAEMOBRQCSPZeCEDAEYeNYBQeKCGBEREQUGUBCDAPXRBCDOAfRCeBRdHLWLDAZRCBRACEEDeeAAB',
    chances: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 70, 0, 0],
    why: "Once the kiln counts, you lead with 21. But Rook can load this teapot worth 5 right now and end the game ahead of you. On your board it is out of Rook's reach.",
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
    why: "The pot is worth nothing, but it opens the kiln and is the whole tenmoku the Salt Doctor still wants. With that visit you have 15, past Rook's 13.",
  },
  {
    code: '12SbcLAABCNPEDAZZQDBQUWECUPRAQTVD',
    chances: [31, 34, 22, 27, 12, 47, 73, 26],
    why: 'It opens the kiln, and it is your second vase. With your two jars it brings you the Florist and 3 renown, and you draw level with Rook at 7.',
  },
  {
    code: '14UbcLAACOADPBBEOAEVMDaBAWCVfAPLBESADWDcXCZEDaOAQCEREOeNeeJGJPAdCPYQfDLcQ',
    chances: [0, 0, 0, 0, 0, 4, 0, 100],
    why: 'It is worth only 1 with its gold seams, but it is your second teapot. With your two vases that brings the Innkeeper, 3 renown and the win at 19.',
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
    code: '14BF-MAAQKCQBEPBADEAZUXRRBIEDWUYLCECBRQEIOURUXAVCBeOSTHEEOUUSAVPVTCBDEEYffRBXUD',
    chances: [80, 58, 0, 0, 0, 56, 48],
    why: 'It is worth only 1, but it opens the kiln and is the whole cobalt the Archivist still wants from you. After any other pot those 4 renown go to Rook.',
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
    code: '14YG-MAAAEBQOGAQMODCEBZTBaADeDOUAEXLNVEVDGBALEWBbXCeADYOABXDCRBAeCZDCSASPB',
    chances: [36, 39, 37, 94, 36, 44, 36, 39, 19, 35, 36, 36, 43, 33, 35, 46, 12, 46],
    why: 'The pot is worth nothing, but it opens the kiln and is your second teapot. That brings the Innkeeper and 3 renown to you. After any other pot the visit goes to Sable.',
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
    why: 'These four shino and your gold pay for the oxblood teapot worth 4 on the hillside. Mended it is worth 5, and with your pots in the kiln that makes 18. Rook needs shino as well, and this is all there is.',
  },
  {
    code: '13GF-MAAECPDEBCONZAeOWACPGADPdVBOOeEBEACCWWUCBOYCVPBDQdeAEOfQCBeB',
    chances: [3, 4, 100, 0, 8, 8, 8, 8, 8, 7, 8, 7, 0, 7, 0, 0],
    why: 'The celadon jar worth 4 on your board needs four tenmoku, and your bench has room for exactly four. Next turn it fills the last spot and opens the kiln.',
  },
  {
    code: '14DG-MAADCAEANCMDORBBEOWZdBMCNOAEDeXMRQBYEDOAdIAVQEYIBRDeACdCPbNWfECLBACJEfDB',
    chances: [58, 55, 44, 44, 68, 49, 66, 67, 69, 42, 74, 99, 48, 49, 68, 69, 69, 64, 54, 64],
    why: 'It is the teapot the Toy Maker still wants from you. With its gold seams it is worth 1, the visit brings 3 more, and at the next opening you have 19.',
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
    code: '14_QNMAAEADOBMCFADXELcBYVOCOPDVECBUAcPPfAfVQTEBDEMQCdEDeADdOOWE',
    chances: [79, 12, 5, 3, 6],
    why: 'With this celadon you can load the shino vase worth 4 on your board next turn. With gold it is also your fourth mended pot, and that brings the Clock Mender.',
  },
  {
    code: '14NccLAABACODQPBCFPETDDYAXTBWCADBKVaOfEIXPUBAEXCUBFEUeReDKEDQAEMSeCaPQUOfABEC',
    chances: [5, 0, 69, 3, 1],
    why: 'With your gold it pays for the cobalt bowl worth 3 on your board next turn. Wren needs six tenmoku for a jar worth 5, and you leave only one of them.',
  },
  {
    code: '14DQNMAABQACCBDPOAPOEEATbUSCACQcBVALOOdDQBEAYXOVBADECAeZeOCEDeLSBMQBWEeVCBIUMADTCeSadOEBO',
    chances: [100, 0, 0, 0, 0, 0, 0],
    why: 'If Rook or Wren fill the last spot, Sable wins with 21, and Sable can load nothing yet. Next turn your tenmoku vase worth 5 fills it at 23 to 21.',
  },
  {
    code: '13VccLAADABPDVAECOSEBHWXBADRPCADdPTPLSBZECCOXTTDCOUEDQCdBdGRFCADARD',
    chances: [100, 50, 11, 12, 62, 60, 2, 62],
    why: 'The pot is worth nothing, but it is the whole shino the Night Baker still wants from you. That visit brings 3 renown, and Rook could load this plate next turn.',
  },
  {
    code: '14zQNMAAEOOPGDBCPBAEBCTXZWDBFCTDAEEVSVTBDSTddCEPQTRBCADECcLddOROBAQCOVdPEOEefCOBGW',
    chances: [0, 100, 0, 0, 0, 0, 0, 0, 0],
    why: 'Wren stands at 18 once the kiln counts, but Wren can load nothing yet. This cobalt pays for the cobalt jar worth 4, which opens the kiln with you on 21.',
  },
  {
    code: '14ZccLAADBBETQCDAEDaIYYBECEAbRGZDCdQOQNLGDZEBdPQdKAVRDVBLCEWBeVDEBD',
    chances: [13, 33, 38, 35, 18, 12, 72, 10, 23, 32, 26],
    why: 'It is worth 3, and it is the whole cobalt the Ferry Keeper still wants from you. When the kiln opens, that visit brings you 3 more.',
  },
  {
    code: '14QF-MAABCPAQDCAQZBOEQBDTAddOZPLAQEBUCACABacTePPDEOBbOCBARWQUOCEBeDSDOEAd',
    chances: [94, 31, 23, 23, 21, 15, 19, 15],
    why: 'Three celadon let you load a celadon vase next turn. That is your second vase, and with your two jars it brings you the Florist and 3 renown.',
  },
  {
    code: '149F-MAADCBQPDQEEACWRZYQBDABWEQCOUBDBQeVEADJWUCBEHYfDZEAdGDeQRUFBCBDQURWfAYAHgOKTB',
    chances: [3, 100, 2, 3, 4, 3, 3, 3, 2, 3, 4, 12, 12, 12, 12, 4, 13, 14, 13],
    why: 'At the next opening the Archivist lifts you to 17, but the Tea Teacher lifts Wren to 20. This tenmoku and your gold let you load the cobalt plate next turn, which adds 6, or the oxblood jar, which adds 4.',
  },
  {
    code: '14JG-MAAPOBAEDADPBcYCbPOUEDCPSABDOZWUCEDESDTDBdSSXCBVAPYDWOBYPPTCEbAAWDaCd',
    chances: [31, 44, 53, 18, 7, 0, 0, 0, 0, 0, 100, 0],
    why: 'It is worth only 2, but it is the jar and the third mended pot the Toy Maker still wants. That makes 20 for you, and if Rook gets there too, you have fewer pots.',
  },
  {
    code: '13grlMAABECABQECAUbdOQODDCbPNOBOEefDPKePELDCBABAeeCEQbQCK',
    chances: [3, 87, 0, 3, 5, 28, 2, 4, 24, 0],
    why: 'Rook needs two more cobalt for the oxblood teapot worth 4, which would also bring Rook the Innkeeper. Only two are in the jars, and your own teapot can wait a turn.',
  },
  {
    code: '13710LAABCQAEBVJCPMREeDQARDVCZKRBOUYAUGADfdOLBTCeAAJZVOKDBcABEe',
    chances: [1, 0, 0, 1, 100, 0, 0, 0, 0],
    why: 'It pays for the tenmoku bowl on your board. That is your fourth mended pot and brings the Clock Mender. Rook can get to 18 as well, but you win with fewer pots.',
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
    code: '14v20LAADEADCVRRMEBATQOVCDDEHSYTGCBDSdCXAOdHREPDCIBAAUPaTBCYDeUORMeEAPQceD',
    chances: [15, 16, 15, 0, 15, 15, 99, 0, 0, 0, 11, 0, 9, 17, 17, 16, 16, 16, 16],
    why: "Rook could load this vase next, and that would be Rook's second one. With two teapots it brings Rook the Innkeeper and 3 renown, enough to pass you.",
  },
  {
    code: '13zqlMAACQDEBPSCAAdYOEADPBdOXCAPDdObKBPAfEPHXBCAdEaKRGAEDCeACGcdB',
    chances: [7, 13, 2, 12, 17, 20, 17, 17, 92, 14, 15, 15, 15, 15, 15, 14],
    why: 'Once the kiln counts, you and Rook are level at 21, so one more renown decides it. This plate is worth nothing, but you can load it next turn, and the gold you get now mends it.',
  },
  {
    code: '13XQNMAABCDMBOCERAXBRONPDCTTSEPBTAOWSeDKCYVQREfRcMBCAEBAeZDNEcSZCaBBFD',
    chances: [0, 2, 0, 0, 100, 0, 0, 0, 0, 0],
    why: 'The shino pays for the shino bowl, the last shape the Toy Maker wants from you. The teapot worth 5 looks better, but then the Toy Maker goes to Wren.',
  },
];
