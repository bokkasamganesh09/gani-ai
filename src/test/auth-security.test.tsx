import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const {
  mockGetSession,
  mockGetUser,
  mockSignInWithOAuth,
  mockOnAuthStateChange,
  mockFrom,
  mockInsert,
  mockSelect,
  mockSingle,
} = vi.hoisted(() => {
  const mockSingle = vi.fn();
  const mockSelect = vi.fn(() => ({ single: mockSingle }));
  const mockInsert = vi.fn(() => ({ select: mockSelect }));
  const mockFrom = vi.fn(() => ({ insert: mockInsert }));
  return {
    mockGetSession: vi.fn(),
    mockGetUser: vi.fn(),
    mockSignInWithOAuth: vi.fn(),
    mockOnAuthStateChange: vi.fn(() => ({
      data: { subscription: { unsubscribe: vi.fn() } },
    })),
    mockFrom,
    mockInsert,
    mockSelect,
    mockSingle,
  };
});

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getSession: mockGetSession,
      getUser: mockGetUser,
      signInWithOAuth: mockSignInWithOAuth,
      signInWithPassword: vi.fn(),
      signUp: vi.fn(),
      updateUser: vi.fn(),
      onAuthStateChange: mockOnAuthStateChange,
    },
    from: mockFrom,
  },
}));

import { oauthReturnPath } from "@/lib/oauth-return-path";
import {
  AuthRequiredError,
  edgeFunctionHeaders,
  getOptionalAccessToken,
  getRequiredAccessToken,
} from "@/lib/authSession";
import { createConversation } from "@/lib/conversations";
import Auth from "@/pages/Auth";

describe("oauthReturnPath", () => {
  it("allows safe internal and OAuth consent paths", () => {
    expect(oauthReturnPath("/me")).toBe("/me");
    expect(oauthReturnPath("/.lovable/oauth/consent?authorization_id=abc")).toBe(
      "/.lovable/oauth/consent?authorization_id=abc",
    );
  });

  it("blocks external and protocol-relative redirects", () => {
    expect(oauthReturnPath("https://evil.example")).toBe("/");
    expect(oauthReturnPath("//evil.example")).toBe("/");
    expect(oauthReturnPath("/\nevil")).toBe("/");
    expect(oauthReturnPath(null)).toBe("/");
  });
});

describe("authSession helpers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("throws AuthRequiredError when session is missing", async () => {
    mockGetSession.mockResolvedValueOnce({ data: { session: null } });
    await expect(getOptionalAccessToken()).resolves.toBeNull();
    mockGetSession.mockResolvedValueOnce({ data: { session: null } });
    await expect(getRequiredAccessToken()).rejects.toBeInstanceOf(AuthRequiredError);
  });

  it("uses session access_token in Bearer Authorization header", async () => {
    mockGetSession.mockResolvedValueOnce({
      data: { session: { access_token: "user-jwt-123" } },
    });
    const token = await getRequiredAccessToken();
    expect(token).toBe("user-jwt-123");
    const headers = edgeFunctionHeaders(token);
    expect(headers.Authorization).toBe("Bearer user-jwt-123");
    expect(headers["Content-Type"]).toBe("application/json");
  });
});

describe("createConversation user_id enforcement", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects creating a conversation when unauthenticated", async () => {
    mockGetUser.mockResolvedValueOnce({ data: { user: null }, error: null });
    await expect(createConversation("Test")).rejects.toThrow(/signed in/i);
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("inserts explicit user_id when authenticated", async () => {
    mockGetUser.mockResolvedValueOnce({ data: { user: { id: "user-123" } }, error: null });
    mockSingle.mockResolvedValueOnce({
      data: { id: "conv-1", title: "Hello", created_at: "t", updated_at: "t" },
      error: null,
    });
    const conv = await createConversation("Hello");
    expect(conv.id).toBe("conv-1");
    expect(mockFrom).toHaveBeenCalledWith("conversations");
    expect(mockInsert).toHaveBeenCalledWith({ title: "Hello", user_id: "user-123" });
  });
});

describe("Auth page OAuth and recovery flows", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetSession.mockResolvedValue({ data: { session: null } });
    mockSignInWithOAuth.mockResolvedValue({ error: null });
  });

  it("renders Google OAuth and Forgot password link and preserves next on OAuth", async () => {
    render(
      <MemoryRouter initialEntries={["/auth?next=%2F.lovable%2Foauth%2Fconsent%3Fauthorization_id%3D99"]}>
        <Auth />
      </MemoryRouter>,
    );

    expect(screen.getByRole("link", { name: /forgot password/i })).toHaveAttribute(
      "href",
      "/forgot-password",
    );

    const googleBtn = screen.getByRole("button", { name: /continue with google/i });
    fireEvent.click(googleBtn);

    await waitFor(() => {
      expect(mockSignInWithOAuth).toHaveBeenCalledWith({
        provider: "google",
        options: {
          redirectTo: expect.stringContaining(
            "/auth?next=%2F.lovable%2Foauth%2Fconsent%3Fauthorization_id%3D99",
          ),
        },
      });
    });
  });

  it("shows password update form during recovery flow", async () => {
    render(
      <MemoryRouter initialEntries={["/auth?type=recovery"]}>
        <Auth />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(mockGetSession).toHaveBeenCalled();
    });
    expect(screen.getByRole("heading", { name: /set a new password/i })).toBeInTheDocument();
    expect(screen.getByPlaceholderText("New password")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Confirm new password")).toBeInTheDocument();
  });
});
