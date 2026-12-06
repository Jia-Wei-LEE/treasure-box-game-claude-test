---
description: Build and deploy this project to Vercel (production) and print the live URL
allowed-tools: Bash, PowerShell, Read, Write, Edit
---

Deploy this project to Vercel as a production deployment, then give me the public URL.

Steps:

1. **Check the Vercel CLI.** Run `npx --yes vercel --version`. Then run `npx vercel whoami`.
   If it says I'm logged out, stop and tell me to run `! npx vercel login` in the prompt, then re-run `/deploy_vercel`.

2. **Check the config.** Make sure `vercel.json` exists in the project root with:
   ```json
   {
     "framework": "vite",
     "buildCommand": "npm run build",
     "outputDirectory": "build"
   }
   ```
   (Vite is configured to output to `./build`, not `./dist`, so Vercel must be told.) Create or fix it if needed.

3. **Build locally first** with `npm run build` to catch errors before uploading. If the build fails, show me the error and stop.

4. **Deploy** from the project root: `npx vercel deploy --prod --yes`.
   The first run links the folder to a new Vercel project (stored in `.vercel/`, which must stay gitignored).

5. **Report back:**
   - The production URL (the short `https://<project>.vercel.app` alias, plus the unique deployment URL).
   - Verify it is live by fetching the URL and checking for an HTTP 200.
   - Remind me that only the static frontend is deployed: the Express/SQLite API in `server/` does not run on Vercel, so Sign In / Sign Up won't work there. "Play as Guest" works.

$ARGUMENTS
