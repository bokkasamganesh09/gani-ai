import { logAnalyticsEvent } from "@/lib/analytics";
import { edgeFunctionHeaders, getRequiredAccessToken } from "@/lib/authSession";

const URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/generate-image`;

export const IMAGE_STYLES = [
  { value: "auto", label: "Auto" },
  { value: "photorealistic", label: "Photorealistic" },
  { value: "digital-art", label: "Digital art" },
  { value: "illustration", label: "Illustration" },
  { value: "anime", label: "Anime" },
  { value: "watercolor", label: "Watercolor" },
  { value: "oil-painting", label: "Oil painting" },
  { value: "sketch", label: "Pencil sketch" },
  { value: "3d-render", label: "3D render" },
  { value: "minimalist", label: "Minimalist" },
] as const;

export const ASPECT_RATIOS = [
  { value: "1:1", label: "Square", hint: "1:1" },
  { value: "16:9", label: "Landscape", hint: "16:9" },
  { value: "9:16", label: "Portrait", hint: "9:16" },
  { value: "4:3", label: "Standard", hint: "4:3" },
  { value: "3:4", label: "Tall", hint: "3:4" },
] as const;

export interface ImageOptions {
  style?: string;
  aspectRatio?: string;
}

export const DEFAULT_IMAGE_STYLE = "auto";
export const DEFAULT_ASPECT_RATIO = "1:1";

export function sanitizeImageStyle(value: unknown, source = "unknown"): string {
  const isString = typeof value === "string";
  const isValid = isString && IMAGE_STYLES.some((s) => s.value === value);
  if (!isValid && value != null && value !== "") {
    logInvalidPreference("image_style", value, DEFAULT_IMAGE_STYLE, source);
  }
  return isValid ? (value as string) : DEFAULT_IMAGE_STYLE;
}

export function sanitizeAspectRatio(value: unknown, source = "unknown"): string {
  const isString = typeof value === "string";
  const isValid = isString && ASPECT_RATIOS.some((r) => r.value === value);
  if (!isValid && value != null && value !== "") {
    logInvalidPreference("aspect_ratio", value, DEFAULT_ASPECT_RATIO, source);
  }
  return isValid ? (value as string) : DEFAULT_ASPECT_RATIO;
}

function logInvalidPreference(
  field: "image_style" | "aspect_ratio",
  received: unknown,
  fallback: string,
  source: string,
) {
  const event = {
    type: "invalid_preference",
    field,
    received: typeof received === "string" ? received.slice(0, 64) : typeof received,
    fallback,
    source,
    at: new Date().toISOString(),
  };
  console.warn("[analytics]", event);
  try {
    const key = "analytics_invalid_prefs";
    const existing = JSON.parse(localStorage.getItem(key) || "[]");
    existing.push(event);
    localStorage.setItem(key, JSON.stringify(existing.slice(-50)));
  } catch {
    // ignore storage errors
  }
  void logAnalyticsEvent("invalid_preference", event);
}

const TRIGGERS = [
  /^\s*(generate|create|make|draw|render|design|paint|produce|give me|show me)\s+(an?|the|me)?\s*(image|picture|photo|illustration|drawing|painting|art|artwork|logo|icon|poster|sketch|render)\s+(of|showing|with|for|about)?\s*/i,
  /^\s*(image|picture|photo|illustration)\s*[:-]\s*/i,
  /^\s*\/imagine\s+/i,
  /^\s*\/image\s+/i,
];

/** Detect if the user is asking for an image. Returns the cleaned prompt or null. */
export function isImageGenerationRequest(input: string): string | null {
  for (const re of TRIGGERS) {
    if (re.test(input)) {
      const cleaned = input.replace(re, "").trim();
      return cleaned || input.trim();
    }
  }
  return null;
}

function styleLabel(value?: string) {
  if (!value || value === "auto") return "";
  return IMAGE_STYLES.find((s) => s.value === value)?.label ?? "";
}

/** Augment the user prompt with style + aspect ratio hints for the model. */
export function buildImagePrompt(prompt: string, opts?: ImageOptions): string {
  const parts = [prompt.trim()];
  const style = styleLabel(opts?.style);
  if (style) parts.push(`Style: ${style}.`);
  if (opts?.aspectRatio) parts.push(`Aspect ratio: ${opts.aspectRatio}.`);
  return parts.join(" ");
}

export async function generateImage(
  prompt: string,
  opts?: ImageOptions,
  base64Images?: string[]
): Promise<{ imageUrl: string; text?: string }> {
  const accessToken = await getRequiredAccessToken("Please sign in to generate images");
  const finalPrompt = buildImagePrompt(prompt, opts);
  const resp = await fetch(URL, {
    method: "POST",
    headers: edgeFunctionHeaders(accessToken),
    body: JSON.stringify({ prompt: finalPrompt, aspectRatio: opts?.aspectRatio, style: opts?.style, base64Images }),
  });
  if (!resp.ok) {
    const data = await resp.json().catch(() => ({}));
    if (resp.status === 401) {
      throw new Error(data.error || "Session expired. Please sign in again.");
    }
    throw new Error(data.error || `Request failed (${resp.status})`);
  }
  return resp.json();
}