# Playing well

What wins a game of Goldseam? To find out, one player gets a habit, such as never pinning a sketch, and plays
thousands of games against rivals without it. The games it no longer wins are the price of the habit.

```bash
node tools/habits.ts
```

## What a habit costs

Every habit was tried twice at a table for three: once by a master, and once by a beginner. The other two
potters never have it.

- The master is the third of the [four rivals](AI.md#the-four-rivals) and meets two other masters. An even
  share would be 33 percent.
- The beginner follows two simple rules: load the best pot you can pay for, and if there is none, gather for
  the closest good one. It meets two apprentices. These are also the rivals of your first game.

<img src="pictures/habits.svg" alt="Games won out of 100 with each of twelve habits, by a master among masters and by a beginner among apprentices.">

| Habit | A master wins | A beginner wins |
|---|---|---|
| None | 33.9% | 63.0% |
| Never pays with gold | 3.0% | 60.0% |
| Loads a pot whenever it can | 3.2% | as always |
| Never makes porcelain | 4.3% | 45.6% |
| Never pins a sketch | 12.1% | 63.5% |
| Leaves the opening of the kiln to others | 13.9% | 52.9% |
| Always takes the most glaze | 14.5% | 42.1% |
| Does not see the collectors | 19.3% | - |
| Pins whenever it can | 21.5% | 32.0% |
| Does not see what the rivals hold | 21.8% | - |
| Opens the kiln whenever it can | 22.1% | as always |
| Loads only pots with 3 renown or more | 23.6% | 73.3% |
| Loads only pots with 2 renown or more | 27.0% | 74.7% |
| Never mends earthenware | 29.2% | 65.6% |
| Loads only pots with renown | 30.3% | 73.5% |

Who loads only some pots does so as long as three more dabs fit on the bench. Each number comes from 2,100
games of the master or 3,000 of the beginner, and 95 times out of 100 the truth is less than 2 points away.
Two rows have no number because the beginner never looks at collectors or rivals.

## What helps everybody

**Save for a bigger pot.** The most natural thing is to load a pot as soon as you can pay for it, and hardly
anything costs more: a master who does so wins 3 games out of 100 and not 34. The beginner always does it.
When it stops loading pots without renown, it wins 74 games out of 100 and not 63. The masters load such a pot
in one case out of four in their first three turns, and later in one out of nine.

**Do not leave the opening to the others.** Whoever fills the last spot decides when all pots come home. Never
doing it costs a master 59 percent of the wins, and the beginner 16. Doing it at every chance is not right
either: that costs a master 35 percent.

**Take the glaze you need.** The fullest jar looks like a bargain. Taking it every time costs a master 57
percent of the wins, and the beginner 33.

## What helps only when you know why

Masters pin 4 sketches in a game and mend 3 pots with gold, and without that they are lost. So should a
beginner pin more? No. When the beginner never pins, it wins as often as before, and without gold it wins 3
games in 100 fewer. When it pins whenever it can, it wins half as often. A pin costs a turn. It pays when you
know what the gold is for, or whom you keep from a pot.

That is why the game never says "pin more". It shows you single pins that are worth their turn, and says why.
Copying what strong players do most is not the way to become one.

## What each rival does

| For one potter at a table for three | Apprentice | Journeyman | Master |
|---|---|---|---|
| Turns | 25.3 | 20.7 | 19.8 |
| Times glaze was taken | 12.5 | 9.9 | 9.3 |
| Dabs each time | 3.1 | 3.6 | 3.9 |
| Sketches pinned | 4.6 | 4.5 | 4.3 |
| Pots | 7.9 | 6.3 | 6.2 |
| Mended pots | 2.9 | 3.0 | 2.8 |
| Pots of porcelain | 0.8 | 1.2 | 1.8 |
| Openings of the kiln | 2.0 | 1.6 | 1.5 |
| Visits | 1.0 | 0.7 | 0.8 |
| Renown at the end | 13.9 | 14.6 | 17.5 |

Stronger rivals make fewer pots, and more of them are porcelain. They take glaze less often, and more of it.

## With two and four potters

| Habit of a master | 2 potters | 3 potters | 4 potters |
|---|---|---|---|
| None | 51.6% | 33.9% | 24.8% |
| Never pays with gold | 12.3% | 3.0% | 2.5% |
| Loads a pot whenever it can | 3.9% | 3.2% | 2.7% |
| Never makes porcelain | 14.2% | 4.3% | 2.2% |
| Never pins a sketch | 18.1% | 12.1% | 6.9% |
| Leaves the opening of the kiln to others | 17.5% | 13.9% | 12.1% |
| Always takes the most glaze | 20.4% | 14.5% | 10.7% |
| Does not see the collectors | 28.4% | 19.3% | 13.3% |
| Pins whenever it can | 17.3% | 21.5% | 15.7% |
| Does not see what the rivals hold | 21.0% | 21.8% | 21.1% |
| Opens the kiln whenever it can | 33.8% | 22.1% | 21.2% |
| Loads only pots with 3 renown or more | 37.8% | 23.6% | 18.7% |
| Loads only pots with 2 renown or more | 41.0% | 27.0% | 21.4% |
| Never mends earthenware | 46.2% | 29.2% | 19.4% |
| Loads only pots with renown | 40.9% | 30.3% | 22.3% |

These are 1,000 games for each number with two and with four potters, good to 3 points. The order changes
little. What changes is how much it matters to look at the others. Who does not see what the rivals hold loses
59 percent of the wins against one rival, 36 against two and 15 against three.

For the beginner it is the same story. Waiting for pots with renown lifts it from 66 to 78 wins in 100 against
one apprentice, and from 63 to 73 against three. Never pinning changes nothing worth naming (65 and 61).

## Where the game uses this

- The help has four lines about playing well. All four are measured here.
- In your first game a tip tells you to save, when all you can pay for is a pot without renown.
- After a lost game the coach tells you when you loaded a pot at more than four out of five chances, or made
  no porcelain. Of 1,000 lost games of masters, 2 show the first and 93 the second.

## How far to trust this

- A habit only limits the move that is being chosen. When the master looks ahead, it still believes that it
  could do everything later. Somebody who plans around a habit may lose less.
- The master learned the game from itself. People may find plans that it never tried.
- The beginner is a set of rules and not a person.
