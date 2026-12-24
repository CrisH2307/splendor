# Goldseam

<img src="docs/pictures/firing.webp" width="709" alt="The kiln burns at dusk. Its doors open one by one, five glowing pots come out, and gold runs into their cracks while they cool.">

Goldseam is a strategy game for two to four potters who share one kiln. It runs in the browser, on a
computer or a phone.

Every pot needs glaze, and there is never enough. Nothing is finished until the kiln is full, and whoever
brings the last pot opens it for everybody. If you lack a glaze you can mend the pot with gold. It will
shine, but it teaches you nothing.

## Play

**[Play it in your browser](https://crish2307.github.io/splendor/)**

To run it on your own computer, you need [Node](https://nodejs.org) 24 or newer.

```bash
npm install
```

```bash
npm run dev
```

Then open the address it prints.

- Play against one to three rivals, with friends at the same screen, or both.
- A quick game finds rivals of your strength. After a win stronger ones come, after a loss weaker ones.
- Today's kiln deals the same game to everybody.
- Tips explain your first game while you play it. Whenever it is your turn, you can ask the coach for a hint,
  and it says what the move is good for.
- After a game, a chart shows how everybody's chances moved, and a coach points at the turns that cost you
  the most. After a lost one it also names a habit that loses games, if you have it.
- Go back to any turn and play on from there, or send the whole game as a link.
- In each of 53 puzzles one move is clearly the best. Play another one, and the strongest rivals show you what
  is wrong with it.
- Every kind of pot you bring home gets a place in your cabinet. Take one down and turn it around.
- The town follows the calendar. In winter snow falls while the kiln burns.

<img src="docs/pictures/seasons.webp" alt="One hill in four seasons, from left to right: orchards in blossom, green summer, rust red woods, and snow.">

<img src="docs/pictures/table.webp" alt="The table in the middle of a game: twelve sketches, five glaze jars, five collectors, a bench, and the kiln on its hill.">

## The rules in one minute

On your turn you do one thing:

- **Gather** a jar of glaze onto your bench.
- **Pin** a sketch to your board. Nobody else can make it now, and you get one gold if there is any left
  and your bench has room.
- **Load** a pot into the kiln by paying for its sketch. Gold stands in for any glaze.

When the kiln is full it opens, and every pot goes home. A whole pot makes its glaze cheaper for you from
now on. A mended pot brings one renown more instead. Then collectors visit the potters whose pots they
like. Once somebody has 18 renown when a kiln opens, the most renown wins.

All of it is in [the rules](docs/RULES.md).

<img src="docs/pictures/phones.webp" alt="Three phones: the start page, the table, and the kiln on fire.">

## What is inside

- **Everything is made by code.** The game has no image, font or sound file. The town, the pots, the people,
  the letters, the sounds and the music are all drawn and played in the browser. The page is a download of
  77 KB, and the painted town adds 169 KB.
- **A hundred sketches.** Each has one recipe. The drawing on the card and the 3D pot in the kiln both come
  from it.
- **Rivals that taught themselves.** A small neural network learned the game by playing against itself. Rivals
  come in four strengths, and the strongest tries out up to 3,000 futures before every move.
- **A coach that finds the reason.** It takes one thing out of the game, such as a sketch, a collector or the
  gold, and searches again. The thing without which a move loses most of its lead is the reason you are told.
- **Rules tuned by measuring.** The network played thousands of games for every question: which seat wins, which
  price is too low, which collector never comes.
- **Advice that was measured.** A master and a beginner tried fourteen habits in about 190,000 games. What masters
  do most is not what helps a beginner. [Playing well](docs/PLAY.md) shows what does.

<img src="docs/pictures/pots.webp" alt="All one hundred pots in five glazes and five forms.">

<img src="docs/pictures/result.webp" width="640" alt="The end of a game, with the chart of everybody's chances and the notes of the coach.">

## Read more

- [Rules](docs/RULES.md)
- [Playing well](docs/PLAY.md)
- [How the rivals think](docs/AI.md)
- [How the game was balanced](docs/BALANCE.md)
- [How it is built](docs/ARCHITECTURE.md)
- [How it looks, and why](DESIGN.md)

## Work on it

| Command | What it does |
|---|---|
| `npm run dev` | Starts the page and reloads it when you change something |
| `npm test` | Checks the rules, the rivals, the puzzles, the pots and the music in two seconds |
| `npm run playtest` | Builds the page and plays it in a real Chrome |
| `npm run build` | Writes the finished page to `dist`. Any web server can show it |

Every push to `main` is tested and built on GitHub. If both go well, the page online becomes the new one.
