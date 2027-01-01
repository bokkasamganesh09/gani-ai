import { useState } from "react";
import { Sparkles, ArrowUpRight } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  AI_UPDATES_2026,
  type AiProvider,
  type AiUpdate2026Entry,
} from "@/lib/aiModels";
import { cn } from "@/lib/utils";

interface Updates2026DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onTryUpdate: (entry: AiUpdate2026Entry) => void;
}

const PROVIDER_TABS: ReadonlyArray<{ value: "all" | AiProvider; label: string }> = [
  { value: "all", label: "All (2026)" },
  { value: "chatgpt", label: "ChatGPT" },
  { value: "gemini", label: "Gemini" },
  { value: "claude", label: "Claude" },
];

export function Updates2026Dialog({ open, onOpenChange, onTryUpdate }: Updates2026DialogProps) {
  const [filter, setFilter] = useState<"all" | AiProvider>("all");

  const visible = filter === "all"
    ? AI_UPDATES_2026
    : AI_UPDATES_2026.filter((item) => item.provider === filter);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[85vh] flex flex-col bg-background border-border">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-serif text-xl">
            <Sparkles className="w-5 h-5 text-primary" />
            2026 AI Updates Hub (Jan – Dec 2026)
          </DialogTitle>
          <DialogDescription>
            Integrated capabilities and model presets from ChatGPT, Google Gemini, and Anthropic Claude.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap gap-1.5 pb-2 border-b border-border/60">
          {PROVIDER_TABS.map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => setFilter(tab.value)}
              className={cn(
                "px-3 py-1 rounded-full text-xs font-medium border transition-colors",
                filter === tab.value
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-card text-muted-foreground border-border hover:text-foreground",
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto space-y-3 pr-1 py-2">
          {visible.map((entry) => (
            <div
              key={entry.id}
              className="rounded-xl border border-border bg-card p-4 space-y-2"
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-secondary text-secondary-foreground">
                    {entry.providerLabel}
                  </span>
                  <span className="text-[11px] text-muted-foreground">{entry.period}</span>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs gap-1"
                  onClick={() => {
                    onTryUpdate(entry);
                    onOpenChange(false);
                  }}
                >
                  Apply &amp; Try
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Button>
              </div>
              <h3 className="text-sm font-semibold text-foreground">{entry.title}</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">{entry.summary}</p>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
