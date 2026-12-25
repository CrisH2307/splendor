---
name: Goldseam
description: A painted hill town in clear alpine light, with white enamel signs for everything a player has to read.
colors:
  snow: "#f7fbfc"
  ink: "#14323b"
  ink-soft: "#466069"
  line: "rgb(20 50 59 / 0.55)"
  brick: "#bf3f29"
  brick-deep: "#9c3220"
  focus: "#1f5fb4"
  fire: "#ff8f42"
  board: "#1d4350"
  name-edge: "#16336b"
  sky-high: "#2e6db4"
  sky: "#8fc3e8"
  sky-low: "#ddeff6"
  meadow: "#7daa4b"
  meadow-deep: "#3e7b47"
  pine: "#17463c"
  gold: "#e3a71f"
  glaze-celadon: "#52ad84"
  glaze-cobalt: "#2c64ca"
  glaze-oxblood: "#a51b28"
  glaze-tenmoku: "#2e2019"
  glaze-shino: "#f9f4eb"
  seat-1: "#d1497b"
  seat-2: "#008a9b"
  seat-3: "#6e56c4"
  seat-4: "#dd6b20"
typography:
  headline:
    fontFamily: "Goldseam sign lettering"
    fontSize: "34px"
    lineHeight: 1.05
  sign:
    fontFamily: "Goldseam sign lettering"
    fontSize: "18px"
  number:
    fontFamily: "Goldseam sign lettering"
    fontSize: "38px"
    lineHeight: 1
  title:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
    fontSize: "17px"
    fontWeight: 750
  body:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
    fontSize: "15px"
    lineHeight: 1.35
    fontFeature: "tnum"
  caption:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
    fontSize: "clamp(12px, 9.7cqi, 15px)"
    fontWeight: 650
rounded:
  picture: "6px"
  control: "8px"
  plate: "10px"
  board: "14px"
spacing:
  gap: "10px"
  plate-x: "20px"
  dialog-x: "30px"
components:
  plate:
    backgroundColor: "{colors.snow}"
    textColor: "{colors.ink}"
    rounded: "{rounded.plate}"
  button:
    backgroundColor: "#ffffff"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "42px"
  button-primary:
    backgroundColor: "{colors.brick}"
    textColor: "#ffffff"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "42px"
  button-primary-hover:
    backgroundColor: "{colors.brick-deep}"
  sign:
    backgroundColor: "{colors.snow}"
    textColor: "{colors.ink}"
    typography: "{typography.sign}"
    padding: "0 30px 0 15px"
    height: "38px"
  sketch:
    backgroundColor: "#ffffff"
    textColor: "{colors.ink}"
    rounded: "{rounded.plate}"
    padding: "4px"
  board:
    backgroundColor: "{colors.board}"
    rounded: "{rounded.board}"
    padding: "11px"
  can-make:
    backgroundColor: "{colors.fire}"
    textColor: "{colors.ink}"
  tag:
    rounded: "5px"
    padding: "0.22em 0.45em"
---

# Design

## Overview

Goldseam is a hill town with one kiln. The hill itself is cracked, and the crack is mended with a road of gold.
The whole game is one painted map of that town in clear alpine morning light.

Two things share the screen, and they never mix:

- **The painting.** Sky, peaks, meadow, red roofs and the kiln, in thick brush strokes. It is there to be looked at.
- **The enamel.** White signs and plates, like the ones on a mountain trail. Everything a player has to read or press
  is on one of them. Nothing readable sits straight on the painting. The name of the game may, and so may the line
  below it on the start page, because they carry their own dark edge.

Under the sketches and the jars lies a calm, dark board. Without it the painting would show in every gap between the cards,
and the eye would never rest where it has to read most.

A player looks for the same few things every turn: what a sketch gives, what it costs, and whether it can be made now.
Each of them has one place on the card, one shape and one size, and everything else on the card is quieter.

The look stays away from what this subject always gets: cream paper with a serif, a dark workshop with an orange
glow, and borrowed Japanese scenery. Mending pots with gold is a Japanese craft. It is named with respect and shown
as care for a thing, not used as decoration.

There is one warm moment, a pot in the fire. It takes two seconds, and nobody has to wait for it. Everything around it
stays quick and quiet.

## Colors

The page takes its colours from `src/ui/style.css`. Glazes, clay, gold and seats live in `src/art/palette.ts` and are
shared by the drawings, the 3D pots and the page. Import them, do not copy them.

- **Snow and ink.** Plates are snow white, text and lines are a deep blue green ink. Softer ink is for things that
  only help. Ink on snow has a contrast of 13 to 1, soft ink 6.4 to 1.
- **Fire** is a bright orange, and it says only one thing: you can have this now. It is the edge of a sketch that can be
  made, with the word "Make" on it, and of a collector who can be chosen. Nothing else on the page has this colour.
- **Brick** is the colour of the kiln and the roofs. On the page it is a little darker, so white text on it is easy to
  read. There it belongs to the one main action, and to the dabs that are about to move.
- **Board** is the dark slate under the sketches and the jars. White cards and the orange edge stand out from it.
- **Gold means repair.** It appears on gold dabs, on seams, on the gold road, and on the seams in the name of the
  game. It is never a button, a highlight, a star or a winner's colour.
- **Five glazes** are green, blue, red, black and white: celadon, cobalt, oxblood, tenmoku and shino. They lie as far apart as
  they go, and their body colours also go from light to dark, so they stay apart without any hue. Each one has its
  own shape: circle, triangle, square, diamond, hexagon. Gold is an uneven nugget. Colour is never the only sign.
  `ON_GLAZE` says whether ink or white is read on it. The weakest pair has a contrast of 5 to 1.
- **Four seats**: pink, teal, violet, orange. All are far from every glaze and from gold. A seat colour fills the plate
  of the potter whose turn it is, darkened to 82 percent so that white text stays readable. A small flag in it hangs
  on a jar that a rival just took dabs from, until you act.
- **Land colours** live in `src/scene/seasons.ts`. They belong to the painting, and to the plain hillside that stands in
  where 3D cannot be drawn. They follow the calendar: white orchards in spring, deep green in summer, rust in autumn,
  snow in winter. The sky, the walls, the kiln and the road of gold are the same all year.

There is no dark mode. Dusk is a part of the story: it falls when the last round begins.

## Typography

Two voices, and no font file.

- **Sign lettering** is drawn in `src/art/lettering.tsx`. Every letter is one or more coils of clay of even thickness,
  with round ends. It is used for the name, signs, headings, and the numbers a player looks for first: renown, jars,
  shields. It takes its size and colour from the text around it.
- **The system font** is for everything else: sentences, buttons, captions, prices. Digits are tabular everywhere.

Weight and size make the order. Headings stand alone, with no small label above them. Text is in sentence case, also on
buttons. Long text stays in a narrow column (`62ch`).

The words are plain. A button says what it does, and a turn is told in one short line: "took 2 cobalt".

## Layout

The table fills the window and never scrolls on a desk. The height of a sketch card is worked out from the height of the
window, so three rows always fit, and every other size follows the card.

- Top: the potters, and the tools at the right.
- Left: the board. Porcelain is at the top, stoneware in the middle and earthenware at the bottom, just as high as
  the clay was dug. Every row begins with its pile. Below stand the five jars, and the gold at the end.
- Right: the collectors, and under them the open view of the town with the kiln.
- Bottom: your own workshop. Your dabs lie in the same six columns as the jars above them, each with the discount of
  your pots below it. Then come the line that says what to do, the Take button, and the sketches you reserved.

When the window gets narrower, the workshop folds first. Then the name of the game leaves, and the game keeps the room. With
four potters it leaves earlier, so that everybody can read what the others just did.

- **Low, like on a small laptop.** Below 860 pixels of height the workshop stands at the right, under the kiln. The cards
  then have the whole height and stay large.
- **Taller than wide.** The kiln stands above the cards and takes the height they leave. When there is none to spare, the
  cards scroll in front of it.
- **Upright phone.** A pile and four cards still stand side by side, and everything a turn needs is in one view, also while
  the bars of the browser are open. The piles are narrow, so the prices can be large. The names of jars and collectors
  leave, and on a low one the portraits too. The tools lie beside the Take button, near the thumb, where they hide nothing.
- **Phone on its side.** The board at the left, everything else at the right.

Parts look at their own width where that is enough: a card, a jar, a collector and a potter's plate each drop what they
have no room for. Everything fits down to a phone 360 wide, upright or on its side.

## Elevation & Depth

Enamel lies on the picture, so it throws a shadow down and never glows. One shadow does for all plates: a thin dark line
under the edge and a soft shade below it (`--lift`). A plate has one fine ink line set 4 pixels inside its edge. Pinned
sketches lie flat in the workshop, so they have a thin line instead of a shadow.

Things that can be picked up rise by 3 or 4 pixels under the pointer. A plate may open over another one, but none is ever
part of another. A dialog lies over a plain shade of ink, without blur.

Depth itself belongs to the painting. It is a real 3D town, painted over with strokes that follow the slopes, and the
kiln, the pots, the fire and the smoke are live on top of it.

## Shapes

- **Plates** have a radius of 10, the pictures on them 6, buttons 8.
- **Signs** are boards with a point. They point at what they name.
- **Collectors** look out of arched windows, so nobody takes them for a sketch.
- **Shields** hold renown: ink, flat on top, with a point below.
- **Pennants** are the seats. A pennant hangs on a name, over a pot in the kiln, and on a jar that a rival just took dabs from.
- **Two families of signs**, and they are never mixed. A number in the shape of a glaze is something to pay: dabs. A number
  on a small plate, with the shape beside it, is about pots: how many somebody has, what a collector wants, and what is
  taken off a price.
- **Dabs** are glossy pieces in the shape of their glaze. In a jar they are stacked, in a workshop they lie side by side,
  and the number always stands beside them.
- **Icons** are strokes on a 24 grid with one line weight and round joins. There are no emoji and no symbols from a font.

Every pot comes from one recipe in `src/art/recipe.ts`: the outline, handles, lid, pattern and glaze runs. Its cracks are
worked out from that recipe in `src/art/marks.ts`. The drawing on a card and the 3D pot in the kiln are made from the same
recipe. Never draw a pot by hand.

## Components

- **Sketch.** The band at the top has the colour of its glaze and says what the pot gives: renown at the left, and at the
  right, in a white corner, the very dab that lies in the jars. It has to be the real dab. A flat sign in the ink of the
  band is white on black and black on white, and people read the wrong glaze. Below the band the pot stands in its land,
  tinted so quietly that it never competes with a number. The price is a column at the bottom left, as large as it can
  be. On a small card four prices stand two and two, so that no number is smaller than the others.
  It is what *you* pay, after your discounts, and a tick says that you hold enough of that glaze. An orange edge and
  the word "Make" mean that you can make it now. A gold dab at the word means that it takes gold. The name of the
  pot stands only in the opened sketch, because no move depends on it.
- **Pile.** The back of a sketch: its land in full colour, one to three dots for the row, and how many are left. A sketch
  that somebody reserved unseen looks the same.
- **Sign.** On the start page signs are the menu, on one post, or on two when a phone lies on its side. At the table
  there is only one, and it says that the last round has begun.
- **Potter.** Name, the last move in signs, the pots by glaze, renown out of fifteen, and a line that fills on the way there.
  A narrow plate says less: first the words of the move leave, then the "/15".
- **Jar.** A stack of dabs, as high as its share that is left, and the number. On your turn a jar that cannot give another dab
  turns grey, and the line beside the button says why when you press it.
- **Workshop.** One line says what can be done now. An empty well shows the dashed outline of its dab. A dab that was only chosen is raised and counted in brick, "+1". It
  goes back when it is pressed, and it stays with Take. Dabs that an open sketch would cost lift up a little. When dabs
  have to go back, every glaze you have gets a brick frame, and each press gives one back.
- **Collector.** A portrait, a shield with the renown, and one small plate for each wish: how many of these pots you have,
  of how many they want. A tick says that a wish is met.
- **Buttons.** White with a thin line. The one main action is brick. Quiet buttons have no box until you point at them.
  They are 42 high or more, and the tools on a phone 40. Only a few small ones are lower, down to 30.
- **Tips and hints.** One short plate, and a dashed ink outline round the thing it talks about and round the plate itself. A sign turns to ink instead.
  On a phone the plate stands in the town, and moves away when it would hide that thing. A short notice stands in the
  town too, on every screen, and never on the line that says what to do.
  A puzzle asks its question and gives its answer on the same plate, and the line in the workshop keeps the question.
- **Cabinet.** Five shelves, one for each glaze. A pot you made has its colours, one still to be made is raw clay.
- **Chart of chances.** Bands in the seat colours that always add up to the whole height, with two pixels of snow between
  them. The numbers stand below in ink, next to the name.

### Motion

- A thing that changes place flies from where it was to where it goes: dabs between the jars and a workshop, a sketch and
  the gold that comes with it to the reserve, a pot to the kiln. What a pot costs flies back to the jars, so everybody sees
  the price being paid. Small changes take 140 to 500 milliseconds and ease out.
- **A pot in the fire** takes 2.2 seconds. The raw pot comes down into the chamber of its potter, and the iron door shuts
  and glows. Then it opens from the bottom up. The pot stands there white hot and cools to its glaze, and gold runs into
  the cracks. The next potter goes on after 0.7 seconds, so several chambers can burn at the same time.
- **Dusk** falls once, when the last round begins, and stays to the end.
- A little smoke always rises from the chimney, and the fire colours it. Sparks and light come and go with the fire. Now and then a glint runs along the gold road.
- In winter snow falls with the dusk. On the quiet table nothing moves in front of the town.
- The lamp blinks while the coach thinks, so nobody wonders whether the button worked.
- With less motion asked for, everything changes place at once, and a pot stands in its chamber without the fire.

### Sound

Clay, wood, water, fire, and a soft plucked tune that gets busier as the leader gets closer to fifteen. No arcade beeps. Everything is made
in code, and sound and music have their own switches.

### Without a mouse, without colour, without 3D

- Everything can be reached with keys, and the focus ring is 3 pixels of blue, 3 pixels away from the thing.
- Shapes, ticks and words repeat what a colour says.
- Where 3D cannot be drawn, a drawn kiln stands on a plain hillside, and every part of the game still works.

## Do's and Don'ts

Do:

- Put text on enamel, and let the painting be a painting.
- Keep gold for repair.
- Show a change by moving the real thing.
- Give every colour that means something a second sign.
- Say one thing in one way everywhere. The same shape, tick and orange mean the same on a card, in the help and in a tip.
- Draw new things in code, in the same stroke and from the same recipes.

Don't:

- Use cream paper, a terracotta accent, neon, coloured halos, blurred glass or text with a gradient.
- Use bamboo lettering, torii gates, cherry blossom or other borrowed scenery.
- Put a label above a heading, or a plate inside a plate.
- Put a picture behind a number. The land on a card stays pale, and the board stays plain.
- Add an image, a font or a sound file.
- Make a player wait. The fire burns while the game goes on.
