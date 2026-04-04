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
- `npm run deploy` — build, verify `dist/`, then publish `dist/` to the **`gh-pages`** branch (via [`gh-pages`](https://www.npmjs.com/package/gh-pages); needs a writable `origin` remote, e.g. in CI with `GITHUB_TOKEN`)

## Deploy to GitHub Pages

The workflow [`.github/workflows/deploy-github-pages.yml`](.github/workflows/deploy-github-pages.yml) runs **`npm run deploy`**, which pushes the production **`dist/`** tree to a **`gh-pages`** branch. Your site URL is still  
`https://<your-username>.github.io/<repository-name>/`.

### One-time GitHub settings

1. Open **Settings → Pages** for the repository.
2. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
3. Choose branch **`gh-pages`**, folder **`/ (root)`**, and save.  
   **Do not** serve **`main`** with folder **`/`** — that only publishes raw source (and causes **`main.jsx` 404** / a blank page).

### Automatic deploys

Push to **`main`** (or run **Actions → Deploy to GitHub Pages → Run workflow**). The job checks out the repo, runs **`npm ci`**, then **`npm run deploy`** (build → verify → `gh-pages` push).

**If your default branch is `master`**, change `branches: [main]` to `branches: [master]` in the workflow file.

**Build output:** [`vite.config.js`](vite.config.js) uses **`base: './'`** for production builds so `./assets/*` resolves correctly under `/your-repo/`. `deploy` also passes **`--nojekyll`** so the published site skips Jekyll processing.

**Test locally (no push):** `npm run build && npm run preview`. To push `gh-pages` from your machine, configure git credentials for `origin`, then run **`npm run deploy`**.

### Still blank?

| Symptom | What it means |
|--------|----------------|
| Console **404 for `main.jsx`** | Pages is serving **`main`** at **`/`**, not **`gh-pages`**. Point Pages at **`gh-pages` / (root)** (see above). |
| **404 for `./assets/...`** | Hard-refresh; confirm the latest workflow run succeeded and **`gh-pages`** contains `index.html` and an `assets/` folder (check the branch on GitHub). |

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
