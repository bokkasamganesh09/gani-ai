import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

const { mockGetSession } = vi.hoisted(() => ({
  mockGetSession: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getSession: mockGetSession,
    },
  },
}));

import {
  AI_MODELS_2026,
  AI_UPDATES_2026,
  DEFAULT_MODEL_ID,
  sanitizeEffort,
  sanitizeModelId,
  sanitizeResponseMode,
} from "@/lib/aiModels";
import { loadAppSettings, saveAppSettings } from "@/lib/appSettings";
import { streamChat } from "@/lib/chat";
import { Updates2026Dialog } from "@/components/Updates2026Dialog";
import { SettingsDialog } from "@/components/SettingsDialog";
import { ChatSidebar } from "@/components/ChatSidebar";

describe("2026 AI models & updates catalog", () => {
  it("includes ChatGPT, Gemini, and Claude models and 2026 entries", () => {
    const providers = new Set(AI_MODELS_2026.map((m) => m.provider));
    expect(providers).toEqual(new Set(["gemini", "chatgpt", "claude"]));

    const updateProviders = new Set(AI_UPDATES_2026.map((u) => u.provider));
    expect(updateProviders).toEqual(new Set(["gemini", "chatgpt", "claude"]));
  });

  it("sanitizes invalid model, effort, and mode values safely", () => {
    expect(sanitizeModelId("invalid/model")).toBe(DEFAULT_MODEL_ID);
    expect(sanitizeModelId("openai/gpt-5")).toBe("openai/gpt-5");
    expect(sanitizeEffort("extreme")).toBe("medium");
    expect(sanitizeEffort("high")).toBe("high");
    expect(sanitizeResponseMode("unknown")).toBe("standard");
    expect(sanitizeResponseMode("deep-research")).toBe("deep-research");
  });

  it("persists and loads app settings in localStorage", () => {
    const store = new Map<string, string>();
    const memoryStorage: Storage = {
      get length() {
        return store.size;
      },
      clear: () => store.clear(),
      getItem: (key) => store.get(key) ?? null,
      key: (index) => Array.from(store.keys())[index] ?? null,
      removeItem: (key) => {
        store.delete(key);
      },
      setItem: (key, value) => {
        store.set(key, String(value));
      },
    };
    vi.stubGlobal("localStorage", memoryStorage);
    try {
      localStorage.clear();
      saveAppSettings({
        model: "anthropic/claude-opus-4",
        effort: "high",
        mode: "coding",
        memoryEnabled: false,
        customInstructions: "Answer in Telugu",
      });

      const loaded = loadAppSettings();
      expect(loaded).toEqual({
        model: "anthropic/claude-opus-4",
        effort: "high",
        mode: "coding",
        memoryEnabled: false,
        customInstructions: "Answer in Telugu",
      });
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe("Updates2026Dialog and SettingsDialog", () => {
  it("filters 2026 updates by provider and applies recommended settings", () => {
    const onTry = vi.fn();
    const onOpenChange = vi.fn();

    render(
      <Updates2026Dialog open={true} onOpenChange={onOpenChange} onTryUpdate={onTry} />,
    );

    expect(screen.getByText(/GPT-6\.3 Astra/i)).toBeInTheDocument();
    expect(screen.getByText(/Gemini Helium/i)).toBeInTheDocument();
    expect(screen.getByText(/Claude Opus 5\.6/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Claude" }));
    expect(screen.queryByText(/GPT-6\.3 Astra/i)).not.toBeInTheDocument();
    expect(screen.getByText(/Claude Opus 5\.6/i)).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole("button", { name: /Apply & Try/i })[0]);
    expect(onTry).toHaveBeenCalledWith(
      expect.objectContaining({
        provider: "claude",
        recommendedModel: "anthropic/claude-opus-4",
      }),
    );
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("updates model and reasoning effort from SettingsDialog", () => {
    const onUpdate = vi.fn();
    render(
      <SettingsDialog
        open={true}
        onOpenChange={vi.fn()}
        settings={{
          model: DEFAULT_MODEL_ID,
          effort: "medium",
          mode: "standard",
          memoryEnabled: true,
          customInstructions: "",
        }}
        onUpdate={onUpdate}
        onOpenShortcuts={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByText(/ChatGPT \(GPT-6\.3 Astra\)/i));
    expect(onUpdate).toHaveBeenCalledWith({ model: "openai/gpt-5" });

    fireEvent.click(screen.getByText("Deep"));
    expect(onUpdate).toHaveBeenCalledWith({ effort: "high" });
  });
});

describe("ChatSidebar search filtering", () => {
  it("filters conversations by search input", () => {
    render(
      <ChatSidebar
        conversations={[
          { id: "1", title: "Gemini 2026 notes", created_at: "t", updated_at: "t" },
          { id: "2", title: "React debugging", created_at: "t", updated_at: "t" },
        ]}
        activeId="1"
        onSelect={vi.fn()}
        onNew={vi.fn()}
        onDelete={vi.fn()}
        onRename={vi.fn()}
      />,
    );

    const searchInput = screen.getByLabelText("Search chats");
    fireEvent.change(searchInput, { target: { value: "gemini" } });

    expect(screen.getByText("Gemini 2026 notes")).toBeInTheDocument();
    expect(screen.queryByText("React debugging")).not.toBeInTheDocument();
  });
});

describe("streamChat forwards 2026 options", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("sends selected model, effort, mode, and customInstructions to chat Edge Function", async () => {
    mockGetSession.mockResolvedValueOnce({
      data: { session: { access_token: "jwt-token" } },
    });

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(encoder.encode('data: {"choices":[{"delta":{"content":"Hi"}}]}\n\n'));
        controller.enqueue(encoder.encode("data: [DONE]\n\n"));
        controller.close();
      },
    });

    const fetchMock = vi.fn().mockResolvedValueOnce({
      ok: true,
      body: stream,
    });
    vi.stubGlobal("fetch", fetchMock);

    const onDelta = vi.fn();
    const onDone = vi.fn();
    const onError = vi.fn();

    await streamChat({
      messages: [{ role: "user", content: "Hello" }],
      model: "openai/gpt-5",
      effort: "high",
      mode: "coding",
      customInstructions: "Use TypeScript",
      onDelta,
      onDone,
      onError,
    });

    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(onError).not.toHaveBeenCalled();
    expect(onDelta).toHaveBeenCalledWith("Hi");

    const [, init] = fetchMock.mock.calls[0];
    const body = JSON.parse(init.body as string);
    expect(body.model).toBe("openai/gpt-5");
    expect(body.effort).toBe("high");
    expect(body.mode).toBe("coding");
    expect(body.customInstructions).toBe("Use TypeScript");

    vi.unstubAllGlobals();
  });
});
