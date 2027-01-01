# Technical decisions

- Backend address and publishable key are baked into `vite.config.ts` via Vite `define` (literals as fallback when `.env` is absent, e.g. deploy builds). Why: `.env` is gitignored, so deploys built without it crashed with "supabaseUrl is required."; these values are public publishable credentials, safe to embed.

## UI & Color Lock Rule

- **DO NOT change the existing UI layout or color palette** (`src/index.css`, `tailwind.config.ts`, `components.json`, and core page styling are locked).
- New features must plug cleanly into existing theme tokens (`bg-background`, `bg-card`, `text-foreground`, `text-primary`, `border-border`) and existing layout structure without redesigning colors or page layout.

## Remote Automation & Verification

- **Remote setup**: `.agents/environment.json` runs `npm ci` automatically when a Remote Agents environment starts.
- **Verification commands**:
  - `npx tsc --noEmit`
  - `npm run lint` (`eslint .`)
  - `npm test` (`vitest run`)
  - `npm run build` (`vite build`)
- **Generated MCP entry**: `vite build` regenerates `supabase/functions/mcp/index.ts` via `@lovable.dev/mcp-js` (ignored by ESLint in `eslint.config.js`). Reset it before committing automated PRs (`git checkout -- supabase/functions/mcp/index.ts`).
- **GitHub Actions Cloud Automation (runs every 5 hours even when laptop is off)**:
  - `.github/workflows/ci.yml` verifies `tsc`, `eslint`, `vitest`, and `vite build` on every push/PR to `main` and every 5 hours (`0 */5 * * *`).
  - `.github/workflows/daily-feature-agent.yml` runs every 5 hours (`15 */5 * * *`) using `GEMINI_APIKEY` / `GEMINI_API_KEY`, verifies all checks + UI/color lock, opens a PR, and squash-merges verified updates.
  - `.github/workflows/deploy-netlify.yml` automatically deploys `main` to Netlify when `NETLIFY_AUTH_TOKEN` is configured in GitHub repository secrets.
- **Antigravity Web Cloud Automation (`/automation`)**:
  - On `https://antigravity.google.com`, attach `bokkasamganesh09/gani-ai` and create a Cloud Automation under **Automations -> Create with Prompt** using:
    `CRON_TZ=Asia/Kolkata 0 */5 * * * — Inspect AGENTS.md and the Gani-AI codebase, add one functional improvement while keeping existing UI layout and colors strictly locked, run npx tsc --noEmit, npm run lint, npm test, and npm run build, and open a pull request on bokkasamganesh09/gani-ai.`
