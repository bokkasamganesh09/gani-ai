export type AiProvider = "gemini" | "chatgpt" | "claude";
export type ReasoningEffort = "low" | "medium" | "high";
export type ResponseMode = "standard" | "deep-research" | "coding" | "writing";

export interface AiModelOption {
  id: string;
  label: string;
  provider: AiProvider;
  providerLabel: string;
  badge: string;
  description: string;
}

export interface AiUpdate2026Entry {
  id: string;
  provider: AiProvider;
  providerLabel: string;
  period: string;
  title: string;
  summary: string;
  recommendedModel: string;
  recommendedMode: ResponseMode;
  recommendedEffort: ReasoningEffort;
  samplePrompt: string;
}

export const AI_MODELS_2026: readonly AiModelOption[] = [
  {
    id: "google/gemini-2.5-flash",
    label: "Gemini 3.5 Flash / Helium",
    provider: "gemini",
    providerLabel: "Google Gemini",
    badge: "Default • Fast",
    description: "Fast multimodal reasoning, coding, and document analysis.",
  },
  {
    id: "google/gemini-2.5-pro",
    label: "Gemini 4 Argon Pro",
    provider: "gemini",
    providerLabel: "Google Gemini",
    badge: "Deep Agent",
    description: "Multi-step deep research and complex technical synthesis.",
  },
  {
    id: "openai/gpt-5",
    label: "ChatGPT (GPT-6.3 Astra)",
    provider: "chatgpt",
    providerLabel: "OpenAI ChatGPT",
    badge: "Flagship",
    description: "Analytical coding, Codex workflows, and structured writing blocks.",
  },
  {
    id: "openai/gpt-5-mini",
    label: "ChatGPT (GPT-6.2 Sol)",
    provider: "chatgpt",
    providerLabel: "OpenAI ChatGPT",
    badge: "Balanced",
    description: "Low-latency reasoning and everyday productivity.",
  },
  {
    id: "anthropic/claude-opus-4",
    label: "Claude Opus 5.6",
    provider: "claude",
    providerLabel: "Anthropic Claude",
    badge: "1M Context",
    description: "Long-form architecture, spatial/code precision, and deep review.",
  },
  {
    id: "anthropic/claude-sonnet-4",
    label: "Claude Sonnet 5.6",
    provider: "claude",
    providerLabel: "Anthropic Claude",
    badge: "Clean Prose",
    description: "High-volume clarity for writing, spreadsheets, and summaries.",
  },
] as const;

export const DEFAULT_MODEL_ID = AI_MODELS_2026[0].id;

export const EFFORT_LEVELS: ReadonlyArray<{ value: ReasoningEffort; label: string; hint: string }> = [
  { value: "low", label: "Fast", hint: "Concise, low-latency answer" },
  { value: "medium", label: "Balanced", hint: "Clear reasoning and structure" },
  { value: "high", label: "Deep", hint: "Thorough step-by-step analysis" },
];

export const RESPONSE_MODES: ReadonlyArray<{ value: ResponseMode; label: string; hint: string }> = [
  { value: "standard", label: "Standard", hint: "Everyday helpful assistant" },
  { value: "deep-research", label: "Deep Research", hint: "Structured multi-angle synthesis" },
  { value: "coding", label: "Coding / Codex", hint: "Architecture, edge cases, and tests" },
  { value: "writing", label: "Writing Block", hint: "Polished inline writing & drafts" },
];

export const AI_UPDATES_2026: readonly AiUpdate2026Entry[] = [
  {
    id: "chatgpt-dec-2026-astra",
    provider: "chatgpt",
    providerLabel: "ChatGPT (OpenAI)",
    period: "Dec 2026",
    title: "GPT-6.3 Astra & Codex Persistent Mode",
    summary:
      "Flagship coding/analytical model with simultaneous audio-video understanding and multi-hour autonomous Codex self-checking.",
    recommendedModel: "openai/gpt-5",
    recommendedMode: "coding",
    recommendedEffort: "high",
    samplePrompt: "Review my current feature idea as a senior engineer: outline architecture, edge cases, and unit tests.",
  },
  {
    id: "chatgpt-mid-2026-writing-blocks",
    provider: "chatgpt",
    providerLabel: "ChatGPT (OpenAI)",
    period: "Mid – Dec 2026",
    title: "Inline Writing & Code Blocks + Live 1.2 Voice",
    summary:
      "Canvas evolved into streamlined inline writing/code blocks inside chat alongside Live 1.2 voice, vision, and sound generation.",
    recommendedModel: "openai/gpt-5-mini",
    recommendedMode: "writing",
    recommendedEffort: "medium",
    samplePrompt: "Draft a crisp product launch announcement in a clean inline writing block with headline variants.",
  },
  {
    id: "gemini-dec-2026-helium-argon",
    provider: "gemini",
    providerLabel: "Google Gemini",
    period: "Nov – Dec 2026",
    title: "Gemini Helium, Titanium & Gemini 4 Argon",
    summary:
      "Fast Helium coding/reasoning models, Titanium security defense, Gemini 4 Argon deep agentic tasks, and Nano Banana 3 image editing.",
    recommendedModel: "google/gemini-2.5-pro",
    recommendedMode: "deep-research",
    recommendedEffort: "high",
    samplePrompt: "Run a deep multi-step breakdown of security risks and performance optimizations for our web stack.",
  },
  {
    id: "gemini-mid-2026-live-ui",
    provider: "gemini",
    providerLabel: "Google Gemini",
    period: "Jan – Mid 2026",
    title: "Gemini Live, Dictation & Expressive Structured Output",
    summary:
      "Expanded Gemini Live voice/text switching, OS-level dictation, Gmail/Workspace integrations, and rich visual tables/timelines.",
    recommendedModel: "google/gemini-2.5-flash",
    recommendedMode: "standard",
    recommendedEffort: "medium",
    samplePrompt: "Create a structured comparison table and action checklist for launching a daily productivity routine.",
  },
  {
    id: "claude-dec-2026-5-6",
    provider: "claude",
    providerLabel: "Anthropic Claude",
    period: "Sep – Dec 2026",
    title: "Claude Opus 5.6, Sonnet 5.6 & Effort Controls",
    summary:
      "1M-context 5.x generation models with fine-grained effort tuning, Claude Sheets/Whiteboards, Dictate Anywhere, and resumable outputs.",
    recommendedModel: "anthropic/claude-opus-4",
    recommendedMode: "coding",
    recommendedEffort: "high",
    samplePrompt: "Analyze a complex problem carefully: list assumptions, trade-offs, and a clean step-by-step implementation.",
  },
  {
    id: "claude-late-2026-duet-3d",
    provider: "claude",
    providerLabel: "Anthropic Claude",
    period: "Dec 2026",
    title: "Claude Duet & Parallel Project Threads",
    summary:
      "Proactive background task support, model/effort customization, and multi-thread project coordination.",
    recommendedModel: "anthropic/claude-sonnet-4",
    recommendedMode: "writing",
    recommendedEffort: "medium",
    samplePrompt: "Organize my weekly goals into parallel workstreams with priorities and clear next steps.",
  },
] as const;

export function sanitizeModelId(value: unknown): string {
  if (typeof value === "string" && AI_MODELS_2026.some((m) => m.id === value)) {
    return value;
  }
  return DEFAULT_MODEL_ID;
}

export function sanitizeEffort(value: unknown): ReasoningEffort {
  if (value === "low" || value === "medium" || value === "high") return value;
  return "medium";
}

export function sanitizeResponseMode(value: unknown): ResponseMode {
  if (value === "standard" || value === "deep-research" || value === "coding" || value === "writing") {
    return value;
  }
  return "standard";
}

export function getModelOption(modelId?: string): AiModelOption {
  return AI_MODELS_2026.find((m) => m.id === modelId) ?? AI_MODELS_2026[0];
}
