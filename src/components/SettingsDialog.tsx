import { Settings } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import {
  AI_MODELS_2026,
  EFFORT_LEVELS,
  RESPONSE_MODES,
  type ReasoningEffort,
  type ResponseMode,
} from "@/lib/aiModels";
import type { AppSettings } from "@/lib/appSettings";
import { cn } from "@/lib/utils";

interface SettingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  settings: AppSettings;
  onUpdate: (patch: Partial<AppSettings>) => void;
  onOpenShortcuts: () => void;
}

export function SettingsDialog({
  open,
  onOpenChange,
  settings,
  onUpdate,
  onOpenShortcuts,
}: SettingsDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto bg-background border-border">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-serif text-xl">
            <Settings className="w-5 h-5 text-primary" />
            Assistant Settings
          </DialogTitle>
          <DialogDescription>
            Configure your default 2026 AI model, reasoning effort, response mode, and memory.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 py-2">
          <div className="space-y-2">
            <Label className="text-xs font-medium text-foreground">Default AI Model</Label>
            <div className="grid grid-cols-1 gap-1.5">
              {AI_MODELS_2026.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onUpdate({ model: m.id })}
                  className={cn(
                    "flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left transition-colors",
                    settings.model === m.id
                      ? "border-primary bg-primary/10 text-foreground"
                      : "border-border bg-card text-muted-foreground hover:text-foreground",
                  )}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-foreground">{m.label}</div>
                    <div className="text-[11px] text-muted-foreground truncate">{m.description}</div>
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-secondary text-secondary-foreground shrink-0">
                    {m.badge}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label className="text-xs font-medium text-foreground">Reasoning Effort</Label>
            <div className="grid grid-cols-3 gap-2">
              {EFFORT_LEVELS.map((lvl) => (
                <button
                  key={lvl.value}
                  type="button"
                  onClick={() => onUpdate({ effort: lvl.value as ReasoningEffort })}
                  className={cn(
                    "rounded-lg border px-2.5 py-2 text-left transition-colors",
                    settings.effort === lvl.value
                      ? "border-primary bg-primary/10 text-foreground"
                      : "border-border bg-card text-muted-foreground hover:text-foreground",
                  )}
                >
                  <div className="text-xs font-medium">{lvl.label}</div>
                  <div className="text-[10px] text-muted-foreground">{lvl.hint}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label className="text-xs font-medium text-foreground">Response Mode</Label>
            <div className="grid grid-cols-2 gap-2">
              {RESPONSE_MODES.map((m) => (
                <button
                  key={m.value}
                  type="button"
                  onClick={() => onUpdate({ mode: m.value as ResponseMode })}
                  className={cn(
                    "rounded-lg border px-2.5 py-2 text-left transition-colors",
                    settings.mode === m.value
                      ? "border-primary bg-primary/10 text-foreground"
                      : "border-border bg-card text-muted-foreground hover:text-foreground",
                  )}
                >
                  <div className="text-xs font-medium">{m.label}</div>
                  <div className="text-[10px] text-muted-foreground">{m.hint}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 rounded-lg border border-border bg-card p-3">
            <div>
              <Label htmlFor="memory-toggle" className="text-xs font-medium text-foreground">
                Cross-Chat Memory
              </Label>
              <p className="text-[11px] text-muted-foreground">
                Include context from your recent conversations automatically.
              </p>
            </div>
            <Switch
              id="memory-toggle"
              checked={settings.memoryEnabled}
              onCheckedChange={(checked) => onUpdate({ memoryEnabled: checked })}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="custom-instructions" className="text-xs font-medium text-foreground">
              Custom Instructions
            </Label>
            <Textarea
              id="custom-instructions"
              value={settings.customInstructions}
              onChange={(e) => onUpdate({ customInstructions: e.target.value })}
              placeholder="e.g. Reply concisely, use TypeScript examples, or respond in Telugu..."
              rows={3}
              maxLength={1200}
            />
          </div>

          <div className="flex justify-between items-center pt-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                onOpenChange(false);
                onOpenShortcuts();
              }}
            >
              Keyboard Shortcuts (Ctrl+/)
            </Button>
            <Button type="button" size="sm" onClick={() => onOpenChange(false)}>
              Done
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
