# How the rivals think

Goldseam has rivals of four strengths and a coach. They all share one small neural network that learned the
game by playing against itself. What it looks at was chosen by hand. What to make of it was not.

## The game as a problem

- 2 to 4 potters, and everybody wants to win alone.
- A turn offers 19 choices on average, and in 750 games never more than 41. A game for two takes about 58 turns.
- The table is open. Only the order of the decks is hidden, and the sketches somebody reserved unseen.

## The network

For every seat the network gets 45 numbers: renown, how much of each glaze is learned, what is on the bench,
how close each kind of sketch is, what the reserved ones still need, how near the collectors are and who else
is close to them. No number names a glaze or a sketch. They only say how well things fit together, so
whatever is learned about one glaze holds for all five.

One hidden layer of 40 units turns each row into a score. The same weights are used for every seat, and
the scores then compete in a softmax. The result is a chance to win for each seat, adding up to one. That
is why one network can play with two, three and four potters. It has 1,881 weights, 10 KB of text in the page.

## Learning

`tools/train.ts` uses temporal difference learning, as TD-Gammon did for backgammon [1]. After a game,
every position is pulled toward a mix of what the network thought one turn later and who really won.

- The mix is lambda = 0.75 and the optimiser is Adam. In 6 percent of the turns, one of the six best moves is
  picked at random.
- All threads change one shared set of weights without locks [2]. The paper proves this for sparse
  updates. Here they are not sparse, but the steps are tiny and it works.
- Two seats are played as often as three and four together.

The network in the game took 30 minutes of training on five threads, 247,000 games in all. The last 8 minutes went in
half as big steps.

## Searching

The two strongest rivals and the coach look further ahead with Monte Carlo tree search. Four choices
make it fit this game.

1. **Every round deals again.** Each round first shuffles all that this potter cannot know: the decks, and the
   sketches others reserved unseen. The tree remembers moves instead of positions. So it learns what is good on
   average and never what lies on top of a deck. This is called open loop search [3].
2. **A move is named by what it takes.** "Reserve the cobalt vase" stays the same move when another deal puts
   the vase in another place.
3. **No random playouts.** The network judges a new position after the best reply it can see.
4. **Everybody wants their own win.** The tree passes up one chance per seat, and each seat picks what is
   best for itself, as in max^n [4].

Which move to look at next follows the PUCT rule [5], with the constant 1.1 from KataGo [6]. The network's
own guess is the pull: a move that seems 5 points worse than another gets about a third of the attention.

## The four rivals

| Rival | Thinks | On purpose |
|---|---|---|
| Apprentice | one turn ahead | makes big mistakes |
| Journeyman | one turn ahead | makes small mistakes |
| Master | 24 rounds of search | plays its best |
| Elder | up to 3,000 rounds or 1.5 seconds | plays its best |

A mistake is a little noise on every move's value, so a weak rival picks a slightly worse move often and
an awful one almost never. All reservations share the same noise. At the start half of all legal moves reserve a
sketch, and an apprentice who misjudged each of them alone did so in 45 percent of its first four turns. Hardly any
gold was left for the others. Now it is about 20 percent, as with a master. The size of the noise and the number of
rounds were set by letting the levels play each other until every step was about as high as the last.

| Match, 2 seats | Wins | Games |
|---|---|---|
| Elder against Master | 93.3% ± 6.3 | 60 |
| Master against Journeyman | 91.7% ± 2.4 | 500 |
| Journeyman against Apprentice | 90.4% ± 2.0 | 800 |
| The bare network against a simple rule-based player | 99.8% ± 0.5 | 402 |
| The same with 4 seats, where an even share is 25% | 96.0% ± 1.9 | 400 |
| That simple player against random moves | 99.5% ± 0.7 | 400 |

Every deal is played once from each seat, so luck of the deal and of the seat cancels out.

```bash
node tools/arena.ts elder master --games 200
```

## Rivals that fit you

A game is worth playing when you can win it and can lose it. So the rivals of a quick game stand on a ladder
with eight rungs, from one apprentice up to two elders. After a win the next ones come, after a loss the ones
before. This is the up and down method, first used to test explosives [11]. One step up and one step down
settle where both happen equally often [12], so nobody has to be asked how good they are.

To see whether it works, players of known strength climbed the ladder fifty times, 30 games each. The simple player
of the last table makes the best pot it can and otherwise takes dabs for the closest one, as somebody might who has
just read the rules.

| Player | Wins against two journeymen | Wins on the ladder, after ten games |
|---|---|---|
| Journeyman | 33%, an even share | 50.2% ± 3.1 |
| The simple player | 8.5% ± 2.2 | 46.4% ± 3.1 |
| Apprentice | 4.1% ± 1.6 | 37.9% ± 3.0 |

The first column is what fixed rivals would give. An apprentice stays below one half because nobody weaker waits at
the bottom.

```bash
node tools/ladder.ts simple journeyman
```

## Can its chances be trusted?

The win chart after a game and the coach both show chances, so they have to mean something. In 10,000 games
for two, and as many for four, every chance the network gave was compared with what happened.

| It said, 2 seats | It came true | It said, 4 seats | It came true |
|---|---|---|---|
| 3.2% | 2.7% | 4.1% | 2.5% |
| 15.2% | 14.9% | 15.6% | 14.0% |
| 25.3% | 25.3% | 24.8% | 24.9% |
| 35.4% | 35.4% | 34.1% | 35.7% |
| 46.0% | 45.8% | 44.4% | 46.5% |
| 54.0% | 54.2% | 54.5% | 57.1% |
| 64.6% | 64.6% | 64.6% | 68.0% |
| 74.7% | 74.7% | 74.7% | 77.9% |
| 84.8% | 85.1% | 84.8% | 88.8% |
| 96.8% | 97.3% | 96.7% | 98.4% |

For two it is right to within one point. For four it is too careful with a leader: who is told 75 percent wins 78 games
out of 100.

## The coach

Ask for a hint, and the coach searches 150 rounds, names the best move and says what it is good for:

> Reserve the shino vase. Nobody else can make it then, and you get a gold. Otherwise Rook could make it next turn and
> please the Bell Tuner.

Everything it says is read off the rules, so it is true. Choosing is the hard part, because one move often does
several good things and only one of them decides. So the coach takes each cause out of the game in turn: a sketch,
a collector, the gold, or the limit of the bench. Each time it searches again, once with this move and once
with all the others. What it tells is the cause without which the move loses most of its lead. If nothing
decides, it names the best thing you get.

The example is one of the puzzles. The move is 72 points ahead of the next best. That Rook wants the vase weighs 41
points, the gold 24, and that you are only one dab away from the vase yourself 21. So the move is about Rook.

To ask what helps this move and not the others comes from work on explaining chess programs [9]. Taking
things off the board to see what each one is worth has been tried in chess as well [10].

In 300 positions from whole games a reason decided 87 times. In the others several moves are about equally good. When
the coach looked ten times as long, 69 of these 87 reasons still counted, and 86 were the heaviest one or within 5
points of it.

```bash
node tools/reasons.ts
```

After a game the coach takes a quick look at every turn a person played, then a long look at the worst
ones. It only speaks up when another move was at least 6 points better. The reason it gives is the one that
sets this move apart from the one that was played.

To check it, both moves of 76 such turns from the games of an apprentice were played to the end 200 times each. The
move of the coach won more often in 67 of them. In the other nine the two were at most 5 points apart. But the coach
promises too much: 15 points on average, and 10 came out.

When the game is lost, the coach also looks for two habits that lose games again and again. What habits cost was
measured, for beginners and for masters: [Playing well](PLAY.md).

## Puzzles

A puzzle is a turn with one clearly best move that is not the obvious one. Nobody made them up.
`tools/puzzles.ts` finds them in games the network plays against itself.

1. **Find.** In every game it takes the turn on which the best move is furthest ahead, but only if a simple
   rule of thumb or a first glance would have picked another one.
2. **Weigh.** Every legal move is searched for 200 rounds in the same 24 deals. All moves share the same luck,
   so it cancels out. The best one has to be at least 20 points ahead.
3. **Play.** Masters play each of the five best moves to the end, 200 times. The same move has to win again,
   by 20 points or more.

In 240 games there were 87 such turns, and 44 of them passed the whole proof. The game has 40 puzzles, the easy ones
first. The reasons for their moves were written by hand, and each was checked against its position.

Chess puzzles are found in much the same way: one move is far ahead of the second best, and a short search
misses what a long one finds [8].

```bash
node tools/puzzles.ts check
```

proves every puzzle in the game again.

## What did not help

- **More of the same training.** The last 8 minutes changed nothing that can be measured. The network won 51.6% ± 2.2
  against the one from before with two seats, and 24.5% ± 1.9 with four, where an even share is 25%.
- **Two more ideas** were tried when the game still had other rules, and not again since. Learning from what the search
  finds, as in expert iteration [7], gave no stronger network. Neither did 96 units instead of 40.

## Nobody cheats

Whatever a rival imagines starts with a new random number in place of the hidden one, and with the sketches that
others reserved unseen shuffled back and dealt again. Tests change what is hidden and check that the rivals still
make the same move and the coach still gives the same reasons.

## Papers

1. [Temporal Difference Learning and TD-Gammon](https://bkgm.com/articles/tesauro/tdl.html), Communications of the ACM, 1995
2. [Hogwild!: A Lock-Free Approach to Parallelizing Stochastic Gradient Descent](https://arxiv.org/abs/1106.5730), NIPS 2011
3. [Open Loop Search for General Video Game Playing](https://doi.org/10.1145/2739480.2754811), GECCO 2015
4. [An Algorithmic Solution of N-Person Games](https://cdn.aaai.org/AAAI/1986/AAAI86-025.pdf), AAAI 1986
5. [Multi-armed bandits with episode context](https://doi.org/10.1007/s10472-011-9258-6), Annals of Mathematics and Artificial Intelligence, 2011
6. [Accelerating Self-Play Learning in Go](https://arxiv.org/abs/1902.10565), 2019
7. [Thinking Fast and Slow with Deep Learning and Tree Search](https://arxiv.org/abs/1705.08439), NIPS 2017
8. [Generating Creative Chess Puzzles](https://arxiv.org/abs/2510.23881), NeurIPS 2025
9. [Explain Your Move: Understanding Agent Actions Using Specific and Relevant Feature Attribution](https://arxiv.org/abs/1912.12191), ICLR 2020
10. [Towards Piece-by-Piece Explanations for Chess Positions with SHAP](https://arxiv.org/abs/2510.25775), 2025
11. [A Method for Obtaining and Analyzing Sensitivity Data](https://doi.org/10.1080/01621459.1948.10483254), Journal of the American Statistical Association, 1948
12. [Transformed Up-Down Methods in Psychoacoustics](https://doi.org/10.1121/1.1912375), The Journal of the Acoustical Society of America, 1971
