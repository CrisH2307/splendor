# Playing well

What wins a game of Goldseam? To find out, one player gets a habit, such as never reserving a sketch, and plays
hundreds of games against rivals without it. The games it no longer wins are the price of the habit.

```bash
node tools/habits.ts
```

```bash
node tools/habits.ts --simple
```

## What a habit costs

Every habit was tried twice at a table for three: once by a master, and once by a beginner. The other two
potters never have it.

- The master is the third of the [four rivals](AI.md#the-four-rivals) and meets two other masters. An even
  share would be 33 percent.
- The beginner follows two simple rules: make the best pot you can pay for, and if there is none, take dabs for
  the closest good one. It meets two apprentices. These are also the rivals of your first game.

<img src="pictures/habits.svg" alt="Games won out of 100 with each of fourteen habits, by a master among masters and by a beginner among apprentices.">

| Habit | A master wins | A beginner wins |
|---|---|---|
| None | 32.2% | 57.2% |
| Never makes earthenware | 1.2% | 12.7% |
| Never pays with gold | 2.2% | 37.5% |
| Makes a pot whenever it can | 5.7% | 54.2% |
| Never makes stoneware | 10.6% | 40.5% |
| Takes two alike whenever it can | 13.2% | 43.8% |
| Never reserves | 13.3% | 57.3% |
| Never makes porcelain | 13.4% | 52.1% |
| Reserves whenever it can | 17.0% | 45.1% |
| Does not see the collectors | 17.6% | - |
| Makes only pots with 3 renown or more | 19.2% | 25.3% |
| Does not see what rivals hold | 23.4% | - |
| Makes only pots with 2 renown or more | 23.6% | 29.1% |
| Makes only pots with renown | 26.5% | 30.1% |
| Never takes two alike | 29.7% | 63.8% |

Who makes only some pots does so as long as there is room for three more dabs. Each number comes from 900 games
of the master or 1,500 of the beginner, and 95 times out of 100 the truth is about 3 points away or less.
Two rows have no number because the beginner never looks at collectors or rivals.

## What helps everybody

**Start with earthenware.** These small pots bring hardly any renown, but every one makes its glaze cheaper for
the rest of the game. A master makes 9 of them and 4 bigger ones. Without earthenware a master wins 1 game
in 100 and not 32, and the beginner 13 and not 57.

**Do not wait for renown.** Leaving out the pots that bring none looks clever. It costs the beginner half of
the wins, and a master between a fifth and two fifths.

**Take three different dabs.** Two alike is one dab less. A beginner who takes two alike whenever it can wins 44
games in 100 and not 57. One who never does it even wins 64. Masters do it about once in five games.

**Do not skip stoneware.** Without it the beginner wins 41 games in 100, and a master 11.

## What helps only when you know why

**Reserving.** Masters reserve 4 sketches in a game. Without that they win 13 games in 100 and not 32. So should a
beginner reserve more? No. When the beginner never reserves, it wins as often as before (57), and when it
reserves whenever it can, it wins 45. A reserved sketch costs a turn. It pays when you know what the gold is for,
or whom you keep from a pot.

**Not making a pot.** The beginner makes every pot it can pay for, and that is fine. A master who does so
wins 6 games in 100. It ends with 17 pots, but with only 9 renown, because the dabs went into small ones.

**Porcelain.** The beginner hardly misses it (52 without). A master without it wins 13.

That is why the game never says "reserve more". It shows you single turns on which it is right, and says why.
Copying what strong players do most is not the way to become one.

## What each rival does

| For one potter at a table for three | Apprentice | Journeyman | Master |
|---|---|---|---|
| Turns | 31.5 | 28.7 | 27.0 |
| Times dabs were taken | 12.8 | 11.1 | 10.1 |
| Two alike | 1.2 | 0.8 | 0.2 |
| Sketches reserved | 3.9 | 3.9 | 4.2 |
| Dabs given back | 4.0 | 1.8 | 0.8 |
| Pots of earthenware | 11.0 | 10.1 | 8.6 |
| Pots of stoneware | 3.2 | 3.0 | 3.2 |
| Pots of porcelain | 0.5 | 0.6 | 0.9 |
| Pots paid with gold | 3.0 | 3.0 | 3.1 |
| Visits | 0.8 | 0.8 | 0.8 |
| Renown at the end | 11.1 | 10.9 | 12.5 |

Each level plays against its own kind. Stronger rivals need fewer turns, take two alike less often, give back
less, and make fewer small pots and more of porcelain.

## Where the game uses this

- The help has four lines about playing well. All four are measured here.
- After a lost game the coach tells you when you took two alike three times or more, or made fewer than four
  pots of earthenware. Masters hardly ever do either.

## How far to trust this

- A habit only limits the move that is being chosen. When the master looks ahead, it still believes that it
  could do everything later. Somebody who plans around a habit may lose less.
- The master learned the game from itself. People may find plans that it never tried.
- The beginner is a set of rules and not a person.
