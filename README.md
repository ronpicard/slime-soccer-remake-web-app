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

## Deploy to GitHub Pages

This repo includes a workflow that builds with the correct asset path for a **project site** at  
`https://<your-username>.github.io/<repository-name>/`.

1. Push the project to GitHub (if it is not already there).
2. In the repository on GitHub, open **Settings → Pages**.
3. Under **Build and deployment**, set **Source** to **GitHub Actions** (not “Deploy from a branch”).
4. Push to the **`main`** branch (or run the workflow manually via **Actions → Deploy to GitHub Pages → Run workflow**).  
   The workflow file is [`.github/workflows/deploy-github-pages.yml`](.github/workflows/deploy-github-pages.yml).

After the first successful run, the live URL appears in the workflow run summary and under **Settings → Pages**.

**Why the page was blank (fixed):** Production builds use a **relative asset base** (`./assets/...` in [`vite.config.js`](vite.config.js)) so scripts and CSS load correctly under `https://<user>.github.io/<repo>/`. A fixed `/<repo>/` base breaks as soon as the GitHub repository name does not match that string exactly. [`public/.nojekyll`](public/.nojekyll) is copied into `dist/` so GitHub does not run Jekyll on the upload (harmless for Actions deploys, useful if you ever switch sources).

**If your default branch is `master`**, edit the workflow and change `branches: [main]` to `branches: [master]`.

**Test the production build locally:** `npm run build && npm run preview` (same relative URLs as on Pages).

**Troubleshooting:** Open the site with a **trailing slash** (`…/repo/`) if the first load looks wrong. In DevTools → Network, confirm `index-*.js` and `index-*.css` return **200** (not 404 at `/assets/...` on the wrong host path).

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
