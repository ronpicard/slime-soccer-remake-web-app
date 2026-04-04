# Slime Soccer (web remake)

A browser remake of the classic two-slime soccer game: canvas physics, keyboard controls, and optional AI for the right slime. Built with **React** and **Vite**.

## Quick start

```bash
npm install
npm run dev
```

Open the URL Vite prints (usually `http://localhost:5173`). Other scripts:

- `npm run build` — production build to `dist/`
- `npm run preview` — serve the production build locally
- **`npm run deploy`** — build, verify `dist/`, then push **`dist/`** only to branch **`gh-pages`** (needs **`git`**, remote **`origin`** with push access)

For **GitHub Pages**: **Settings → Pages** → deploy from branch **`gh-pages`** / **`/ (root)`** (not **`main`**).

Production builds use a **relative** asset base (`./assets/...` in [`vite.config.js`](vite.config.js)) for subpaths like `https://ronpicard.github.io/slime-soccer-remake-web-app/`.

## How to play

1. Choose a **match length** (1 / 2 / 4 / 8 minutes) on the overlay above the field.
2. Pick a **gameplay mode** on the row under the timer (see below).
3. Select **1P** (vs computer) or **2P** (local two-player).
4. Press **Start game**, or click the field (or focus it and press **Enter** / **Space**).

While a match is running, duration and gameplay presets are locked. **Pause game** stops play and the clock; **New game** returns to the menu (after a match has started).

## Gameplay modes

| Mode | Effect |
|------|--------|
| **Classic** | Original-style gravity, movement, and ball feel. |
| **Moon gravity** | Low gravity on slimes and ball—floaty jumps and slower falls; softer serves and less damping so the ball travels farther in the air. |
| **Fast mode** | Higher gravity and speeds, stronger serves, snappier ball on the ground, and faster slime movement. |
| **Ice hockey** | Slimes accelerate and coast with drag instead of snapping to max speed (harder to stop on a dime). The ball slides more on the ground and bounces livelier off walls. |

## Controls

| Player | Move left | Move right | Jump |
|--------|-----------|------------|------|
| Left slime (cyan) | `A` or `←` | `D` or `→` | `W` or `↑` |
| Right slime (red, 2P only) | `J` | `L` | `I` |

In **1P**, the right slime is controlled by the computer.

## Project layout

- `src/SlimeSoccerApp.jsx` — game state, physics loop, input, and UI chrome
- `src/SlimeSoccerApp.css` — layout and styling for the page, overlays, and footer
- `src/main.jsx` / `index.html` — app entry

Physics tuning for each mode lives in `getGameplayPhysics()` in `SlimeSoccerApp.jsx`.

## Credits

Slime Soccer belongs to the Flash-era “slime sports” lineage (alongside games like Slime Volleyball). This project is an independent remake for modern browsers; see the in-app footer for fuller credits and history.
