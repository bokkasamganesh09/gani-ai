import { useEffect, useState } from "react";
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

export const KeyboardShortcutsDialog = ({ open, onOpenChange }: KeyboardShortcutsDialogProps) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "/") {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onOpenChange]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Keyboard Shortcuts</DialogTitle>
          <DialogDescription>Quickly navigate and interact with Gani-AI.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3 py-2 text-sm">
          <div className="flex justify-between items-center py-1 border-b border-border/50">
            <span className="text-muted-foreground">Toggle Shortcuts Guide</span>
            <kbd className="px-2 py-1 bg-muted rounded text-xs font-mono">Ctrl / Cmd + /</kbd>
          </div>
          <div className="flex justify-between items-center py-1 border-b border-border/50">
            <span className="text-muted-foreground">Focus Chat Input</span>
            <kbd className="px-2 py-1 bg-muted rounded text-xs font-mono">Escape / /</kbd>
          </div>
          <div className="flex justify-between items-center py-1">
            <span className="text-muted-foreground">Toggle Dark Theme</span>
            <kbd className="px-2 py-1 bg-muted rounded text-xs font-mono">Shift + D</kbd>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
