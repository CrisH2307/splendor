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
| None | 32.2% | 51.5% |
| Never makes earthenware | 1.2% | 13.7% |
| Never pays with gold | 2.2% | 40.9% |
| Makes a pot whenever it can | 5.7% | 51.7% |
| Never makes stoneware | 10.6% | 33.8% |
| Takes two alike whenever it can | 13.2% | 28.4% |
| Never reserves | 13.3% | 55.3% |
| Never makes porcelain | 13.4% | 47.3% |
| Reserves whenever it can | 17.0% | 29.7% |
| Does not see the collectors | 17.6% | - |
| Makes only pots with 3 renown or more | 19.2% | 32.7% |
| Does not see what rivals hold | 23.4% | - |
| Makes only pots with 2 renown or more | 23.6% | 35.6% |
| Makes only pots with renown | 26.5% | 32.8% |
| Never takes two alike | 29.7% | 58.4% |

Who makes only some pots does so as long as three more dabs fit on the bench. Each number comes from 900 games
of the master or 1,500 of the beginner, and 95 times out of 100 the truth is about 3 points away or less.
Two rows have no number because the beginner never looks at collectors or rivals.

## What helps everybody

**Start with earthenware.** These small pots bring hardly any renown, but every one makes its glaze cheaper for
the rest of the game. A master makes 9 of them and 4 bigger ones. Without earthenware a master wins 1 game
in 100 and not 32, and the beginner 14 and not 52.

**Do not wait for renown.** Leaving out the pots that bring none looks clever. It costs the beginner a third of
the wins, and a master between a fifth and two fifths.

**Take three different dabs.** Two alike is one dab less. A beginner who takes two alike whenever it can wins 28
games in 100 and not 52. One who never does it even wins 58. Masters do it about once in five games.

**Do not skip stoneware.** Without it the beginner wins 34 games in 100, and a master 11.

## What helps only when you know why

**Reserving.** Masters reserve 4 sketches in a game. Without that they win 13 games in 100 and not 32. So should a
beginner reserve more? No. When the beginner never reserves, it wins as often as before (55), and when it
reserves whenever it can, it wins 30. A reserved sketch costs a turn. It pays when you know what the gold is for,
or whom you keep from a pot.

**Not making a pot.** The beginner makes every pot it can pay for, and that is fine. A master who does so
wins 6 games in 100. It ends with 17 pots, but with only 9 renown, because the dabs went into small ones.

**Porcelain.** The beginner hardly misses it (47 without). A master without it wins 13.

That is why the game never says "reserve more". It shows you single turns on which it is right, and says why.
Copying what strong players do most is not the way to become one.

## What each rival does

| For one potter at a table for three | Apprentice | Journeyman | Master |
|---|---|---|---|
| Turns | 30.4 | 27.5 | 27.0 |
| Times dabs were taken | 11.7 | 10.4 | 10.1 |
| Two alike | 1.1 | 0.6 | 0.2 |
| Sketches reserved | 4.7 | 4.5 | 4.2 |
| Dabs given back | 2.7 | 1.5 | 0.8 |
| Pots of earthenware | 10.4 | 9.0 | 8.6 |
| Pots of stoneware | 3.0 | 3.0 | 3.2 |
| Pots of porcelain | 0.6 | 0.7 | 0.9 |
| Pots paid with gold | 2.8 | 3.1 | 3.1 |
| Visits | 0.7 | 0.6 | 0.8 |
| Renown at the end | 10.7 | 10.9 | 12.5 |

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
