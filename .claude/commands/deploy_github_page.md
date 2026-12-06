---
description: Push the source to GitHub and deploy it to GitHub Pages with GitHub Actions, then print the live URL
argument-hint: "owner/repo (optional, no brackets; defaults to Jia-Wei-LEE/treasure-box-game-claude-test)"
allowed-tools: Bash, PowerShell, Read, Write, Edit
---

Deploy this project's static frontend to GitHub Pages **through GitHub Actions** and give me the public URL.

Target repo: `$ARGUMENTS` (if empty, use `Jia-Wei-LEE/treasure-box-game-claude-test`).

Background you must respect:
- The build and deploy run on GitHub Actions, in `.github/workflows/deploy-pages.yml`. It only has a `workflow_dispatch` trigger, so pushing source doesn't deploy by itself; this command starts it. It runs `npm ci`, `npx vite build --base=./` (Vite outputs to `./build`), and publishes `build/` with `actions/upload-pages-artifact` + `actions/deploy-pages`. Don't change `vite.config.ts`. The target repo uses SHA-256 object hashes, which `actions/checkout` can't fetch, so the workflow checks out with a plain `git clone`; don't switch it back.
- The surrounding git repo is rooted at my home folder (`C:\Users\User`), not this project. **Never run `git add`, `git commit` or `git push` from the project folder or its parent repo.** Source is pushed from a throwaway clone in the scratchpad (step 4).
- Don't ask me to type terminal commands; do everything yourself.

Steps:

1. **GitHub CLI and login.**
   - Use `gh` if it's on PATH, otherwise `"/c/Program Files/GitHub CLI/gh.exe"`. If it's missing, install it with `winget install --id GitHub.cli --accept-source-agreements --accept-package-agreements --silent` and use the full path.
   - Run `gh auth status`. If I'm logged out, log me in: start `"<gh>" auth login --hostname github.com --git-protocol https --web --scopes workflow` in the **background**, read its output until the one-time code `XXXX-XXXX` appears, copy it with PowerShell `Set-Clipboard -Value '<code>'`, open `Start-Process 'https://github.com/login/device'`, and tell me in one short message: "A browser window is open. Paste the code **<code>** (it's on your clipboard), then click Authorize." Wait for the background task to finish (you're notified; don't poll in a tight loop), then confirm with `gh auth status`. If it failed or timed out, say so and offer to retry.
   - **The token needs the `workflow` scope**, or GitHub rejects pushing `.github/workflows/*` ("refusing to allow an OAuth App to create or update workflow ... without `workflow` scope"). If `gh auth status` doesn't list `workflow` among the token scopes, run `"<gh>" auth refresh --hostname github.com --scopes workflow` in the background and walk me through the same code/clipboard/browser flow.
   - Run `gh auth setup-git`, and get my username with `gh api user --jq .login`.

2. **Resolve the repo.** `gh repo view <owner/repo> --json visibility,defaultBranchRef`.
   - If it doesn't exist, **ask me before creating it**, then `gh repo create <owner/repo> --public --description "Interactive Treasure Box Game"`.
   - If it's private, Pages needs it public on a free plan. **Ask me first**, then `gh repo edit <owner/repo> --visibility public --accept-visibility-change-consequences`. If I say no, stop and explain there can be no public URL.

3. **Check the build locally first:** `npx vite build --base=./`. If it fails, show me the error and stop (don't push broken code).

4. **Push the source to `main`** from a throwaway clone (never from the project folder):
   ```bash
   P=<project folder>; T=<scratchpad>/gh-src; R=https://github.com/<owner/repo>.git
   rm -rf "$T" && git clone -q "$R" "$T"            # an empty repo clones fine
   git -C "$T" checkout -q main 2>/dev/null || git -C "$T" checkout -q --orphan main   # continue main, or start it with no history (other branches are untouched)
   find "$T" -mindepth 1 -maxdepth 1 ! -name .git -exec rm -rf {} +
   # Files to publish = what the project's .gitignore allows (read-only query, nothing is staged in the home repo):
   (cd "$P" && git ls-files --cached --others --exclude-standard . ) | grep -v -e '^\.claude/settings\.local\.json$' > "$T.list"
   (cd "$P" && tar -cf - -T "$T.list") | (cd "$T" && tar -xf -)
   git -C "$T" add -A
   git -C "$T" diff --cached --quiet || git -C "$T" commit -q -m "Update source for GitHub Pages deploy"
   git -C "$T" push -u origin main
   ```
   Before committing, check the list holds no secrets (`.env*`, `*.db`, `server/data/`, `.vercel/`, `settings.local.json`, keys or tokens). If it does, stop and tell me.
   If the clone's history is unrelated to `main` and the push is rejected as non-fast-forward, tell me instead of force-pushing.
   If the repo's default branch isn't `main`, set it: `gh repo edit <owner/repo> --default-branch main`.
   Delete `$T` and `$T.list` afterwards.

5. **Point Pages at GitHub Actions.** `gh api repos/<owner/repo>/pages`:
   - 404: `gh api -X POST repos/<owner/repo>/pages -f build_type=workflow`
   - exists with `build_type` other than `workflow`: `gh api -X PUT repos/<owner/repo>/pages -f build_type=workflow`

6. **Run the workflow:** `gh workflow run deploy-pages.yml --repo <owner/repo> --ref main`. Wait a few seconds, get the run id with `gh run list --repo <owner/repo> --workflow deploy-pages.yml --limit 1 --json databaseId,status --jq '.[0]'`, then `gh run watch <id> --repo <owner/repo> --exit-status` (in the background if it may take a while). If it fails, show me `gh run view <id> --repo <owner/repo> --log-failed` (the last ~40 lines) and stop.

7. **Report back:**
   - The live URL: `https://<owner>.github.io/<repo>/` (or the `html_url` from `gh api repos/<owner/repo>/pages`).
   - Fetch it with `curl -s -o /dev/null -w '%{http_code}'` (retry every ~15s for up to ~2 min, since the CDN can lag) and confirm HTTP 200.
   - The Actions run URL.
   - Remind me that only the static frontend is deployed: the Express/SQLite API in `server/` doesn't run on GitHub Pages, so Sign In / Sign Up won't work there. "Play as Guest" works.
