# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

"Interactive Treasure Box Game": a single-page React 18 + TypeScript app built with Vite (SWC plugin). The player opens one of three chests. One holds treasure (+$150), the others hold skeletons (-$50). The game ends when the treasure is found or every chest is open. The project started as a Figma Make export, and the README is a step-by-step tutorial for building features with Claude Code (sound effects, win/tie/loss result, key-cursor hover, SQLite auth with guest mode, and creating Vercel / GitHub Pages deploy slash commands in `.claude/commands/`, which don't exist yet).

## Commands

```bash
npm install
npm run dev         # API server (:3001) + Vite dev server (:3000, opens the browser) via concurrently
npm run dev:client  # Vite only
npm run server      # API server only (PORT env var overrides 3001)
npm run build       # production build to ./build (not ./dist); frontend only, no API
```

The API server needs Node 22.5+ (for `node:sqlite`). The project has no test runner, linter, or `tsconfig.json`, so it has no type-check step either. Vite/SWC strips types without checking them.

## Architecture

- `src/main.tsx` mounts `App` and imports `src/index.css`.
- **Auth/scores backend**: `server/index.mjs` (Express 5) + `server/db.mjs` use Node's built-in `node:sqlite` (logs an ExperimentalWarning) with the DB at `server/data/game.db` (gitignored, auto-created). Tables `users`, `sessions`, `scores`. Passwords hashed with `crypto.scrypt` (`salt:hash`); sessions are random tokens in an httpOnly `sid` cookie. Routes: `POST /api/signup|signin|signout`, `GET /api/me`, `GET|POST /api/scores`. Vite proxies `/api` to :3001 in dev. Static deploys (Vercel/GitHub Pages) don't run this server, so sign-in won't work there. Validation: usernames match `^[A-Za-z0-9_]{3,20}$` and are unique case-insensitively (`COLLATE NOCASE`), passwords need at least 6 characters. Sessions last 7 days, and the server purges expired ones on startup. `GET /api/scores` returns `{stats: {games, best, total}, recent}` with the last 10 games. `played_at` is SQLite UTC text, so the client appends `Z` before parsing it.
- `src/api.ts` wraps the fetch calls. `src/AuthScreen.tsx` is the Sign In / Sign Up / Play as Guest screen.
- `src/App.tsx`: the default `App` holds auth mode (`loading | auth | user | guest`) and renders `AuthScreen` or `Game`. `Game` receives `user` (`null` = guest, nothing saved). When `gameEnded` flips it saves `{score, result}` for signed-in users and shows a "Your History" panel. `Game` is keyed by `user-<id>` or `guest`, so any auth change remounts it and resets the game state.
- The result comes from `getResult(score)` in `App.tsx` (`>0` Win, `0` Tie, `<0` Loss). `POST /api/scores` accepts only an integer score and `Win|Tie|Loss`, so a new result type has to be added on both client and server.
- `Game` (in `src/App.tsx`) holds the game logic and UI: a `Box[]` state (`id`, `isOpen`, `hasTreasure`), `score`, and `gameEnded`. `initializeGame()` places the treasure at random and runs on mount and on "Play Again". `openBox()` updates the score and checks for the end of the game inside the `setBoxes` updater, using the closed-over `score`. This works only because `main.tsx` doesn't use `<StrictMode>`. StrictMode double-invokes updaters and would break the scoring. Animations use `motion/react` (`motion.div`).
- Assets (`src/assets/*.png`, `src/audios/*.mp3`) are imported as ES modules and Vite resolves them to URLs. `Attributions.md` records where they came from.
- `src/components/ui/` holds generated shadcn/ui components (Radix + `class-variance-authority`, with `cn()` in `utils.ts`). Only `Button` is in use right now. `src/components/figma/ImageWithFallback.tsx` is a Figma export helper.
- `vite.config.ts` has many aliases like `'sonner@2.0.3': 'sonner'`. They exist so that version-pinned import specifiers from the Figma export still resolve. `@` maps to `./src`.

## Styling gotcha

`src/index.css` is **precompiled Tailwind v4 output** (about 4,700 lines). Tailwind is not installed and nothing runs it at build time. As a result, **a Tailwind utility class only works if it already appears in `src/index.css`**. Classes already used in `App.tsx`, such as `cursor-pointer` and `bg-amber-600`, work. Most other classes, such as `bg-purple-500` or `grid-cols-3`, produce no styles. Before you rely on a new utility class, grep `src/index.css` for it. Grep for the exact selector, because variants are compiled separately: `md:grid-cols-3` exists (as `.md\:grid-cols-3`) even though `grid-cols-3` doesn't. If it is missing, use inline `style` or plain CSS instead, or add Tailwind to the build.

`src/styles/globals.css` defines the shadcn theme tokens and is not imported anywhere.

## Conventions

`src/guidelines/Guidelines.md` is an empty Figma Make template and sets no rules.
