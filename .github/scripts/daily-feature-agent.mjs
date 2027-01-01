import fs from "node:fs";
import path from "node:path";

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  console.log("GEMINI_API_KEY is not set; skipping.");
  process.exit(0);
}

const repoRoot = process.cwd();
const readSafe = (rel) => {
  const full = path.resolve(repoRoot, rel);
  return fs.existsSync(full) ? fs.readFileSync(full, "utf8").slice(0, 6000) : "";
};

const prompt = `You are maintaining the Gani-AI React + Vite + TypeScript app.
Review the repo context below and propose ONE small, self-contained, high-value improvement (for example a UX polish, accessibility fix, keyboard shortcut, or unit test).
Return strictly valid JSON with keys:
- "title": short PR title
- "summary": concise markdown summary of the change
- "files": array of { "path": "relative/path/under/src", "content": "full file content" }

Rules:
- Only edit or add files under src/ (never touch secrets, workflows, or .env).
- Keep all existing tests passing and ensure TypeScript + ESLint pass.

--- AGENTS.md ---
${readSafe("AGENTS.md")}

--- package.json ---
${readSafe("package.json")}

--- src/App.tsx ---
${readSafe("src/App.tsx")}
`;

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
if (!rawText) {
  throw new Error("Empty response from Gemini API");
}

const cleaned = rawText.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
const plan = JSON.parse(cleaned);
const files = Array.isArray(plan?.files) ? plan.files : [];
let wrote = 0;

for (const entry of files) {
  if (!entry || typeof entry.path !== "string" || typeof entry.content !== "string") continue;
  const normalized = entry.path.replace(/\\/g, "/").replace(/^\/+/, "");
  if (!normalized.startsWith("src/") || normalized.includes("..")) continue;
  const target = path.resolve(repoRoot, normalized);
  if (!target.startsWith(path.resolve(repoRoot, "src") + path.sep)) continue;
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, entry.content, "utf8");
  wrote += 1;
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
