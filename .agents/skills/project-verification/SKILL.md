---
name: project-verification
description: Run dependency installation, linting, tests, and production build checks for the Gani-AI web app in remote or local environments.
---

# Project Verification

Use these commands from the repository root to verify the Gani-AI project cleanly in a fresh Remote Agents / Cloud Automation environment:

1. Install dependencies (if not already installed by `.agents/environment.json`):
   ```bash
   npm ci
   ```
2. Lint the codebase:
   ```bash
   npm run lint
   ```
3. Run the unit test suite:
   ```bash
   npm test
   ```
4. Build the production bundle:
   ```bash
   npm run build
   ```

## Notes

- `vite.config.ts` provides fallback values for `VITE_SUPABASE_URL`, `VITE_SUPABASE_PROJECT_ID`, and `VITE_SUPABASE_PUBLISHABLE_KEY`, so `npm run build` succeeds without a `.env` file.
- `vite build` invokes `@lovable.dev/mcp-js` (`mcpPlugin`) and regenerates `supabase/functions/mcp/index.ts` from `src/lib/mcp/index.ts`.
- Report any failed step with the command, exit code, and concise error output; do not commit generated `dist/` artifacts.
