# The game in numbers

The rules and the prices are those of the board game. What they lead to can be counted. The trained network plays
every seat, and a tool counts what happens in 10,000 games for each number of potters.

```bash
node tools/balance.ts --seats 2 --games 10000
```

## A game

| | 2 potters | 3 potters | 4 potters |
|---|---|---|---|
| Wins by seat, in turn order | 52.5, 47.5% | 36.4, 33.5, 30.2% | 27.3, 25.2, 24.3, 23.1% |
| &plusmn;, half of a 95 percent interval | 1.0 | 0.9 | 0.8 |
| Games with a shared win | 1.0% | 1.6% | 1.7% |
| Turns per potter | 28.3 | 26.6 | 25.7 |
| The leader halfway wins | 53% | 34% | 27% |
| The lead changes | 1.4 times | 2.1 times | 2.5 times |
| The winner is ahead by | 5.6 renown | 4.3 renown | 3.7 renown |
| The winner's renown from pots and collectors | 12.8 and 3.1 | 11.8 and 4.0 | 12.0 and 3.9 |
| The winner's pots of earthenware, stoneware, porcelain | 9.0, 3.7, 1.3 | 9.0, 3.4, 1.2 | 8.2, 3.3, 1.2 |

**Going first helps.** With two potters the first one wins 53 games out of 100. With four the first one wins 27 and the last
one 23. That is so although the round is always played to its end and everybody gets the same number of turns.

**A lead halfway means little.** With two potters whoever is ahead in the middle of the game wins 53 times out of 100.

## What a turn is used for

| | 2 potters | 3 potters | 4 potters |
|---|---|---|---|
| Three different glazes | 36.9% | 35.5% | 38.0% |
| Two of one glaze | 0.8% | 1.1% | 2.4% |
| What is left in the jars | 0.4% | 0.9% | 0.4% |
| Reserving a sketch | 13.9% | 14.3% | 13.8% |
| Making a pot | 48.0% | 48.2% | 45.5% |

Nearly every second turn makes a pot. Two of one glaze are hardly ever taken: three dabs are more than two, and two need
a jar that holds four.

## Which sketches get made

Every price exists once in each glaze. The pull of a price is how many pots are made for every 100 turns that it lies
on the table.

| Clay | Renown | Dabs of each glaze | Pull, 2 potters | Pull, 4 potters | Made by the winner, 2 potters |
|---|---|---|---|---|---|
| Earthenware | 0 | 1, 1, 1, 1 | 20.4 | 18.9 | 52% |
| Earthenware | 0 | 2, 1, 1, 1 | 9.6 | 7.7 | 49% |
| Earthenware | 0 | 2, 2, 1 | 6.3 | 5.6 | 48% |
| Earthenware | 0 | 3, 1, 1 | 4.0 | 4.7 | 48% |
| Earthenware | 0 | 2, 1 | 17.9 | 18.4 | 53% |
| Earthenware | 0 | 2, 2 | 8.5 | 8.8 | 49% |
| Earthenware | 0 | 3 | 7.7 | 8.8 | 50% |
| Earthenware | 1 | 4 | 5.9 | 6.8 | 52% |
| Stoneware | 1 | 3, 3, 2 | 3.8 | 2.8 | 51% |
| Stoneware | 1 | 3, 2, 2 | 2.9 | 2.0 | 51% |
| Stoneware | 2 | 4, 2, 1 | 4.9 | 4.1 | 55% |
| Stoneware | 2 | 5, 3 | 2.2 | 1.9 | 55% |
| Stoneware | 2 | 5 | 3.4 | 4.1 | 54% |
| Stoneware | 3 | 6 | 2.0 | 2.5 | 57% |
| Porcelain | 3 | 5, 3, 3, 3 | 0.8 | 0.4 | 62% |
| Porcelain | 4 | 7 | 1.0 | 1.1 | 63% |
| Porcelain | 4 | 6, 3, 3 | 1.0 | 0.8 | 66% |
| Porcelain | 5 | 7, 3 | 0.8 | 0.8 | 70% |

Small pots are made most often. The sketch for one dab of each of four glazes has a pull of 20.4, although it brings no
renown. The big ones mostly stand with the winner: 70 out of 100 pots worth 5, where 50 would be an even share. Hardly
anybody pays fourteen dabs for 3 renown. That price has a pull of 0.8.

## Who comes to visit

Every collector brings 3 renown. Those who want three glazes ask for nine pots, and those who want two glazes for eight.
Still the first kind is pleased much more often. This is in how many games out of 100 somebody got their visit:

| | 2 potters | 3 potters | 4 potters |
|---|---|---|---|
| Collectors who want three pots of each of three glazes | 59 to 68 | 70 to 77 | 59 to 73 |
| Collectors who want four pots of each of two glazes | 24 to 32 | 31 to 46 | 25 to 44 |

## How far to trust this

- The player behind the numbers is strong but not perfect. People may find plans it never tried.
- It sometimes picks a move that is nearly as good as the best, as people do. Otherwise the same deal would always
  lead to the same game.
- When it says that a seat wins with 75 percent, that seat wins 75 percent of the time with two potters and
  78 with four. More of this is in [AI.md](AI.md).
