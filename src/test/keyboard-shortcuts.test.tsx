import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (key: string) => store.get(key) ?? null,
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    removeItem: (key: string) => {
      store.delete(key);
    },
    setItem: (key: string, value: string) => {
      store.set(key, String(value));
    },
  };
}

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
      getUser: vi.fn().mockResolvedValue({ data: { user: null } }),
      signOut: vi.fn().mockResolvedValue({ error: null }),
      onAuthStateChange: vi.fn(() => ({
        data: { subscription: { unsubscribe: vi.fn() } },
      })),
    },
    from: vi.fn(),
  },
}));

import Index from "@/pages/Index";

function renderIndex() {
  return render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Index />
    </MemoryRouter>,
  );
}

describe("KeyboardShortcutsDialog integration", () => {
  beforeEach(() => {
    const storage = createMemoryStorage();
    vi.stubGlobal("localStorage", storage);
    Object.defineProperty(window, "localStorage", { value: storage, configurable: true });
    document.documentElement.classList.remove("dark");
  });

  it("opens via the header button and toggles with Ctrl+/ and Cmd+/", () => {
    renderIndex();

    expect(screen.queryByText("Keyboard Shortcuts")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Keyboard shortcuts" }));
    expect(screen.getByText("Keyboard Shortcuts")).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "/", ctrlKey: true });
    expect(screen.queryByText("Keyboard Shortcuts")).not.toBeInTheDocument();

    fireEvent.keyDown(window, { key: "/", metaKey: true });
    expect(screen.getByText("Keyboard Shortcuts")).toBeInTheDocument();
  });

  it("focuses the chat input with / and toggles dark theme with Shift+D outside inputs", () => {
    renderIndex();

    const textarea = screen.getByPlaceholderText("Reply to Assistant…");
    expect(document.activeElement).not.toBe(textarea);

    fireEvent.keyDown(window, { key: "/" });
    expect(document.activeElement).toBe(textarea);

    // Typing inside the textarea must not trigger global theme toggle
    const initialDark = document.documentElement.classList.contains("dark");
    fireEvent.keyDown(textarea, { key: "D", shiftKey: true });
    expect(document.documentElement.classList.contains("dark")).toBe(initialDark);

    // Pressing Shift+D outside inputs toggles dark mode
    textarea.blur();
    fireEvent.keyDown(window, { key: "D", shiftKey: true });
    expect(document.documentElement.classList.contains("dark")).toBe(!initialDark);
  });
});
