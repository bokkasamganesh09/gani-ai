import {
  DEFAULT_MODEL_ID,
  sanitizeEffort,
  sanitizeModelId,
  sanitizeResponseMode,
  type ReasoningEffort,
  type ResponseMode,
} from "@/lib/aiModels";

export interface AppSettings {
  model: string;
  effort: ReasoningEffort;
  mode: ResponseMode;
  memoryEnabled: boolean;
  customInstructions: string;
}

const KEYS = {
  model: "gani_ai_model",
  effort: "gani_ai_effort",
  mode: "gani_ai_mode",
  memory: "gani_ai_memory_enabled",
  instructions: "gani_ai_custom_instructions",
} as const;

export function loadAppSettings(): AppSettings {
  if (typeof window === "undefined") {
    return {
      model: DEFAULT_MODEL_ID,
      effort: "medium",
      mode: "standard",
      memoryEnabled: true,
      customInstructions: "",
    };
  }
  try {
    return {
      model: sanitizeModelId(localStorage.getItem(KEYS.model)),
      effort: sanitizeEffort(localStorage.getItem(KEYS.effort)),
      mode: sanitizeResponseMode(localStorage.getItem(KEYS.mode)),
      memoryEnabled: localStorage.getItem(KEYS.memory) !== "false",
      customInstructions: localStorage.getItem(KEYS.instructions) ?? "",
    };
  } catch {
    return {
      model: DEFAULT_MODEL_ID,
      effort: "medium",
      mode: "standard",
      memoryEnabled: true,
      customInstructions: "",
    };
  }
}

export function saveAppSettings(settings: AppSettings): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(KEYS.model, sanitizeModelId(settings.model));
    localStorage.setItem(KEYS.effort, sanitizeEffort(settings.effort));
    localStorage.setItem(KEYS.mode, sanitizeResponseMode(settings.mode));
    localStorage.setItem(KEYS.memory, settings.memoryEnabled ? "true" : "false");
    localStorage.setItem(KEYS.instructions, settings.customInstructions.slice(0, 1200));
  } catch {
    // ignore storage errors
  }
}
