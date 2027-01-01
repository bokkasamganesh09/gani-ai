import { supabase } from "@/integrations/supabase/client";

export interface PersonalProfile {
  display_name?: string | null;
  role_title?: string | null;
  goals?: string | null;
  work_context?: string | null;
  personal_context?: string | null;
  preferences?: string | null;
}

export interface DailyTask {
  id: string;
  title: string;
  notes?: string | null;
  status: string;
  priority: string;
  due_date?: string | null;
  completed_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface DailyCheckin {
  id: string;
  checkin_date: string;
  mood?: string | null;
  energy?: number | null;
  top_priorities?: string | null;
  reflection?: string | null;
}

export async function getProfile(userId: string): Promise<PersonalProfile | null> {
  const { data } = await supabase
    .from("personal_profile")
    .select("display_name, role_title, goals, work_context, personal_context, preferences")
    .eq("user_id", userId)
    .maybeSingle();
  return (data as PersonalProfile) ?? null;
}

export async function upsertProfile(userId: string, patch: PersonalProfile) {
  const { error } = await supabase
    .from("personal_profile")
    .upsert({ user_id: userId, ...patch }, { onConflict: "user_id" });
  if (error) throw error;
}

export async function listTasks(userId: string): Promise<DailyTask[]> {
  const { data, error } = await supabase
    .from("daily_tasks")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as DailyTask[];
}

export async function addTask(userId: string, title: string, priority = "normal", due_date?: string | null) {
  const { error } = await supabase
    .from("daily_tasks")
    .insert({ user_id: userId, title, priority, due_date: due_date ?? null });
  if (error) throw error;
}

export async function toggleTask(id: string, done: boolean) {
  const { error } = await supabase
    .from("daily_tasks")
    .update({ status: done ? "done" : "pending", completed_at: done ? new Date().toISOString() : null })
    .eq("id", id);
  if (error) throw error;
}

export async function deleteTask(id: string) {
  const { error } = await supabase.from("daily_tasks").delete().eq("id", id);
  if (error) throw error;
}

export async function getTodayCheckin(userId: string): Promise<DailyCheckin | null> {
  const today = new Date().toISOString().slice(0, 10);
  const { data } = await supabase
    .from("daily_checkins")
    .select("*")
    .eq("user_id", userId)
    .eq("checkin_date", today)
    .maybeSingle();
  return (data as DailyCheckin) ?? null;
}

export async function upsertTodayCheckin(userId: string, patch: Partial<DailyCheckin>) {
  const today = new Date().toISOString().slice(0, 10);
  const { error } = await supabase
    .from("daily_checkins")
    .upsert(
      { user_id: userId, checkin_date: today, ...patch },
      { onConflict: "user_id,checkin_date" },
    );
  if (error) throw error;
}

export async function getRecentCheckins(userId: string, limit = 3): Promise<DailyCheckin[]> {
  const { data } = await supabase
    .from("daily_checkins")
    .select("*")
    .eq("user_id", userId)
    .order("checkin_date", { ascending: false })
    .limit(limit);
  return (data ?? []) as DailyCheckin[];
}

/** Build a compact personal-context block to inject as a system message in chat. */
export async function buildPersonalContext(userId: string): Promise<string | null> {
  const [profile, tasks, checkins] = await Promise.all([
    getProfile(userId),
    listTasks(userId),
    getRecentCheckins(userId, 3),
  ]);

  const lines: string[] = [];
  if (profile) {
    if (profile.display_name) lines.push(`Name: ${profile.display_name}`);
    if (profile.role_title) lines.push(`Role: ${profile.role_title}`);
    if (profile.goals) lines.push(`Goals: ${profile.goals}`);
    if (profile.work_context) lines.push(`Work context: ${profile.work_context}`);
    if (profile.personal_context) lines.push(`Personal context: ${profile.personal_context}`);
    if (profile.preferences) lines.push(`Communication preferences: ${profile.preferences}`);
  }

  const openTasks = tasks.filter((t) => t.status !== "done").slice(0, 10);
  if (openTasks.length) {
    lines.push("");
    lines.push("Open tasks:");
    for (const t of openTasks) {
      const due = t.due_date ? ` (due ${t.due_date})` : "";
      const pri = t.priority && t.priority !== "normal" ? ` [${t.priority}]` : "";
      lines.push(`- ${t.title}${pri}${due}`);
    }
  }

  if (checkins.length) {
    lines.push("");
    lines.push("Recent daily check-ins:");
    for (const c of checkins) {
      const bits = [
        c.mood ? `mood: ${c.mood}` : null,
        c.energy != null ? `energy: ${c.energy}/10` : null,
        c.top_priorities ? `priorities: ${c.top_priorities}` : null,
        c.reflection ? `reflection: ${c.reflection}` : null,
      ].filter(Boolean);
      if (bits.length) lines.push(`- ${c.checkin_date} — ${bits.join(" | ")}`);
    }
  }

  if (!lines.length) return null;
  return [
    "Personal context about the user you are assisting. Use it to tailor personal and professional recommendations, daily-task suggestions, and tone. Refer to it naturally; do not list it back unless asked.",
    "",
    ...lines,
  ].join("\n");
}