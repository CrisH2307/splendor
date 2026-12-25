# Architecture

Goldseam is a web page and nothing else. There is no server and no account. There is also no image, font or
sound file: every picture, letter and note is made by code in the browser. It uses two libraries, Preact for
the page and three.js for 3D.

The page is about 77 KB compressed. The painted town is another 168 KB and loads after the page.

## Folders

```mermaid
flowchart TD
  ui --> session
  ui --> audio
  tools --> session
  session --> ai
  audio --> scene
  scene --> art
  ai --> engine
  art --> engine
```

A folder may use everything below it and nothing above it. `engine` uses nothing at all.

| Folder | What it does |
|---|---|
| `src/engine` | The rules of Splendor, the deck and the collectors. No page, no clock, no chance of its own |
| `src/ai` | The network, the search, and the words of the coach |
| `src/session` | A game in progress: seats, saves, links, undo, tips, puzzles, the story of a finished game, and who comes to the next |
| `src/art` | Pots, people, signs and letters as flat drawings |
| `src/scene` | The painted town, the kiln at work, and the pot you can turn around |
| `src/audio` | Every sound, and the music |
| `src/ui` | The page |
| `tools` | Training, matches, balance, puzzles, pictures and the playtest. They run with Node, not in the page |
| `public` | The name and the picture for the home screen of a phone |

## One turn

1. Somebody picks three dabs and presses Take. The page passes on a number. Every one of the 58 possible moves
   has one: ten ways to take three different glazes, five to take two alike, and so on.
2. The rules check it, return a new position, and write down what happened: "cobalt, shino and celadon taken",
   "a sketch dealt", "a collector came".
3. The move joins the game and the game is saved at once, before anything moves on the screen. Closing the
   window in the middle of a scene loses nothing.
4. That list of events is acted out in three places at once. Glaze flies across the page, a kiln chamber lights
   up, and the sounds are heard. All three follow one timetable (`src/scene/timeline.ts`).
5. Then the next potter is on turn, while the fire burns on by itself. A rival thinks in a Web Worker made for
   this one thought, so the page never stutters, and a thought nobody needs any more is simply ended. The coach
   thinks in the same way.

A turn can take more than one move. Whoever holds more than ten dabs gives the rest back one by one, and whoever
pleases two collectors at once picks one of them. The position says which of these it waits for, so the page, the
rivals and the links need no rules of their own for it. The page even asks the rules which jar may be pressed
next (`src/ui/hand.ts`).

## Three decisions that carry the rest

### A game is a short list of numbers

A position is plain data. In a game it is never changed, only replaced by the next one. (The search plays on
copies of its own, and those it does change.) A whole game is the number of potters, the seed of the deal, and
the moves. Everything else is worked out again when it is needed, which takes far less than a millisecond.

Undo, replay, the win chart, the save and the link all come from this one list. In a link a game takes eight
characters and one more per move. A puzzle is such a list too. It stops at the turn it asks about.

Saves and links come from outside, so every move in them goes through the rules again. One wrong move and the
whole game is refused.

The price: a link holds the seed. Somebody who wants to can work out what will be dealt next. That is fine
between friends. It would not do for a tournament.

### What is hidden stays hidden

Two things are secret: what comes next from the decks, and the sketches others reserved unseen. Every draw comes
from a single number in the position. Whatever a rival imagines starts with another number in its place, and with
the unseen sketches of all others shuffled back and dealt again. It can then think as freely as it likes and never
learns what it should not know. The same number makes every game repeatable, which is what the tests build on.

### The page never needs the town

All that is needed to play stands on the page itself: sketches, jars, your dabs and your reserve. The town stands behind it
and arrives later. When a browser cannot draw 3D, a drawn hillside takes its place. When it loses its graphics in the middle of a game, the game goes on, and the town comes back with the
graphics. The page knows only four small files of the town: `index.ts` loads it, `api.ts` says what can be
asked of it, `timeline.ts` says how long things take, and `seasons.ts` says what colours the land has today.

## The painted town

The hill, the houses, the trees and the kiln are plain 3D shapes made by code. What you see is a painting of
them.

- **Brush strokes.** For each light the scene is drawn once and then painted over in four layers, with strokes
  from 60 down to 5 pixels long. Each stroke takes its colour from the picture below it. On the ground it runs
  down the slope, on trees and walls it runs around them. The two finest layers only touch edges and details.
  The idea comes from two papers on painterly pictures [1, 2].
- **Two lights.** The town is painted once in the morning and once at dusk. When the last round begins, one
  painting fades into the other. Nothing is painted again for that.
- **Four seasons.** The month decides the colours of the land. They stand in one small table
  (`src/scene/seasons.ts`), and nothing else in the town changes. In winter up to 480 flakes fall in the
  last round, fewer in a small window.
- **A still picture costs nothing.** It is painted again only when the window, the open view or the kiln
  changes its size, or when the browser gives lost graphics back. Pots, doors, fire and smoke are live 3D in
  front of it. The painting keeps its depth, so a pot can stand behind a painted wall.
- **Grown mountains.** The land rises, rain runs down the steepest way, and the more water passes, the deeper
  it cuts. After 40 rounds there are ridges and valleys nobody drew. The method comes from geology [3] and
  has been used for landscapes in computer graphics [4].

## The pots

Each of the 90 sketches has one recipe: the outline, handles and lid, the pattern, and where the glaze runs.
The drawing on the card and the pot in the kiln are made from the same recipe, so a sketch always looks like
the pot it becomes. A pot paid with gold has gold seams, and they are the same cracks in both.

Every potter has a chamber in the kiln. A new pot comes down into it raw, the door shuts on the fire, and the pot
cools to its glaze. That takes two seconds, and the next potter does not wait for it. Several chambers can burn at
the same time.

## Sound

Sounds are made from waves and noise at the moment they are needed. The music is written bar by bar from a
seed, in scales of five or six notes, and it gets busier as the leader gets closer to 15 renown.

## Tests

```bash
npm test
```

checks the rules, links and saves, the rivals, the coach, the tips, the puzzles, the pots and the music in about
two seconds.

```bash
npm run playtest
```

builds the page and plays it in a real Chrome: a first game, the end of a game on a phone, a quick game that is
won, the cabinet, a game link, puzzles, only with keys, two friends without 3D, and with less motion. It looks for
fire in the picture of the town after a pot was made. It also puts a full table into windows of ten sizes and checks
that nothing covers anything else.

## Online

The page lives on GitHub Pages. After every push to `main`, `.github/workflows/publish.yml` runs the tests and
the build on GitHub and then replaces the page online. If one of them fails, the old page stays. The playtests are
not part of it, so run them before you push.

## Tools

| Command | What it does |
|---|---|
| `node tools/train.ts --minutes 10` | Trains the network by playing against itself, and replaces the one in the game |
| `node tools/arena.ts elder master --games 200` | Lets two rivals play a match |
| `node tools/ladder.ts` | Lets players climb from quick game to quick game, and counts how often they win |
| `node tools/habits.ts` | Measures what a habit costs, for a master or with `--simple` for a beginner |
| `node tools/balance.ts --seats 3` | Counts what happens in thousands of games |
| `node tools/puzzles.ts check` | Proves every puzzle in the game again |
| `node tools/reasons.ts` | Checks the reasons of the coach with a longer look |
| `node tools/shot.ts <url> <picture.png>` | Takes a picture of a page |

How the rivals think is in [AI.md](AI.md), what happens in thousands of games is in [NUMBERS.md](NUMBERS.md), and what
a habit costs is in [PLAY.md](PLAY.md).

## Papers

1. [Painterly rendering with curved brush strokes of multiple sizes](https://mrl.cs.nyu.edu/publications/painterly98/), SIGGRAPH 1998
2. Processing images and video for an impressionist effect, SIGGRAPH 1997
3. [A very efficient O(n), implicit and parallel method to solve the stream power equation governing fluvial incision and landscape evolution](https://doi.org/10.1016/j.geomorph.2012.10.008), Geomorphology, 2013
4. [Large Scale Terrain Generation from Tectonic Uplift and Fluvial Erosion](https://hal.archives-ouvertes.fr/hal-01262376), Computer Graphics Forum, 2016
