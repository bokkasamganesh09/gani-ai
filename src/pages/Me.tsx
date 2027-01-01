import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Plus, Trash2, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import {
  getProfile,
  upsertProfile,
  listTasks,
  addTask,
  toggleTask,
  deleteTask,
  getTodayCheckin,
  upsertTodayCheckin,
  type DailyTask,
  type DailyCheckin,
  type PersonalProfile,
} from "@/lib/personalContext";

const Me = () => {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  const [profile, setProfile] = useState<PersonalProfile>({});
  const [tasks, setTasks] = useState<DailyTask[]>([]);
  const [newTask, setNewTask] = useState("");
  const [checkin, setCheckin] = useState<Partial<DailyCheckin>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!loading && !user) navigate("/auth");
  }, [user, loading, navigate]);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const [p, t, c] = await Promise.all([
        getProfile(user.id),
        listTasks(user.id),
        getTodayCheckin(user.id),
      ]);
      if (p) setProfile(p);
      setTasks(t);
      if (c) setCheckin(c);
    })().catch((e) => toast.error(e.message));
  }, [user]);

  const saveProfile = async () => {
    if (!user) return;
    setSaving(true);
    try {
      await upsertProfile(user.id, profile);
      toast.success("Profile saved");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleAddTask = async () => {
    if (!user || !newTask.trim()) return;
    try {
      await addTask(user.id, newTask.trim());
      setNewTask("");
      setTasks(await listTasks(user.id));
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const handleToggleTask = async (t: DailyTask) => {
    const done = t.status !== "done";
    setTasks((prev) => prev.map((x) => (x.id === t.id ? { ...x, status: done ? "done" : "pending" } : x)));
    try {
      await toggleTask(t.id, done);
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const handleDeleteTask = async (id: string) => {
    setTasks((prev) => prev.filter((x) => x.id !== id));
    try {
      await deleteTask(id);
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const saveCheckin = async () => {
    if (!user) return;
    setSaving(true);
    try {
      await upsertTodayCheckin(user.id, checkin);
      toast.success("Check-in saved");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  if (loading || !user) return null;

  return (
    <div className="min-h-screen bg-background">
      <header className="px-4 py-3 flex items-center gap-3 border-b border-border/40">
        <Button variant="ghost" size="icon" onClick={() => navigate("/")}>
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <h1 className="font-serif text-xl">My profile & tasks</h1>
      </header>

      <main className="max-w-2xl mx-auto p-4 md:p-6 space-y-6">
        <Card className="p-5 space-y-4">
          <div>
            <h2 className="font-serif text-lg">About you</h2>
            <p className="text-sm text-muted-foreground">
              The assistant uses this to personalize suggestions for daily life and work.
            </p>
          </div>
          <div className="grid gap-3">
            <div>
              <Label>Name</Label>
              <Input
                value={profile.display_name ?? ""}
                onChange={(e) => setProfile({ ...profile, display_name: e.target.value })}
                placeholder="What should I call you?"
              />
            </div>
            <div>
              <Label>Role / occupation</Label>
              <Input
                value={profile.role_title ?? ""}
                onChange={(e) => setProfile({ ...profile, role_title: e.target.value })}
                placeholder="e.g. Product designer, student, founder"
              />
            </div>
            <div>
              <Label>Goals</Label>
              <Textarea
                value={profile.goals ?? ""}
                onChange={(e) => setProfile({ ...profile, goals: e.target.value })}
                placeholder="What are you working toward right now?"
                rows={3}
              />
            </div>
            <div>
              <Label>Work context</Label>
              <Textarea
                value={profile.work_context ?? ""}
                onChange={(e) => setProfile({ ...profile, work_context: e.target.value })}
                placeholder="Industry, tools, current projects, team size…"
                rows={3}
              />
            </div>
            <div>
              <Label>Personal context</Label>
              <Textarea
                value={profile.personal_context ?? ""}
                onChange={(e) => setProfile({ ...profile, personal_context: e.target.value })}
                placeholder="Hobbies, routines, family, anything to keep in mind"
                rows={3}
              />
            </div>
            <div>
              <Label>Communication preferences</Label>
              <Textarea
                value={profile.preferences ?? ""}
                onChange={(e) => setProfile({ ...profile, preferences: e.target.value })}
                placeholder="e.g. concise answers, give examples, push back on weak ideas"
                rows={2}
              />
            </div>
          </div>
          <Button onClick={saveProfile} disabled={saving}>Save profile</Button>
        </Card>

        <Card className="p-5 space-y-4">
          <div>
            <h2 className="font-serif text-lg">Daily tasks</h2>
            <p className="text-sm text-muted-foreground">The assistant sees your open tasks when giving advice.</p>
          </div>
          <div className="flex gap-2">
            <Input
              value={newTask}
              onChange={(e) => setNewTask(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleAddTask()}
              placeholder="Add a task…"
            />
            <Button onClick={handleAddTask} size="icon"><Plus className="w-4 h-4" /></Button>
          </div>
          <ul className="space-y-2">
            {tasks.length === 0 && (
              <li className="text-sm text-muted-foreground">No tasks yet.</li>
            )}
            {tasks.map((t) => (
              <li key={t.id} className="flex items-center gap-3 group">
                <Checkbox checked={t.status === "done"} onCheckedChange={() => handleToggleTask(t)} />
                <span className={`flex-1 text-sm ${t.status === "done" ? "line-through text-muted-foreground" : ""}`}>
                  {t.title}
                </span>
                <Button
                  variant="ghost"
                  size="icon"
                  className="opacity-0 group-hover:opacity-100"
                  onClick={() => handleDeleteTask(t.id)}
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </li>
            ))}
          </ul>
        </Card>

        <Card className="p-5 space-y-4">
          <div>
            <h2 className="font-serif text-lg">Today's check-in</h2>
            <p className="text-sm text-muted-foreground">A quick reflection so the assistant knows where you're at.</p>
          </div>
          <div className="grid gap-3">
            <div>
              <Label>Mood</Label>
              <Input
                value={checkin.mood ?? ""}
                onChange={(e) => setCheckin({ ...checkin, mood: e.target.value })}
                placeholder="e.g. focused, tired, anxious, optimistic"
              />
            </div>
            <div>
              <Label>Energy (1-10)</Label>
              <Input
                type="number"
                min={1}
                max={10}
                value={checkin.energy ?? ""}
                onChange={(e) =>
                  setCheckin({ ...checkin, energy: e.target.value ? Number(e.target.value) : null })
                }
              />
            </div>
            <div>
              <Label>Top priorities for today</Label>
              <Textarea
                value={checkin.top_priorities ?? ""}
                onChange={(e) => setCheckin({ ...checkin, top_priorities: e.target.value })}
                rows={2}
              />
            </div>
            <div>
              <Label>Reflection / notes</Label>
              <Textarea
                value={checkin.reflection ?? ""}
                onChange={(e) => setCheckin({ ...checkin, reflection: e.target.value })}
                rows={3}
              />
            </div>
          </div>
          <Button onClick={saveCheckin} disabled={saving}>
            <Check className="w-4 h-4 mr-1" /> Save today's check-in
          </Button>
        </Card>
      </main>
    </div>
  );
};

export default Me;