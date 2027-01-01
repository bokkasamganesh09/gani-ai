# Technical decisions

- Backend address and publishable key are baked into `vite.config.ts` via Vite `define` (literals as fallback when `.env` is absent, e.g. deploy builds). Why: `.env` is gitignored, so deploys built without it crashed with "supabaseUrl is required."; these values are public publishable credentials, safe to embed.

## Remote Automation & Verification

- **Remote setup**: `.agents/environment.json` runs `npm ci` automatically when a Remote Agents environment starts.
- **Verification commands**:
  - `npm run lint` (`eslint .`)
  - `npm test` (`vitest run`)
  - `npm run build` (`vite build`)
- **Generated MCP entry**: `vite build` regenerates `supabase/functions/mcp/index.ts` via `@lovable.dev/mcp-js` (ignored by ESLint in `eslint.config.js`).

