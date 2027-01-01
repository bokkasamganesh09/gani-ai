import "https://deno.land/std@0.224.0/dotenv/load.ts";
import { assertEquals, assertNotEquals, assert } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const SUPABASE_URL = Deno.env.get("VITE_SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("VITE_SUPABASE_PUBLISHABLE_KEY")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const BUCKET = "chat-attachments";

// Helper: create a test user via signUp and immediately sign in.
// Requires auto-confirm to be enabled in auth settings for tests to pass.
async function createTestClient(email: string, password: string) {
  const client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  const { error: signUpErr } = await client.auth.signUp({ email, password });
  if (signUpErr) throw new Error(`Sign-up failed for ${email}: ${signUpErr.message}`);
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`Auth failed for ${email}: ${error.message}`);
  return { client, userId: data.user!.id };
}

// Best-effort cleanup helpers — never throw, so they're safe in finally blocks.
// deno-lint-ignore no-explicit-any
async function safeRemove(client: SupabaseClient, paths: string[]) {
  try {
    await client.storage.from(BUCKET).remove(paths);
  } catch (_e) { /* ignore */ }
}

// deno-lint-ignore no-explicit-any
async function safeSignOut(client: SupabaseClient) {
  try {
    await client.auth.signOut();
  } catch (_e) { /* ignore */ }
}

async function safeDeleteUser(userId: string) {
  if (!SUPABASE_SERVICE_ROLE_KEY) return;
  try {
    const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    await admin.auth.admin.deleteUser(userId);
  } catch (_e) { /* ignore */ }
}

// Verify (with admin/service-role privileges, bypassing RLS) that none of the
// given paths still exist in the bucket. Throws an assertion error if any do,
// which surfaces cleanup failures even when the test body itself passed.
// If the service role key is unavailable, the check is skipped.
async function assertFilesRemoved(paths: string[]) {
  if (paths.length === 0 || !SUPABASE_SERVICE_ROLE_KEY) return;
  const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const stillPresent: string[] = [];
  for (const path of paths) {
    const { data, error } = await admin.storage.from(BUCKET).download(path);
    if (!error && data) stillPresent.push(path);
  }
  assert(
    stillPresent.length === 0,
    `Cleanup failed — files still exist in bucket: ${stillPresent.join(", ")}`,
  );
}

Deno.test({ name: "Storage security: user cannot list another user's files", sanitizeOps: false, sanitizeResources: false, fn: async () => {
  let userA: Awaited<ReturnType<typeof createTestClient>> | undefined;
  let userB: Awaited<ReturnType<typeof createTestClient>> | undefined;
  const uploadedPaths: string[] = [];
  try {
    userA = await createTestClient(`test-a-${Date.now()}@example.com`, "TestPassword123!");
    userB = await createTestClient(`test-b-${Date.now()}@example.com`, "TestPassword123!");

    // User A uploads a file into their folder
    const fileContent = new Blob(["hello"], { type: "text/plain" });
    const uploadPath = `${userA.userId}/test-file.txt`;
    const { error: uploadError } = await userA.client.storage
      .from(BUCKET)
      .upload(uploadPath, fileContent, { upsert: true });
    assertEquals(uploadError, null, "User A should be able to upload to their folder");
    uploadedPaths.push(uploadPath);

    // User B tries to list User A's folder
    const { data: listData } = await userB.client.storage
      .from(BUCKET)
      .list(userA.userId);

    const canSeeFiles = listData && listData.length > 0;
    assertEquals(canSeeFiles, false, "User B must NOT see User A's files");
  } finally {
    if (userA) await safeRemove(userA.client, uploadedPaths);
    if (userA) { await safeSignOut(userA.client); await safeDeleteUser(userA.userId); }
    if (userB) { await safeSignOut(userB.client); await safeDeleteUser(userB.userId); }
    await assertFilesRemoved(uploadedPaths);
  }
}});

Deno.test({ name: "Storage security: user cannot download another user's file", sanitizeOps: false, sanitizeResources: false, fn: async () => {
  let userA: Awaited<ReturnType<typeof createTestClient>> | undefined;
  let userB: Awaited<ReturnType<typeof createTestClient>> | undefined;
  const uploadedPaths: string[] = [];
  try {
    userA = await createTestClient(`test-c-${Date.now()}@example.com`, "TestPassword123!");
    userB = await createTestClient(`test-d-${Date.now()}@example.com`, "TestPassword123!");

    const fileContent = new Blob(["secret data"], { type: "text/plain" });
    const uploadPath = `${userA.userId}/secret.txt`;
    const { error: uploadError } = await userA.client.storage
      .from(BUCKET)
      .upload(uploadPath, fileContent, { upsert: true });
    assertEquals(uploadError, null, "User A should be able to upload");
    uploadedPaths.push(uploadPath);

    const { data: dlData, error: dlError } = await userB.client.storage
      .from(BUCKET)
      .download(uploadPath);
    const downloadFailed = dlError !== null || dlData === null;
    assertEquals(downloadFailed, true, "User B must NOT be able to download User A's file");

    const { data: signedData, error: signedError } = await userB.client.storage
      .from(BUCKET)
      .createSignedUrl(uploadPath, 60);
    const signedFailed = signedError !== null || signedData === null;
    assertEquals(signedFailed, true, "User B must NOT create signed URL for User A's file");
  } finally {
    if (userA) await safeRemove(userA.client, uploadedPaths);
    if (userA) { await safeSignOut(userA.client); await safeDeleteUser(userA.userId); }
    if (userB) { await safeSignOut(userB.client); await safeDeleteUser(userB.userId); }
    await assertFilesRemoved(uploadedPaths);
  }
}});

Deno.test({ name: "Storage security: user CAN access their own files", sanitizeOps: false, sanitizeResources: false, fn: async () => {
  let userA: Awaited<ReturnType<typeof createTestClient>> | undefined;
  const uploadedPaths: string[] = [];
  try {
    userA = await createTestClient(`test-e-${Date.now()}@example.com`, "TestPassword123!");

    const fileContent = new Blob(["my data"], { type: "text/plain" });
    const uploadPath = `${userA.userId}/my-file.txt`;

    const { error: uploadError } = await userA.client.storage
      .from(BUCKET)
      .upload(uploadPath, fileContent, { upsert: true });
    assertEquals(uploadError, null, "User should upload to own folder");
    uploadedPaths.push(uploadPath);

    const { data: listData } = await userA.client.storage
      .from(BUCKET)
      .list(userA.userId);
    const found = listData?.some((f) => f.name === "my-file.txt");
    assertEquals(found, true, "User should see their own files");

    const { data: dlData, error: dlError } = await userA.client.storage
      .from(BUCKET)
      .download(uploadPath);
    assertEquals(dlError, null, "User should download own file");
    assertNotEquals(dlData, null);
  } finally {
    if (userA) await safeRemove(userA.client, uploadedPaths);
    if (userA) { await safeSignOut(userA.client); await safeDeleteUser(userA.userId); }
    await assertFilesRemoved(uploadedPaths);
  }
}});