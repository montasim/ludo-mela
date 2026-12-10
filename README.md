# Ludo Mela

Ludo for 2–4 players, pass-the-phone on one device, with any seat played by the computer. Installable as a PWA. Online play (Firebase) comes later.

**Play it: https://ludo-mela.netlify.app**

## Run

```powershell
pnpm install
pnpm dev     # http://localhost:3000
pnpm test    # rules engine tests, including full simulated games
pnpm build   # production build
```

Requires Node 24.

## Deploy to Netlify

`netlify.toml` holds everything Netlify needs: it runs `pnpm build` on Node 24, publishes `dist`, and Nitro builds the server as a Netlify function. Import the repository in Netlify and keep the detected settings.

## Where things live

| Path | What |
|---|---|
| `src/game/board.ts` | Board geometry: track, home columns, safe squares, token positions |
| `src/game/engine.ts` | Pure rules (roll, move, capture, arrow shortcuts, time-outs, finish). No UI — online play will reuse it |
| `src/game/settings.ts` | Optional rules saved on the device (arrow shortcuts on/off) |
| `src/components/game/` | Board, dice, setup screen, game screen (Motion animations) |
| `src/art/` | **All illustrations** — board, tokens, dice faces, avatars, colors. Replace these with your own art |
| `public/` | PWA manifest, service worker, app icons |

## Screens

- A loading screen while fonts and sounds download.
- A short guided tour on the first game on each device (it can be skipped).
- Each player sits above or below the board, with the dice next to whoever is playing and the turn clock as a ring around their avatar.

## Rules

- Roll a 6 to bring a token out.
- A 6 rolls again straight away; once the rolling stops, you move with each dice, in the order you pick. A capture, an arrow shortcut, or bringing a token home earns another roll. Three 6s in a row lose the turn and the banked dice.
- Arrow shortcuts (switch on the home screen): land exactly on an arrow's tail to slide to its head. A rounded arrow takes its own color straight into the home lane.
- Once the first dice is rolled, each roll and each move has 40 seconds; when time runs out the turn passes on. Pausing stops the clock, and the game is saved so it can be resumed later.
- Landing on an opponent sends it back to its yard, except on start squares and stars (safe).
- An exact roll is needed to reach home. The game ends when only one player is left.
