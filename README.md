<p align="center">
  <img src="public/tactile-icon.svg" alt="Tactile icon" width="96" height="96" />
</p>

<h1 align="center">Tactile</h1>

<p align="center"><strong>Think inside the box.</strong><br />
A wooden block puzzle you can feel: roll seven iron blocks, then fit nine pieces around them until every square is filled.</p>

<p align="center">
  <a href="https://tactile.egyarg.com"><strong>Play it at tactile.egyarg.com</strong></a>
</p>

<p align="center">
  <img src="public/og-image.jpg" alt="The Tactile icon, a wooden tray of four tiles, with colourful puzzle pieces scattered around it" width="720" />
</p>

---

## About

Tactile is a browser game I designed and built as a portfolio piece. It is inspired by the physical board game [The Genius Square](https://www.happypuzzle.co.uk/family-puzzles-and-games/the-genius-collection/genius-square): a 6×6 wooden board, seven dice that decide which squares are blocked, and nine pieces that always fit around them. The goal was to make the digital version feel like the real thing, with wood, weight and sound, rather than a flat grid of squares.

Every board comes from a seed (like `K7QM-3PZD`), so any board can be replayed, shared, or raced against a friend. It runs entirely in the browser, with no accounts and no server.

## How to play

1. **Shake the cup.** Hold it, then let go: seven iron dice land on the board and take their squares.
2. **Drag the pieces in.** A green outline means the piece fits; red means something is in the way.
3. **Tap to turn** a piece, or press <kbd>R</kbd>.
4. **Hold to flip** it until the ring closes, or press <kbd>F</kbd>.
5. **Fill every square.** All nine pieces fit exactly, and the clock stops when the last one goes in.

Stuck? The yellow **Hint** button shows where a piece goes, and undo takes a move back. A hinted solve is marked as such.

## Features

- **Every board is solvable.** The dice are built so that all 86,400 possible rolls have a solution, checked by a test (`npm run verify:dice`).
- **Seeds and challenge links.** Copy a board's seed, or share a link with your time: your friend gets the same board with your time to beat on the frame.
- **Daily Challenge.** One board a day for everyone, new at midnight Western Indonesian Time, with your time and a streak.
- **A physical feel.** A box lid you slide off, a dice cup you shake, iron dice that thud onto the board, pieces that squash as they land, wooden sounds made in code, and haptics on Android and iPhone.
- **Made for phones too.** A swipeable piece rack, hold-to-flip, and a layout for phone, tablet and desktop. Installs to the home screen like an app.
- **Finishing touches.** A How to play booklet, a Credits panel printed like the back of the game box, a "pack the box" game over, a finish screen with a paper record of the board you can screenshot, and link previews for sharing.

## Built with

| | |
|---|---|
| **App** | React 19, TypeScript, Vite |
| **Motion** | [Motion](https://motion.dev) for the lid, board and dialogs; CSS for the rest |
| **Sound** | Web Audio API, synthesised (no audio files) |
| **Type** | [Allo](https://allo.joshpuckett.me) |
| **Icons** | [Reicon](https://reicon.dev), plus one icon from Phosphor |
| **Solver** | A backtracking solver in a Web Worker, for hints |

## Design process

The look and feel were explored in rounds: list several different answers to a screen, build the promising ones as switchable versions inside the game, try them on a phone, then pick one and refine it. The game over screen, finish screen, phone layout, splash and Daily Challenge entry were each chosen this way.

The notes from those rounds, including every idea and why each pick won, are in [`design/notes.html`](design/notes.html). Open it in a browser.

## Run it locally

```bash
npm install
npm run dev          # start the dev server
npm test             # game logic and Daily Challenge tests
npm run verify:dice  # check that every possible roll is solvable (slower)
npm run build        # typecheck and build for production
```

## Project structure

```
src/
  App.tsx            the game screen: board, rack, drag, menu, overlays
  components/        board, menu (dice cup), How to play, credits, pause, finish, game over
  intro/             the box lid you slide off
  game/              pieces, dice, seeds, the Daily Challenge, game state, solver
  feel/              sound, haptics, the timing of the dice landing
design/              design decisions and explorations (notes.html, credits.md)
public/              icons, link preview image, web app manifest
```

## How changes ship

New work goes on a `feat/`, `fix/`, `chore/` or `docs/` branch and into `staging` through a pull request. Every branch gets a preview to test on. When `staging` looks right, a pull request from `staging` into `main` releases it to the live site.

## Credits

Designed and built by [**Egy Arganatha**](https://egyarg.com/), with Claude as a pair.

Inspired by the physical board game [*The Genius Square*](https://www.happypuzzle.co.uk/family-puzzles-and-games/the-genius-collection/genius-square). Tactile is an independent fan project with its own name, look and code, and is not affiliated with that game or its makers.
