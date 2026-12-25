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
    code: '24F20LAAGBJdCEIEhigIPXIEGDiUvTJXQXiAkUHFChihggAYBEkjfFIWEiZIigUlHHsAliPtBlJBCJsZmEWiJfFGHvrjgndXgAfBgHmKmKws',
    chances: [40, 46, 43, 49, 49, 25, 24, 100, 48],
    why: 'It is worth 2, and so is the cobalt teapot in your reserve. Nobody can take the teapot from you, but Rook could make this vase next turn.',
  },
  {
    code: '23s10LAAHGFEDHBTCUWciVrImDfJhDDSfrBDXhgBAhhhJAAYhhfBmffBDKmffmlHxYXjhDhhjEAlmfBCftmUWIl',
    chances: [0, 0, 0, 1, 1, 1, 1, 1, 0, 1, 1, 1, 100, 1],
    why: 'Your fourth oxblood pot brings the Orchard Widow: 4 and 3 renown make 16. Wren can reach no more than 15.',
  },
  {
    code: '22oQNMAADFHIgAHRXhFJhdDgXxRriBDbgmJVtGimFHAmkBfgdgiPhFCok',
    chances: [0, 0, 0, 0, 95],
    why: 'It costs you nothing and saves you the one celadon you lack for the tenmoku teapot, worth 3. The celadon jar is empty, and your reserve is full.',
  },
  {
    code: '24210LAABdVIEHGTRVPHiBJCiRhZyGlAZzQCdrAFlDstEUrGIkJRggItCHfXfgZNHBfghJhhhJCEbtgJuLDeshggFuhALViYkjEKxZKrffFeFkfgFvvBBvBhiijDhhDDwwxlhlDwxxjifBvuxml',
    chances: [1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 100],
    why: 'Your fourth shino pot brings the Salt Doctor: 3 and 3 renown make 18. Wren has 18 too, but more pots, so you win.',
  },
  {
    code: '23qqlMAAJJGGECFfGShQgHfHCgrfFfCVCiHDbggCJmgegBrCbgjgbUiHdfJvfHfsffUfKfiGyvflfieAxyUkkJtCleCuuuAiCvux',
    chances: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 0, 1, 2, 0, 86, 1, 0],
    why: 'Your third oxblood pot brings the Florist: 3 and 3 renown make 17. Rook could have had that visit next turn.',
  },
  {
    code: '23yQNMAAJCWAHJiXHAVDWRghflBgEgEAhETgfdhAkFOFhgIgfhIKhhKffKsemDmJTrkiDGCmBtitebZiZjj',
    chances: [0, 14, 15, 15, 1, 14, 9, 13, 14, 1, 7, 0, 5, 72],
    why: 'Your third tenmoku pot pleases both the Innkeeper and the Tea Teacher. One visits you now, the other after your next turn.',
  },
  {
    code: '24pbcLAAAVSGJGdCXHEhXDEBghhFYArhElEIMVRcggFlfXfFIfgGIiUkiJFDiiEudCCkrhmBhfBmeHDhhjliiElFlPwrnGhUgnofFEBJtejPAmssp',
    chances: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 100, 0],
    why: 'It is worth only 1, but your fourth tenmoku pot brings the Night Baker: 17 renown. Rook and Sable have 16.',
  },
  {
    code: '24SQNMAAAJEABHaEGOBdfbaICQffcgGgfEHYOUfZgfiAIFwRjQfICfffFOJfgftIEpDDmJRgGbkggfDfBjiCisgBrEsraCaaIUIjigigkjGxuzE',
    chances: [0, 0, 100, 2, 2],
    why: 'With 2 more tenmoku you can make the shino vase next turn, worth 4, and have 15. Sable can reach 15 as well, but has more pots.',
  },
  {
    code: '24GQNMAAHCSICGHHfFVFESBTRfOijHlNUaQZhhOmFFJJQmfCfFGdJfhffJEfFgJDJhhfjFjECfhfshGhhcDwjefrDrrelaBtCfIvH',
    chances: [29, 46, 51, 30, 51, 89, 56],
    why: 'It is worth 1, and it saves you the one celadon you lack for the oxblood plate in your reserve, worth 4. The celadon jar is empty.',
  },
  {
    code: '24JrlMAADHDBHCHFIIWbchEJiCVyRwgVgeDmDfZDFvMiEUFulmkgADBAXHCfrifLsADJyIevhhYnGhDbkDZJfllfMCCJnCiGvBhiojCyCDDpq',
    chances: [18, 63, 34, 61, 69, 100, 25],
    why: 'With 2 more shino you can make the cobalt jar in your reserve next turn. It is worth 4 and brings you to 17.',
  },
  {
    code: '24PQNMAAJAEHVABaUAEfCRhEcevIhtfgFOPdGiggWIJIIYgghggghCHUAfDHBBffffHhhhaxEAgghhfhfjIhgjglffAEAVripHWhlqpHX',
    chances: [49, 56, 56, 59, 48, 51, 100, 45],
    why: 'With 2 more shino you can make the cobalt teapot in your reserve next turn. It is worth 2 and brings you to 15.',
  },
  {
    code: '226QNMAAHHDBAhZIhhDXfJFaiiiFIigihDIigGgkgAZhboEagkmFAHorEaDxjmkrHaJ',
    chances: [1, 0, 0, 0, 0, 85, 0, 0],
    why: 'A fourth celadon pot would have brought Rook the Ferry Keeper, and 16 renown. Now you can make the oxblood plate in your reserve next turn, worth 4.',
  },
  {
    code: '231QNMAAIRFHABGFXVERYwgAyfBfDrASRfhhgfHWDFwJhlGBSfiBAihggggNhhDDkhfktYEbjjhDIhgohfsDxnXn',
    chances: [1, 0, 1, 0, 1, 100, 1, 2, 1, 1, 1],
    why: 'With 2 more tenmoku you can make the shino jar next turn, worth 5, and have 16. Wren can reach 16 as well, but has more pots.',
  },
  {
    code: '244bcLAADICWGAFTACGFRQfXihZJBCIjhhYyGXShCasJhCihAiihhiDENCaiirJffggfGfgHghhfhHggIfDjfbfArPmrkJzxwkbhjqbIiWNYl',
    chances: [0, 1, 0, 1, 1, 1, 1, 1, 0, 0, 1, 100],
    why: 'It is worth only 1, but your fourth oxblood pot brings the Orchard Widow: 17 renown. The tenmoku teapot would make 16, and Rook can reach that with fewer pots.',
  },
  {
    code: '22BrlMAAHJJFABgghHEVgkFBgEmmCIBlVEhCEUhhiiiXffhtUbifjhj',
    chances: [1, 1, 1, 1, 100, 1, 0, 1, 0, 1, 3, 0, 1],
    why: 'With 2 more cobalt you can make the celadon vase in your reserve next turn. With the Ferry Keeper that makes 15. Rook can reach 15 as well, but has more pots.',
  },
  {
    code: '22ZQNMAAEEFAfGEfiXIGihSWIfZbHvfifiHiDECvgmJCYhjICijrGGrVkkJGVygsoq',
    chances: [1, 3, 3, 1, 3, 1, 3, 3, 3, 3, 91, 2, 2, 2],
    why: 'With 2 more celadon you can make the oxblood plate next turn, worth 4, and have 15. Rook has 14, but no pot with renown in reach.',
  },
  {
    code: '24ybcLAAAEGEJFJYCfdAVGITiWggGEVShhhFBGJiiieJBkggSYjgjQEiIAhiYqDCrHFCDIfJgBgncgmGJrJsrXDwrWHpWIvuqFAi',
    chances: [87, 55, 47, 56, 56, 50, 35, 35, 33, 34, 30, 28, 25, 23, 43],
    why: 'These three are just what you lack for the oxblood plate in your reserve, worth 4. Next turn it brings you to 15.',
  },
  {
    code: '245QNMAAHBGEDTFEfTEGDIhgTgXShCEhAHiZIsOXgDaJXjRgGxJgiiiIgmifDIiffkffJHHkhdGhhrafHfmDoFeDDsg',
    chances: [3, 3, 3, 6, 6, 3, 1, 65, 3, 2, 2, 4, 3],
    why: 'Rook needed it for the Soup Vendor. Now you are one celadon pot away from that visit, and the plate in your reserve is one.',
  },
  {
    code: '24z10LAAHHDGCCCBFFeRUURggggIhBBWGWfSIfHghhWCDGKhayltJmCGtTrjlhJFdIhiDDQfrlFRXkmFEDkCrAYmbtMNBqjNiGAiiimfpf',
    chances: [28, 53, 28, 28, 28, 48, 28, 27, 27, 28, 21, 28, 15, 22, 13, 100, 70, 61, 16, 12],
    why: 'Your third shino pot brings the Pickle Merchant: 1 and 3 renown make 15. The round is over before Sable plays again.',
  },
  {
    code: '238qlMAAIACAHdhTDGFDXfligQfBCSVVHWsgldEErIhDlGFZkgGIYhshfYJHIfHjkkJAitGFdsgE',
    chances: [1, 1, 1, 1, 1, 1, 1, 1, 1, 85, 1, 1, 1, 1, 1, 0, 0, 0, 0, 1],
    why: 'Wren could make it next turn. It is worth 5, and Wren would have 15.',
  },
  {
    code: '24U20LAAWJCcUCGUCQCCAEfBIvhHdgDfGvHiErXJeJggHfBfhHkaiEugEEhJhghhlgDgbTZBBgBwJjiifDIitIYigilJilqsaExFJrnGcY',
    chances: [10, 23, 23, 20, 20, 10, 14, 56, 24, 16, 11],
    why: 'It has no renown of its own, but your third oxblood pot brings the Florist. Sable needs only one more pot for that visit.',
  },
  {
    code: '24a20LAAbZIAEIHFJFVGbQiiCuYGAahFfgDdFBClRIwgERgIxggFgAifPJJgffglfgfLGlFDDubaffDpHfsJisAgHwVgjtkhGdPjgCGvfIkHzxz',
    chances: [1, 0, 1, 1, 1, 1, 1, 1, 0, 1, 1, 1, 88, 1, 1, 1, 1, 1, 0],
    why: 'Rook could make it next turn. It is worth 4, and a fourth shino pot would bring Rook the Bell Tuner too.',
  },
  {
    code: '22BQNMAAEGIFBERRhgHOlIrmGGIdaFffbiffiFiWjiFjUkGtjHhYnEEjmrE',
    chances: [57, 53, 52, 43, 95, 44, 21, 21, 15, 7, 3, 7, 7, 7, 7, 6, 6, 7, 6, 14, 30, 14, 13, 7, 9, 18],
    why: 'Rook lacks 1 shino for the cobalt jar, worth 4, and would have 15. You take the last one, and with the oxblood you can make the tenmoku vase.',
  },
  {
    code: '23LrlMAABEEGACHTdhISUiUfIgFgFIfhTfihhAhHgWgCEYhgjGmaiBBhsklHBmhBBhgFbggiGnjlgEiDlJtor',
    chances: [7, 11, 12, 11, 12, 12, 12, 12, 14, 15, 14, 14, 9, 77, 9, 9, 11, 13, 13, 7, 7, 7, 6],
    why: 'Rook could make it next turn. It is worth 4, and Rook would have 16.',
  },
  {
    code: '23xbcLAAFBJDEDHefbdHiHydQsFXCfhHDBdffWufHfbjfJAJjfCHmglHHuYLfCifhMfBBKfgDKfgrfiQCftirCsZjVA',
    chances: [10, 10, 10, 10, 10, 10, 10, 10, 11, 95, 19, 15, 15, 10, 10, 20, 2, 7, 4, 7, 1, 17, 17, 2, 8],
    why: 'Wren could make it next turn. It is worth 4, and a fourth tenmoku pot would bring the Night Baker too: 15 renown.',
  },
  {
    code: '234QNMAACVAEaBiRDTCgBEfitECUCOhggBDgATiiiICbZggcgitBbgiiiiimoihGkACCoiEFtqIShskjgk',
    chances: [13, 13, 33, 14, 25, 21, 14, 37, 32, 22, 16, 12, 100, 3, 18, 9, 18, 28, 8, 9, 21],
    why: 'With 2 more shino you can make the cobalt plate in your reserve next turn. It is worth 5 and brings you to 15.',
  },
  {
    code: '23CQNMAAEGEAEBIgEQUcfFfhEDURdIglFsEfGEfgYHEgfhhBCKrghgIkmkGgfJIbfflrICRhIsZbWsrFgIxtfmk',
    chances: [8, 56, 13, 6, 6, 12, 7, 7, 13, 6, 56, 13, 5, 5, 5, 5, 4, 5, 5, 72, 6, 7, 7, 6, 7, 7, 6, 6, 100, 6, 73],
    why: 'Every shino pot you can make brings the Pickle Merchant, but only the vase has renown of its own: 17 in all. Wren can reach 16, with fewer pots.',
  },
  {
    code: '22GbcLAAABHAFJfgHAdfgGfhCIDWhhCglgiDGhBhhhihiAfagslYfoArrB',
    chances: [0, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 86, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    why: "Rook could make this one next turn and have 16. The other cobalt vase, which brings you to 15, is out of Rook's reach and can wait.",
  },
  {
    code: '22NQNMAAGDJHfIhhADGgDgfFbWfGIgiEikJIcrsGffAbkVhdFtqdXmAthHpsGaa',
    chances: [1, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 100, 1, 1, 1, 1, 0, 0, 0],
    why: 'Rook could make it next turn and have 16. In your reserve it is safe, and the gold is the dab you lack: next turn it brings 4 renown and the Ferry Keeper.',
  },
  {
    code: '24C20LAACXFDFFTIfcgdGBESHfJiTGZGrHZWJgggiFFAihfgGUfCWAHhhhiGGgEgmgGwmCJfDffihisNDbihffiGibhrkgfjBjlXmGyEtsnFN',
    chances: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 74, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0],
    why: 'Rook could make it next turn. It is worth 5, and Rook would have 16.',
  },
  {
    code: '22qbcLAAACJBBJURiiHffAJUiriGUgHhfEhGFggagalsfDfmkFXZCrmZrBjt',
    chances: [1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1, 0, 2, 0, 1, 1, 1, 1, 2, 2, 0, 1, 1, 59, 1, 1, 1],
    why: 'Your third celadon pot brings the Florist. Rook has 14 and needed only this vase, worth 1, to reach 15.',
  },
  {
    code: '23AF-MAAQFDFHFAGVWRHWgihAEKghDAdrRgbrBlDhJdgFgZgfigEEhdjifkiDvIhkrJJHhfjjjAmfk',
    chances: [73, 75, 38, 98, 29, 42, 33, 42],
    why: 'Next turn you can make the tenmoku bowl, worth 4, or the oxblood jar or the shino plate, worth 3 each. The others cannot take all three from you.',
  },
  {
    code: '22-qlMAAJDIFiHGTIZvhmDRhIcrVBlFDfiPZiIXtFDhetiQJGkHvCmIfrFefhIfrC',
    chances: [2, 0, 0, 3, 3, 2, 3, 3, 2, 2, 2, 2, 66, 0, 3, 2, 2, 1, 1, 1, 5, 1, 1],
    why: 'Rook could make this one next turn. It is worth 4, and Rook would have 17.',
  },
  {
    code: '22QrlMAAEHGDBTgIFgigIGSrhhhEhDEkGIhhhfhFrllJIIfmgjCZZhphXlpY',
    chances: [0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 55, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    why: 'A shino bowl would bring you to 15 at once, but then Rook makes this one, worth 5, and has 15 with fewer pots. Your bowl can wait a turn.',
  },
  {
    code: '22TrlMAAFGHJBEcchrJhhJGVhllECDigGIrhiiigBmYBhgGamrDeqVksIaaf',
    chances: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 95, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    why: 'You could reach 15 at once, but with this plate and the Ferry Keeper Rook would answer with 16. You have two pots worth 2 in reach, so you can wait a turn.',
  },
  {
    code: '22ebcLAAFIEHgJGfDQcHYihdgMdiFerCghGhfAlfffflfGhhffBlskbEisib',
    chances: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 46, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 1, 1, 0],
    why: 'Rook could make it next turn. It is worth 4, and Rook would have 15.',
  },
  {
    code: '22o10LAAABFIBgfCJggEDShIFggQfDhhArhchhihDlfmfmF',
    chances: [31, 23, 26, 26, 25, 26, 25, 28, 27, 32, 27, 26, 25, 81, 25, 27, 29, 25, 24],
    why: 'Rook could make it next turn. It is worth 5, as much as any pot in the game.',
  },
  {
    code: '23TbcLAADHGIGCSDficFIfIfDgUhffHFAcYhfdBJThshfVhgrGbCHDhhrggEZgjZsrlmEBCkJklHvuffhfmfb',
    chances: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 53, 0],
    why: 'The tenmoku teapot would bring you to 15 now, but then Wren makes this plate and has 15 with fewer pots. The teapot can wait a turn.',
  },
  {
    code: '22S20LAABCFFicHhEDWriHBiiBDifChhfLAiiDggggXgBffGraajkroNjQb',
    chances: [1, 1, 1, 2, 2, 2, 0, 2, 2, 2, 1, 2, 1, 2, 2, 77, 2, 0, 1, 2, 0, 1, 1, 0, 1, 1, 1, 1, 1, 2],
    why: 'Rook could make it next turn. It is worth 4, and Rook would have 16.',
  },
  {
    code: '24bQNMAAIJHIJIEDhEYQURYGAgDvVwDCiihTgAESAhTjBJRBXXsfiffiGBJFDviihhkimADiBkAfABfHffhhtEiiDfmmrEDskgfkkLCkZgjaBki',
    chances: [19, 28, 20, 21, 20, 18, 20, 17, 18, 23, 6, 17, 18, 22, 23, 12, 60, 18, 17, 16, 21],
    why: 'It is your fourth shino pot. One more cobalt pot, and the Bell Tuner visits you: the cobalt teapot is in reach next turn.',
  },
];
