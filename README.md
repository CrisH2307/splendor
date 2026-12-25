# Goldseam

<img src="docs/pictures/firing.webp" width="696" alt="A plate flies into the kiln. The door shuts on the fire and glows, and the plate comes out with gold in its cracks. The next potter's pot follows at once.">

Goldseam is a strategy game for two to four potters. It runs in the browser, on a computer or a phone, and it
plays by the rules of the board game Splendor.

Every pot needs glaze, and there is never enough. But every pot you make teaches you its glaze and makes the
next ones cheaper, until collectors come to see your work. If you lack a glaze, gold can stand in for it. You
will see it in the cracks.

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
- In each of 40 puzzles one move is clearly the best. Play another one, and the strongest rivals show you what
  is wrong with it.
- Every kind of pot you bring home gets a place in your cabinet. Take one down and turn it around.
- The town follows the calendar. In winter snow falls at dusk.

<img src="docs/pictures/seasons.webp" alt="One hill in four seasons, from left to right: orchards in blossom, green summer, rust red woods, and snow.">

<img src="docs/pictures/table.webp" alt="The table in the middle of a game: twelve sketches, five jars of glaze and one of gold, five collectors, the kiln on its hill, and a workshop with five dabs.">

## The rules in one minute

On your turn you do one thing:

- **Take three different glazes**, one dab of each.
- **Take two of the same glaze**, if its jar holds at least four.
- **Reserve** a sketch. Nobody else can make it now, and you get one gold if there is any left.
- **Make** a pot by paying for its sketch. Gold stands in for any glaze.

Every pot makes its glaze one dab cheaper for you from now on, and the better ones bring renown. You can keep ten
dabs at the end of a turn. Collectors visit whoever has the pots they want to see, and bring 3 renown. Once somebody
has 15, the round is played to its end, and the most renown wins.

All of it is in [the rules](docs/RULES.md).

<img src="docs/pictures/phones.webp" alt="Three phones: the start page, the table, and a sketch that can be made or reserved.">

## What is inside

- **Everything is made by code.** The game has no image, font or sound file. The town, the pots, the people,
  the letters, the sounds and the music are all drawn and played in the browser. The page is a download of
  77 KB, and the painted town adds 168 KB.
- **Ninety sketches.** Each has one recipe. The drawing on the card and the 3D pot in the kiln both come
  from it.
- **Rivals that taught themselves.** A small neural network learned the game by playing against itself. Rivals
  come in four strengths, and the strongest tries out up to 3,000 futures before every move.
- **A coach that finds the reason.** It takes one thing out of the game, such as a sketch, a collector or the
  gold, and searches again. The thing without which a move loses most of its lead is the reason you are told.
- **Every rule has a test.** The rules were taken from two editions of the rulebook, and the prices of all 90
  sketches were compared with two other lists.
- **Advice that was measured.** A master and a beginner tried fourteen habits in 33,000 games. Most habits
  lose, and some lose only for one of the two. [Playing well](docs/PLAY.md) shows which.

<img src="docs/pictures/pots.webp" alt="All ninety pots in five glazes and five forms.">

<img src="docs/pictures/result.webp" width="640" alt="The end of a game, with the chart of everybody's chances and the notes of the coach.">

## Read more

- [Rules](docs/RULES.md)
- [Playing well](docs/PLAY.md)
- [How the rivals think](docs/AI.md)
- [The game in numbers](docs/NUMBERS.md)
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
