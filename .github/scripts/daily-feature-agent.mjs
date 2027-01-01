import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  console.log("GEMINI_API_KEY is not set; skipping.");
  process.exit(0);
}

const repoRoot = process.cwd();
const LOCKED_PATHS = new Set([
  "src/index.css",
  "tailwind.config.ts",
  "components.json",
  "index.html",
]);

const readSafe = (rel) => {
  const full = path.resolve(repoRoot, rel);
  return fs.existsSync(full) ? fs.readFileSync(full, "utf8").slice(0, 6000) : "";
};

const basePrompt = `You are maintaining the Gani-AI React + Vite + TypeScript app.
Review the repo context below and propose ONE small, self-contained, high-value functional feature, reliability improvement, or test enhancement.

STRICT RULES:
1. UI & COLOR LOCK: NEVER modify src/index.css, tailwind.config.ts, components.json, or index.html, and NEVER alter the existing theme colors, palette, or overall page layout. New UI elements must reuse existing shadcn/ui components and theme tokens (bg-background, bg-card, text-foreground, text-primary, border-border).
2. NO ORPHANED COMPONENTS: If you add a new component or helper under src/, you MUST wire/import it into an active page/component (or test it thoroughly) so it is genuinely usable.
3. SCOPE: Only edit or add files under src/ (never touch secrets, workflows, or .env).
4. QUALITY: Keep all existing tests passing and ensure TypeScript (npx tsc --noEmit), ESLint (npm run lint), Vitest (npm test), and Vite build (npm run build) pass.
5. TESTS: In Vitest tests, mock @/integrations/supabase/client when testing auth/network calls.

Return strictly valid JSON with keys:
- "title": short PR title
- "summary": concise markdown summary of the change
- "files": array of { "path": "relative/path/under/src", "content": "full file content" }

--- AGENTS.md ---
${readSafe("AGENTS.md")}

--- package.json ---
${readSafe("package.json")}

--- src/App.tsx ---
${readSafe("src/App.tsx")}

--- src/lib/aiModels.ts ---
${readSafe("src/lib/aiModels.ts")}

--- src/pages/Index.tsx (top) ---
${readSafe("src/pages/Index.tsx")}
`;

async function callGemini(prompt) {
  const resp = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: "application/json" },
      }),
    },
  );
  if (!resp.ok) {
    throw new Error(`Gemini API request failed (${resp.status}): ${await resp.text()}`);
  }
  const data = await resp.json();
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) throw new Error("Empty response from Gemini API");
  const cleaned = rawText.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  return JSON.parse(cleaned);
}

function applyFiles(files) {
  let wrote = 0;
  for (const entry of Array.isArray(files) ? files : []) {
    if (!entry || typeof entry.path !== "string" || typeof entry.content !== "string") continue;
    const normalized = entry.path.replace(/\\/g, "/").replace(/^\/+/, "");
    if (LOCKED_PATHS.has(normalized)) continue;
    if (!normalized.startsWith("src/") || normalized.includes("..")) continue;
    const target = path.resolve(repoRoot, normalized);
    if (!target.startsWith(path.resolve(repoRoot, "src") + path.sep)) continue;
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, entry.content, "utf8");
    wrote += 1;
  }
  return wrote;
}

function verifyRepo() {
  try {
    execSync("npx tsc --noEmit && npm run lint && npm test && npm run build", {
      stdio: "pipe",
      encoding: "utf8",
    });
    execSync("git checkout -- supabase/functions/mcp/index.ts", { stdio: "ignore" });
    return { ok: true, error: "" };
  } catch (err) {
    execSync("git checkout -- supabase/functions/mcp/index.ts", { stdio: "ignore" });
    const out = [err.stdout, err.stderr].filter(Boolean).join("\n");
    return { ok: false, error: out.slice(-3000) };
  }
}

let plan = await callGemini(basePrompt);
let wrote = applyFiles(plan?.files);
let check = wrote > 0 ? verifyRepo() : { ok: true, error: "" };

if (wrote > 0 && !check.ok) {
  console.warn("First generated patch failed verification; resetting and retrying once.");
  execSync("git checkout -- . && git clean -fd src/", { stdio: "inherit" });
  const retryPrompt = `${basePrompt}\n\nYour previous patch failed verification with:\n${check.error}\nFix the issue and return valid JSON.`;
  plan = await callGemini(retryPrompt);
  wrote = applyFiles(plan?.files);
  check = wrote > 0 ? verifyRepo() : { ok: false, error: "No files written on retry" };
  if (!check.ok) {
    throw new Error(`Verification failed after retry:\n${check.error}`);
  }
}

const today = new Date().toISOString().slice(0, 10);
const outFile = process.env.GITHUB_OUTPUT;
if (outFile) {
  fs.appendFileSync(outFile, `changed=${wrote > 0 ? "true" : "false"}\n`);
  fs.appendFileSync(outFile, `branch=auto/feature-${today}-${Date.now().toString(36)}\n`);
  fs.appendFileSync(outFile, `title=${String(plan?.title || `Automated improvement (${today})`).replace(/[\r\n]+/g, " ")}\n`);
  const summary = String(plan?.summary || "Automated Gani-AI update verified with tsc, eslint, vitest, and vite build.");
  fs.appendFileSync(outFile, `summary<<EOF\n${summary}\nEOF\n`);
}
