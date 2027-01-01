# Read-only AI provider audit — GANI AI / AI Chat Hub

No files, settings, or deployments were changed. No secret values were read or printed.

## Findings (from source in this project)

| Endpoint | Provider route | Model ID | Fallback |
|---|---|---|---|
| `chat` function | Lovable AI Gateway (`ai.gateway.lovable.dev/v1/chat/completions`), streaming SSE, key `LOVABLE_API_KEY` | `google/gemini-2.5-flash` (hardcoded) | None. 429/402 mapped to friendly errors, other errors return 500. No retry. |
| `generate-image` function | Lovable AI Gateway, same endpoint, non-streaming, `modalities: ["image","text"]` | `google/gemini-3-pro-image` (hardcoded) | None. Text-only replies return a 500 with the model's text. |
| `log-analytics` | No AI calls | — | — |
| `mcp` | No AI calls (reads conversations/tasks, creates tasks via user token + RLS) | — | — |

- Actually configured: Google Gemini only, routed through the Lovable AI Gateway.
- Not configured: OpenAI, Anthropic/Claude, direct Google API calls. No code references `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `api.openai.com`, `api.anthropic.com`, or `generativelanguage.googleapis.com`.
- No multi-model routing, model picker, or provider fallback exists in the frontend or backend. The frontend only calls the `chat` and `generate-image` functions.
- `GOOGLE_API_KEY` secret still exists but is unused by any current function code (left over from the earlier direct-Gemini attempt). The project owner should consider deleting it and rotating that key, since it was pasted in chat.
- Project memory says "Gemini 2.5 Flash" for chat, which matches the code.

## Caveat: deployed vs. source

This audit covers the source in the repo. Deployed function code can drift if a change was not redeployed. To confirm what is live, the owner can:
1. In Lovable Cloud → Edge Functions, open `chat` and `generate-image` and check the `model:` line and gateway URL.
2. In Lovable Cloud → Secrets, check which secret names exist (names only).
3. In the AI usage / gateway logs, check the model column on recent requests.

## Optional next step (if approved)
Redeploy `chat` and `generate-image` from current source so deployed matches the audit, and remove the unused `GOOGLE_API_KEY` secret. Nothing else changes.
