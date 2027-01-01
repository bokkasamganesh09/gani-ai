import { motion } from "framer-motion";
import ReactMarkdown from "react-markdown";
import { Check, Copy, Pencil, RefreshCw, X, FileText, ExternalLink, Volume2, VolumeX } from "lucide-react";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { oneDark, oneLight } from "react-syntax-highlighter/dist/esm/styles/prism";
import type { Message } from "@/lib/chat";
import { useTheme } from "@/hooks/useTheme";
import { useState, useCallback, useRef, useEffect } from "react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";

interface ChatMessageProps {
  message: Message;
  isStreaming?: boolean;
  isLastAssistant?: boolean;
  onEdit?: (newContent: string) => void;
  onRegenerate?: () => void;
}

interface CodeBlockProps {
  language: string;
  code: string;
  isDark: boolean;
}

const safeMarkdownUrl = (url: string) => {
  if (/^https?:\/\//i.test(url)) return url;
  if (/^data:image\//i.test(url)) return url;
  return "";
};

function CodeBlock({ language, code, isDark }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy:", err);
    }
  }, [code]);

  return (
    <div className="relative group">
      <div className="absolute top-2 right-2 z-10">
        <button
          onClick={handleCopy}
          className="flex items-center gap-1.5 px-2 py-1 rounded bg-secondary/80 hover:bg-secondary text-secondary-foreground text-xs font-medium transition-all opacity-0 group-hover:opacity-100 focus:opacity-100"
          aria-label={copied ? "Copied" : "Copy code"}
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <SyntaxHighlighter
        style={isDark ? oneDark : oneLight}
        language={language}
        PreTag="div"
        customStyle={{
          borderRadius: "0.5rem",
          fontSize: "0.875rem",
          padding: "1rem",
          paddingTop: "2.5rem",
        }}
      >
        {code}
      </SyntaxHighlighter>
    </div>
  );
}

export function ChatMessage({ message, isStreaming, isLastAssistant, onEdit, onRegenerate }: ChatMessageProps) {
  const isUser = message.role === "user";
  const { dark } = useTheme();
  const [isEditing, setIsEditing] = useState(false);
  const [editContent, setEditContent] = useState(message.content);
  const [speaking, setSpeaking] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const supportsSpeech = typeof window !== "undefined" && "speechSynthesis" in window;

  useEffect(() => {
    return () => {
      if (speaking && supportsSpeech) {
        window.speechSynthesis.cancel();
      }
    };
  }, [speaking, supportsSpeech]);

  const toggleSpeak = () => {
    if (!supportsSpeech) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(message.content);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  useEffect(() => {
    if (isEditing && textareaRef.current) {
      textareaRef.current.focus();
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = textareaRef.current.scrollHeight + "px";
    }
  }, [isEditing]);

  const handleEditSubmit = () => {
    const trimmed = editContent.trim();
    if (trimmed && trimmed !== message.content && onEdit) {
      onEdit(trimmed);
    }
    setIsEditing(false);
  };

  const handleEditCancel = () => {
    setEditContent(message.content);
    setIsEditing(false);
  };

  const handleEditKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleEditSubmit();
    }
    if (e.key === "Escape") {
      handleEditCancel();
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: "easeOut" }}
      className={`group/msg flex w-full ${isUser ? "justify-end" : "justify-start"}`}
    >
      <div className={`flex flex-col gap-1.5 ${isUser ? "max-w-[80%] items-end" : "max-w-full w-full"}`}>
        <div
          className={
            isUser
              ? "rounded-2xl rounded-br-md px-4 py-2.5 bg-chat-user text-chat-user-foreground"
              : "text-chat-assistant-foreground"
          }
        >
          {isEditing ? (
            <div className="flex flex-col gap-2">
              <textarea
                ref={textareaRef}
                value={editContent}
                onChange={(e) => {
                  setEditContent(e.target.value);
                  e.target.style.height = "auto";
                  e.target.style.height = e.target.scrollHeight + "px";
                }}
                onKeyDown={handleEditKeyDown}
                className="w-full resize-none bg-transparent text-sm focus:outline-none min-h-[2rem]"
                rows={1}
              />
              <div className="flex gap-2 justify-end">
                <Button variant="ghost" size="sm" onClick={handleEditCancel} className="h-7 px-2 text-xs">
                  <X className="w-3 h-3 mr-1" />
                  Cancel
                </Button>
                <Button size="sm" onClick={handleEditSubmit} className="h-7 px-2 text-xs" disabled={!editContent.trim()}>
                  <Check className="w-3 h-3 mr-1" />
                  Save
                </Button>
              </div>
            </div>
          ) : (
            <div className={`prose prose-sm max-w-none prose-p:my-2 prose-headings:my-3 prose-pre:my-3 prose-ul:my-2 prose-ol:my-2 prose-headings:font-serif prose-headings:font-normal ${isUser ? "" : "prose-p:leading-relaxed"}`}>
              <ReactMarkdown
                urlTransform={safeMarkdownUrl}
                components={{
                  code({ className, children, ...props }) {
                    const match = /language-(\w+)/.exec(className || "");
                    const isInline = !match;
                    const codeContent = String(children).replace(/\n$/, "");

                    if (isInline) {
                      return (
                        <code className="bg-secondary/50 px-1.5 py-0.5 rounded text-sm font-mono" {...props}>
                          {children}
                        </code>
                      );
                    }

                    return <CodeBlock language={match[1]} code={codeContent} isDark={dark} />;
                  },
                }}
              >
                {message.content}
              </ReactMarkdown>
            </div>
          )}
          {/* Attachments */}
          {message.attachments && message.attachments.length > 0 && (
            <div className={`flex flex-col gap-2 ${message.content ? "mt-2 pt-2 border-t border-border/40" : ""}`}>
              {message.attachments.map((att, i) =>
                att.type.startsWith("image/") ? (
                  <a key={i} href={att.url} target="_blank" rel="noopener noreferrer">
                    <img
                      src={att.url}
                      alt={att.name}
                      className="max-w-[240px] max-h-[180px] rounded-lg object-cover hover:opacity-90 transition-opacity"
                    />
                  </a>
                ) : (
                  <a
                    key={i}
                    href={att.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 text-xs text-primary hover:underline"
                  >
                    <FileText className="w-4 h-4 shrink-0" />
                    <span className="truncate max-w-[180px]">{att.name}</span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                )
              )}
            </div>
          )}
          {isStreaming && (
            <motion.span
              animate={{ opacity: [1, 0] }}
              transition={{ duration: 0.5, repeat: Infinity, repeatType: "reverse" }}
              className="inline-block w-1.5 h-4 bg-current ml-0.5 rounded-full"
            />
          )}
        </div>
        <div className={`flex items-center gap-1 ${isUser ? "self-end" : "self-start"}`}>
          {message.created_at && (
            <TooltipProvider delayDuration={100}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className="text-[10px] text-muted-foreground opacity-0 group-hover/msg:opacity-100 transition-opacity cursor-default">
                    {new Date(message.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </span>
                </TooltipTrigger>
                <TooltipContent side="bottom">
                  <p>{new Date(message.created_at).toLocaleString()}</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}
          {isUser && onEdit && !isStreaming && !isEditing && (
            <TooltipProvider delayDuration={300}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    onClick={() => setIsEditing(true)}
                    className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-secondary/60 opacity-0 group-hover/msg:opacity-100 transition-all"
                  >
                    <Pencil className="w-3 h-3" />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="bottom"><p>Edit message</p></TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}
          {!isUser && !isStreaming && supportsSpeech && message.content.trim() && (
            <TooltipProvider delayDuration={300}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={toggleSpeak}
                    className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-secondary/60 opacity-0 group-hover/msg:opacity-100 transition-all"
                    aria-label={speaking ? "Stop reading aloud" : "Read aloud"}
                  >
                    {speaking ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
                  </button>
                </TooltipTrigger>
                <TooltipContent side="bottom">
                  <p>{speaking ? "Stop audio" : "Read aloud"}</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}
          {!isUser && isLastAssistant && onRegenerate && !isStreaming && (
            <TooltipProvider delayDuration={300}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    onClick={onRegenerate}
                    className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-secondary/60 opacity-0 group-hover/msg:opacity-100 transition-all"
                  >
                    <RefreshCw className="w-3 h-3" />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="bottom"><p>Regenerate response</p></TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}
        </div>
      </div>
    </motion.div>
  );
}
