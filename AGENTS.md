# Technical decisions

- Backend address and publishable key are baked into `vite.config.ts` via Vite `define` (literals as fallback when `.env` is absent, e.g. deploy builds). Why: `.env` is gitignored, so deploys built without it crashed with "supabaseUrl is required."; these values are public publishable credentials, safe to embed.

## Remote Automation & Verification

- **Remote setup**: `.agents/environment.json` runs `npm ci` automatically when a Remote Agents environment starts.
- **Verification commands**:
  - `npm run lint` (`eslint .`)
  - `npm test` (`vitest run`)
  - `npm run build` (`vite build`)
- **Generated MCP entry**: `vite build` regenerates `supabase/functions/mcp/index.ts` via `@lovable.dev/mcp-js` (ignored by ESLint in `eslint.config.js`).
- **GitHub Actions CI & Scheduled Automation**:
  - `.github/workflows/ci.yml` runs typecheck, lint, tests, and build on every push/PR to `main` and daily at `03:30 UTC` (`09:00 IST`).
  - `.github/workflows/daily-feature-agent.yml` runs daily at `03:45 UTC` (`09:15 IST`) and creates a feature Pull Request when `GEMINI_API_KEY` is configured in GitHub repository secrets.
- **Antigravity Web Cloud Automation (`/automation`)**:
  - For true laptop-off Remote Agent execution on `https://antigravity.google.com`, attach `bokkasamganesh09/gani-ai` and create a Cloud Automation under **Automations -> Create with Prompt** using:
    `CRON_TZ=Asia/Kolkata 0 9 * * * — Inspect AGENTS.md and the Gani-AI codebase, implement one high-impact feature or reliability improvement, run npm run lint, npm test, and npm run build, and open a pull request on bokkasamganesh09/gani-ai.`

