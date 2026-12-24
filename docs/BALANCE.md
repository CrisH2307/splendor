# Balance

Goldseam was tuned by measuring. The trained network plays every seat, a tool counts what happens in
thousands of games, and a rule only stays if the numbers get better.

```bash
node tools/balance.ts --seats 2 --games 10000
```

The sign ± always means half of a 95 percent interval.

## The finished game

| | 2 potters | 3 potters | 4 potters |
|---|---|---|---|
| Games measured | 10,000 | 10,000 | 10,000 |
| Games that never ended | 0 | 0 | 0 |
| Wins by seat, in turn order | 53.6, 46.4% | 34.2, 32.1, 33.7% | 22.2, 25.0, 25.9, 26.9% |
| ± | 1.0 | 0.9 | 0.8 |
| Turns per potter | 21.2 | 19.2 | 18.4 |
| Kiln openings | 4.8 | 4.5 | 4.6 |
| The leader halfway wins | 58% | 44% | 36% |
| The winner is ahead by | 5.7 renown | 4.1 | 3.6 |
| The winner's renown from pots, seams, collectors | 13.3, 3.1, 3.8 | 13.7, 3.1, 3.6 | 13.6, 3.0, 3.8 |

Glazes and forms are equal by design. Every price is turned through all five glazes, and inside a tier
every glaze meets every form. The games agree: each glaze and each form makes up 19.5 to 20.4 percent of
the winners' pots.

## What was wrong, and what fixed it

### The first seat won 72 percent of the games

The first draft paid one gold to whoever put the first pot into an empty kiln. That helped the potter who
moves first. Without the gold the seats came out at 50 and 50, so the bonus is gone.

### One early lead decided the game

With two potters the kiln first had four spots. When one of them got more pots out of the first opening,
that potter won almost four games out of five. Now the kiln has one spot more than there are potters, so
the pots never split evenly and the extra one goes back and forth.

| 2 potters, about 500 games each | First seat wins | Leader after the first opening wins |
|---|---|---|
| 4 spots, gold for the first pot | 72% | 80% |
| 4 spots | 50% | 79% |
| 5 spots | 57% | 65% |
| **3 spots** | **52%** | **56%** |

### Most turns went into glaze nobody needed

Glaze used to lie in five dishes of three random dabs. A dish rarely held what a potter needed, so most of
it went back to the bag. Now there is one jar per glaze, 15 dabs stand ready in total, and a turn empties
one jar. A jar nobody wants keeps growing until somebody does.

| 2 potters | Turns per potter | Turns spent gathering | Dabs given back in a game |
|---|---|---|---|
| Dishes (1,576 games) | 35.3 | 61% | 92 |
| **Jars** (702 games) | **22.5** | **42%** | **27** |

### Mending with gold had no price

Gold replaces any missing glaze, and a mended pot is worth one renown more. At first it also made its
glaze cheaper, like any other pot, so there was no reason not to mend. Now gold hides a glaze the potter
never had: the pot shines, but it teaches nothing. A bonus of two renown was tried as well. Then winners
got 8.5 renown from seams instead of 3.5, and collectors who want glazes were pleased in one game out of a
hundred at most.

### Later seats were behind

With three and four potters the first seat still won too often. Each potter now starts with one random
dab for every potter who goes before them.

| Wins by seat | 3 potters | 4 potters |
|---|---|---|
| No head start | 41, 35, 24% | 35, 26, 20, 19% |
| **One dab per seat** | **36, 31, 33%** | **24, 24, 25, 27%** |

### The network found a way to play badly for everyone

Potters used to take a whole jar and give back what did not fit. After more training the network had
learned to take jar after jar and throw most of it away: 237 dabs went back in a game, and 68 of 1,200
games never ended. Collectors who want mended pots were also too easy to please while a potter waited. Now
those collectors want one mended pot more, a potter takes only what fits on the bench, and the rest stays
in the jar.

| 2 potters | Turns per potter | Turns spent gathering | Kiln openings |
|---|---|---|---|
| Give back the rest (1,200 games) | 37.3 | 81% | 2.9 |
| The same, with stricter collectors (600 games) | 26.4 | 64% | 3.1 |
| **Take only what fits** (600 games) | **23.6** | **48%** | **5.4** |

This is the best reason to test rules with a player that learns: it looks for the loopholes.

### Prices that felt right were wrong

The pull of a price is how often it is loaded for every 100 turns it lies on the table. By hand, prices
missed the pull they should have by 52 percent. `tools/forge.ts` plays the deck, learns from all rounds so
far what makes a price attractive, and swaps the prices that stand out. After 40 rounds the miss was about
20 percent. In the finished game every price is loaded 1.7 to 4.8 times per 100 turns.

### Some collectors never came

Collectors who want glazes were pleased in 10 to 19 percent of the games, and the Clock Mender in 76 to 89
percent. Glaze wishes became smaller and mended pots harder. With two potters the glaze collectors now
come in 45 to 48 percent of the games and the Clock Mender in 52.

## How far to trust this

- The player behind the numbers is strong but not perfect. People may find plans it never tried.
- When it says that a seat wins with 75 percent, that seat wins 75 percent of the time with two potters and
  77 with four. More of this is in [AI.md](AI.md).
- The tests of the kiln size and of the head start used one network for all variants. For every other
  comparison a new network was trained on each set of rules.
- The seats are close, not equal. With two potters the first seat wins 54 games out of 100. With four it
  wins 22, and the last seat 27.
