import { useState, useRef, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import { Plus, Trash2, MessageCircle, Search, Download } from "lucide-react";
import type { Conversation } from "@/lib/conversations";

interface ChatSidebarProps {
  conversations: Conversation[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onNew: () => void;
  onDelete: (id: string) => void;
  onRename: (id: string, title: string) => void;
  onExport?: () => void;
  canExport?: boolean;
}

export function ChatSidebar({
  conversations,
  activeId,
  onSelect,
  onNew,
  onDelete,
  onRename,
  onExport,
  canExport,
}: ChatSidebarProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const clickTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (editingId && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editingId]);

  const handleClick = useCallback(
    (conv: Conversation) => {
      if (clickTimerRef.current) {
        clearTimeout(clickTimerRef.current);
        clickTimerRef.current = null;
        // Double-click: start editing
        setEditingId(conv.id);
        setEditValue(conv.title);
      } else {
        clickTimerRef.current = setTimeout(() => {
          clickTimerRef.current = null;
          onSelect(conv.id);
        }, 250);
      }
    },
    [onSelect]
  );

  const confirmRename = useCallback(() => {
    if (editingId && editValue.trim()) {
      onRename(editingId, editValue.trim());
    }
    setEditingId(null);
  }, [editingId, editValue, onRename]);

  const cancelRename = useCallback(() => {
    setEditingId(null);
  }, []);

  return (
    <div className="w-72 bg-sidebar text-sidebar-foreground flex flex-col h-full shrink-0 border-r border-sidebar-border">
      <div className="px-4 pt-5 pb-3 flex items-center gap-2">
        <span className="text-xl text-primary">✦</span>
        <span className="font-serif text-lg text-foreground">Assistant</span>
      </div>
      <div className="px-3 pb-2 space-y-2">
        <div className="flex gap-1.5">
          <button
            onClick={onNew}
            className="flex-1 flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-sidebar-foreground hover:bg-sidebar-accent transition-colors border border-sidebar-border"
          >
            <Plus className="w-4 h-4" />
            New chat
          </button>
          {canExport && onExport && (
            <button
              type="button"
              onClick={onExport}
              title="Export active chat as Markdown"
              className="px-2.5 py-2 rounded-lg text-sidebar-foreground hover:bg-sidebar-accent transition-colors border border-sidebar-border"
            >
              <Download className="w-4 h-4" />
            </button>
          )}
        </div>
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search chats…"
            aria-label="Search chats"
            className="w-full rounded-lg border border-sidebar-border bg-background/60 pl-8 pr-2.5 py-1.5 text-xs text-foreground placeholder:text-muted-foreground outline-none focus:ring-1 focus:ring-ring"
          />
        </div>
      </div>
      <div className="px-3 pb-1">
        <p className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium px-1 py-1.5">
          Recents
        </p>
      </div>
      <div className="flex-1 overflow-y-auto px-2 pb-3 space-y-0.5">
        {conversations
          .filter((conv) => !searchQuery.trim() || conv.title.toLowerCase().includes(searchQuery.trim().toLowerCase()))
          .map((conv, i) => (
          <motion.div
            key={conv.id}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.03 }}
            onClick={() => handleClick(conv)}
            className={`w-full text-left px-3 py-2 rounded-lg text-sm flex items-center gap-2 group transition-colors cursor-pointer ${
              activeId === conv.id
                ? "bg-sidebar-accent text-foreground"
                : "text-sidebar-foreground/80 hover:bg-sidebar-accent/60 hover:text-foreground"
            }`}
          >
            <MessageCircle className="w-3.5 h-3.5 shrink-0 opacity-60" />
            {editingId === conv.id ? (
              <div className="flex-1 flex items-center gap-1 min-w-0" onClick={(e) => e.stopPropagation()}>
                <input
                  ref={inputRef}
                  value={editValue}
                  onChange={(e) => setEditValue(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") confirmRename();
                    if (e.key === "Escape") cancelRename();
                  }}
                  onBlur={confirmRename}
                  className="flex-1 min-w-0 bg-background border border-border rounded px-1.5 py-0.5 text-sm text-foreground outline-none focus:ring-1 focus:ring-ring"
                />
              </div>
            ) : (
              <span className="truncate flex-1">{conv.title}</span>
            )}
            {editingId !== conv.id && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete(conv.id);
                }}
                className="opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-destructive/10"
              >
                <Trash2 className="w-3.5 h-3.5 text-destructive" />
              </button>
            )}
          </motion.div>
        ))}
        {conversations.length === 0 && (
          <p className="text-xs text-muted-foreground text-center py-8 italic font-serif">Your chats will appear here</p>
        )}
      </div>
    </div>
  );
}
