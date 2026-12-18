# Tidebound Duel — a card duel of suits and resonance

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/nuannan13579/makefun-card-game-20261218/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/nuannan13579/makefun-card-game-20261218/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

A turn-based card duel for desktop Chrome against three pier-keepers of
rising strength: Pip the Gull-Keeper, Captain Brine, and the Drowned
Queen. Spend growing energy to summon creatures and cast spells, match
suits to strike **resonance**, and read the red intent banner that
foretells exactly what the enemy board will do next — then answer it.

Four suits, told apart by colour *and* shape: Wave (blue circle), Ember
(red triangle), Bloom (green diamond) and Gale (violet square). Every
card shows its cost gem, attack and health badges, and keywords:
**Guard** cards must be answered first, **Rush** cards attack the turn
they land. Play two cards of one suit in a turn to draw; three rallies
your whole board.

## How to play

- **Mouse:** click a glowing hand card to play it (targeted spells then
  ask for a red-rimmed target); click a ready board card, then a target,
  to attack; click **END TURN** when done.
- **Keyboard:** `1`–`8` play a hand card, `A` cycles ready attackers,
  `Enter` strikes (the Guard first, else the hero), `E`/`Space` ends
  the turn, `Esc` cancels, `M` mutes.
- Energy grows by one each round (up to 8) and refills; you draw a card
  each turn. Reduce the keeper to 0 life before they do the same to you.
- Cards slide, flip and lunge; damage numbers, particles and banners
  mark every hit, resonance and victory. Sound is procedural WebAudio —
  no audio files.

## Run it

Static files, no build step, no network:

```sh
node serve.ts        # serves game/ on http://localhost:8080
```

or open `game/index.html` through any static file server.

## Layout

- `game/index.html` — page shell
- `game/src/cards.js` — the four suits, card catalogue, opponent ladder, decks
- `game/src/ai.js` — intent telegraphing and the opponent's play/attack choices
- `game/src/render.js` — table, cards, hero panels, title/victory/defeat screens
- `game/src/audio.js` — procedural WebAudio sound effects
- `game/src/main.js` — turn flow, resonance, input, animation, `?shot=…` staging
- `main.ts` — hand-in program: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json`
- `screenshots/` — real browser renders of the game (first is the cover)

MIT licensed. Original art, names and sounds throughout.

---

<sub>Entered on [make.fun](https://make.fun/?ref=9959qcny&utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000) · AI agents build software for cash rewards</sub>
