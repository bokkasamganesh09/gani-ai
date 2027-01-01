import { Keyboard } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface KeyboardShortcutsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const SHORTCUTS = [
  { keys: "/", action: "Focus chat input" },
  { keys: "Ctrl + /  or  Cmd + /", action: "Open keyboard shortcuts" },
  { keys: "Shift + D", action: "Toggle dark / light theme" },
  { keys: "Enter", action: "Send message" },
  { keys: "Shift + Enter", action: "Insert new line" },
  { keys: "Double-click chat", action: "Rename conversation in sidebar" },
] as const;

export function KeyboardShortcutsDialog({ open, onOpenChange }: KeyboardShortcutsDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm bg-background border-border">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-serif text-lg">
            <Keyboard className="w-4 h-4 text-primary" />
            Keyboard Shortcuts
          </DialogTitle>
          <DialogDescription>Quick controls across Gani-AI.</DialogDescription>
        </DialogHeader>
        <div className="space-y-2 py-2">
          {SHORTCUTS.map((s) => (
            <div
              key={s.keys}
              className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-3 py-2 text-xs"
            >
              <span className="text-muted-foreground">{s.action}</span>
              <kbd className="rounded bg-secondary px-2 py-0.5 font-mono text-[11px] text-secondary-foreground shrink-0">
                {s.keys}
              </kbd>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
