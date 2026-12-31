# Slime Soccer (web remake)

A browser remake of Quin Pendragon's classic two-slime soccer game. Play the computer, a friend on the same screen, or an eight-team cup. It works with a keyboard or a touch screen.

**[Play it](https://ronpicard.github.io/slime-soccer-remake-web-app/)**

## How to play

Knock the ball into the other goal. The whole ball has to cross the line, under the bar.

| Slime | Move | Jump |
|-------|------|------|
| 1 player | `A` `D` or `←` `→` | `W`, `↑` or `Space` |
| Left of 2 players | `A` `D` | `W` |
| Right of 2 players | `←` `→` or `J` `L` | `↑` or `I` |

`P` or `Esc` pauses. Phones and tablets get on-screen buttons, and two people can share one screen.

### Game types

- **1 player:** play the computer at Easy, Medium, Hard or Pro.
- **2 players:** share a keyboard or a touch screen.
- **Slime Cup:** three knockout rounds. Rivals start one level below the one you pick and finish one above it. Draws go to a golden goal. The cup is saved in the browser.

### Styles

| Style | Effect |
|-------|--------|
| **Classic** | The original feel. |
| **Moon gravity** | Low gravity, long jumps and a floaty ball. |
| **Fast mode** | Quicker slimes, a quicker ball and stronger gravity. |
| **Ice hockey** | Slimes skid, and the ball keeps sliding and rebounds harder. |

**No goal camping** gives away a goal if you stand in your own goal for three seconds. You can turn it off in the menu.

## Development

Needs Node 22 or later.

```bash
npm ci
npm run dev
```

- `npm test` runs the physics, scoring, computer player, cup and menu tests.
- `npm run check` runs lint, types, tests, the build and a check of `dist/`.
- `npm run deploy` runs `check`, then pushes `dist/` to the `gh-pages` branch, which GitHub Pages serves. It needs push access.

Production builds use relative asset paths, so `dist/` works under any folder.

### Project layout

- `src/game/physics.ts`: slime and ball movement, collisions and goals
- `src/game/match.ts`: kick-offs, clock, score, golden goals and goal camping
- `src/game/ai.ts`: the computer player and its levels
- `src/game/cup.ts`: the draw, results and rounds
- `src/game/session.ts`: runs a match on a canvas with controls and sound
- `src/game/render.ts`, `effects.ts`, `themes.ts`: drawing and looks
- `src/ui/`: the menu, match screen, touch controls and cup bracket

The simulation runs in fixed steps of 1/120 second and never reads the clock or the page. That keeps it the same on every screen, makes it testable, and lets the computer player look ahead using the real physics.

## Credits

Slime Soccer was created by Quin Pendragon. This is an independent remake.

The code is under the [MIT licence](LICENSE). The Lilita One typeface is under the [SIL Open Font License](public/licenses/lilita-one-OFL.txt).
