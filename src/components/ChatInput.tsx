import { useState, useRef, useEffect, useCallback, type RefObject } from "react";
import {
  Send,
  Square,
  Paperclip,
  X,
  FileText,
  Camera,
  Check,
  Sparkles,
  MessageSquareText,
  Mic,
  MicOff,
  SlidersHorizontal,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { uploadFile, ACCEPTED_TYPES, MAX_FILE_SIZE } from "@/lib/storage";
import type { Attachment } from "@/lib/chat";
import { toast } from "sonner";
import { CameraCapture } from "@/components/CameraCapture";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import type { ImageOptions } from "@/lib/imageGen";
import { IMAGE_STYLES, ASPECT_RATIOS, sanitizeImageStyle, sanitizeAspectRatio } from "@/lib/imageGen";
import {
  AI_MODELS_2026,
  EFFORT_LEVELS,
  RESPONSE_MODES,
  getModelOption,
  type ReasoningEffort,
  type ResponseMode,
} from "@/lib/aiModels";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";

type ComposerMode = "chat" | "image";

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface ChatInputProps {
  onSend: (
    message: string,
    attachments?: Attachment[],
    imageOptions?: ImageOptions,
    mode?: ComposerMode,
  ) => void;
  onStop?: () => void;
  isLoading: boolean;
  disabled?: boolean;
  inputRef?: RefObject<HTMLTextAreaElement>;
  selectedModel?: string;
  onModelChange?: (modelId: string) => void;
  effort?: ReasoningEffort;
  onEffortChange?: (effort: ReasoningEffort) => void;
  responseMode?: ResponseMode;
  onResponseModeChange?: (mode: ResponseMode) => void;
  draftPrompt?: { text: string; nonce: number } | null;
}

export function ChatInput({
  onSend,
  onStop,
  isLoading,
  disabled,
  inputRef,
  selectedModel,
  onModelChange,
  effort = "medium",
  onEffortChange,
  responseMode = "standard",
  onResponseModeChange,
  draftPrompt,
}: ChatInputProps) {
  const { user } = useAuth();
  const [mode, setMode] = useState<ComposerMode>("chat");
  const [input, setInput] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const [imageStyle, setImageStyle] = useState<string>(
    () => sanitizeImageStyle(localStorage.getItem("imageStyle"), "localStorage"),
  );
  const [aspectRatio, setAspectRatio] = useState<string>(
    () => sanitizeAspectRatio(localStorage.getItem("aspectRatio"), "localStorage"),
  );
  const hydratedFromRemote = useRef(false);

  useEffect(() => {
    localStorage.setItem("imageStyle", sanitizeImageStyle(imageStyle, "state-write"));
  }, [imageStyle]);

  useEffect(() => {
    localStorage.setItem("aspectRatio", sanitizeAspectRatio(aspectRatio, "state-write"));
  }, [aspectRatio]);

  // Load from user profile when signed in
  useEffect(() => {
    if (!user) {
      hydratedFromRemote.current = false;
      return;
    }
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("user_preferences")
        .select("image_style, aspect_ratio")
        .eq("user_id", user.id)
        .maybeSingle();
      if (cancelled) return;
      if (data) {
        setImageStyle(sanitizeImageStyle(data.image_style, "supabase"));
        setAspectRatio(sanitizeAspectRatio(data.aspect_ratio, "supabase"));
      }
      hydratedFromRemote.current = true;
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  // Persist to user profile when signed in (after initial hydration)
  useEffect(() => {
    if (!user || !hydratedFromRemote.current) return;
    const t = setTimeout(() => {
      supabase
        .from("user_preferences")
        .upsert(
          {
            user_id: user.id,
            image_style: sanitizeImageStyle(imageStyle, "supabase-write"),
            aspect_ratio: sanitizeAspectRatio(aspectRatio, "supabase-write"),
          },
          { onConflict: "user_id" },
        )
        .then(() => {});
    }, 300);
    return () => clearTimeout(t);
  }, [user, imageStyle, aspectRatio]);
  const internalTextareaRef = useRef<HTMLTextAreaElement>(null);
  const textareaRef = inputRef ?? internalTextareaRef;
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (draftPrompt?.text) {
      setMode("chat");
      setInput(draftPrompt.text);
      textareaRef.current?.focus();
    }
  }, [draftPrompt, textareaRef]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  const toggleVoiceInput = () => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const win = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      toast.info("Voice dictation is not supported in this browser.");
      return;
    }
    const rec = new SpeechRec();
    rec.lang = navigator.language || "en-US";
    rec.interimResults = false;
    rec.continuous = false;
    rec.onresult = (event) => {
      const spoken = Array.from({ length: event.results.length })
        .map((_, idx) => event.results[idx]?.[0]?.transcript ?? "")
        .join(" ")
        .trim();
      if (spoken) {
        setInput((prev) => (prev.trim() ? `${prev.trim()} ${spoken}` : spoken));
      }
    };
    rec.onerror = () => {
      setListening(false);
      toast.error("Could not capture voice input.");
    };
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = Math.min(textareaRef.current.scrollHeight, 160) + "px";
    }
  }, [input, textareaRef]);

  useEffect(() => {
    const urls: string[] = [];
    files.forEach((file) => {
      if (file.type.startsWith("image/")) {
        urls.push(URL.createObjectURL(file));
      } else {
        urls.push("");
      }
    });
    setPreviews(urls);
    return () => urls.forEach((u) => u && URL.revokeObjectURL(u));
  }, [files]);

  const addFiles = (newFiles: FileList | null) => {
    if (!newFiles) return;
    const valid: File[] = [];
    Array.from(newFiles).forEach((f) => {
      if (f.size > MAX_FILE_SIZE) {
        toast.error(`${f.name} exceeds 10 MB limit`);
        return;
      }
      valid.push(f);
    });
    setFiles((prev) => [...prev, ...valid]);
  };

  const addFile = useCallback((file: File) => {
    setFiles((prev) => [...prev, file]);
  }, []);

  const removeFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async () => {
    if (isLoading && onStop) {
      onStop();
      return;
    }
    const trimmed = input.trim();
    if (!trimmed && files.length === 0) return;

    if (!user) {
      onSend(
        trimmed || "(attached files)",
        undefined,
        mode === "image" ? { style: imageStyle, aspectRatio } : undefined,
        mode,
      );
      return;
    }

    let attachments: Attachment[] | undefined;
    if (files.length > 0) {
      setUploading(true);
      try {
        attachments = await Promise.all(files.map(uploadFile));
      } catch (err) {
        toast.error("Failed to upload files");
        setUploading(false);
        return;
      }
      setUploading(false);
    }

    onSend(
      trimmed || "(attached files)",
      attachments,
      mode === "image" ? { style: imageStyle, aspectRatio } : undefined,
      mode,
    );
    setInput("");
    setFiles([]);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleCameraClick = () => {
    setCameraOpen(true);
  };

  const handleCameraCapture = useCallback((file: File) => {
    addFile(file);
    setCameraOpen(false);
  }, [addFile]);

  const isDisabled = disabled || uploading;
// Lines omitted

  const canSend = input.trim() || files.length > 0 || isLoading;

  return (
    <>
      {cameraOpen && (
        <CameraCapture
          onCapture={handleCameraCapture}
          onClose={() => setCameraOpen(false)}
        />
      )}
      <div className="bg-background px-4 pb-4 pt-2">
        <div className="max-w-3xl mx-auto">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center rounded-full border border-border bg-card p-1 shadow-sm">
                <button
                  type="button"
                  onClick={() => setMode("chat")}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors",
                    mode === "chat"
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <MessageSquareText className="h-3.5 w-3.5" />
                  Chat
                </button>
                <button
                  type="button"
                  onClick={() => setMode("image")}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors",
                    mode === "image"
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Create image
                </button>
              </div>
              {mode === "chat" && onModelChange && (
                <Popover>
                  <PopoverTrigger asChild>
                    <button
                      type="button"
                      className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors shadow-sm"
                      title="Select 2026 AI model, reasoning effort, and mode"
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5 text-primary" />
                      <span className="max-w-[170px] truncate text-foreground font-medium">
                        {getModelOption(selectedModel).label}
                      </span>
                      <span className="hidden sm:inline text-[11px] text-muted-foreground">
                        • {EFFORT_LEVELS.find((e) => e.value === effort)?.label}
                      </span>
                    </button>
                  </PopoverTrigger>
                  <PopoverContent align="start" className="w-80 p-3 space-y-3">
                    <div>
                      <p className="text-xs font-medium text-foreground mb-1.5">2026 AI Models</p>
                      <div className="space-y-1 max-h-48 overflow-y-auto pr-0.5">
                        {AI_MODELS_2026.map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => onModelChange(m.id)}
                            className={cn(
                              "w-full flex items-center justify-between gap-2 rounded-md px-2 py-1.5 text-xs text-left hover:bg-muted transition-colors",
                              selectedModel === m.id && "bg-muted text-foreground font-medium",
                            )}
                          >
                            <div className="min-w-0">
                              <div className="truncate">{m.label}</div>
                              <div className="text-[10px] text-muted-foreground truncate">{m.providerLabel}</div>
                            </div>
                            {selectedModel === m.id && <Check className="w-3.5 h-3.5 shrink-0 text-primary" />}
                          </button>
                        ))}
                      </div>
                    </div>
                    {onEffortChange && (
                      <div>
                        <p className="text-xs font-medium text-foreground mb-1.5">Reasoning Effort</p>
                        <div className="grid grid-cols-3 gap-1">
                          {EFFORT_LEVELS.map((lvl) => (
                            <button
                              key={lvl.value}
                              type="button"
                              onClick={() => onEffortChange(lvl.value)}
                              className={cn(
                                "rounded-md px-2 py-1 text-xs border transition-colors",
                                effort === lvl.value
                                  ? "bg-muted text-foreground font-medium border-border"
                                  : "border-transparent text-muted-foreground hover:bg-muted",
                              )}
                            >
                              {lvl.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                    {onResponseModeChange && (
                      <div>
                        <p className="text-xs font-medium text-foreground mb-1.5">Response Mode</p>
                        <div className="grid grid-cols-2 gap-1">
                          {RESPONSE_MODES.map((rm) => (
                            <button
                              key={rm.value}
                              type="button"
                              onClick={() => onResponseModeChange(rm.value)}
                              className={cn(
                                "rounded-md px-2 py-1 text-xs text-left border transition-colors truncate",
                                responseMode === rm.value
                                  ? "bg-muted text-foreground font-medium border-border"
                                  : "border-transparent text-muted-foreground hover:bg-muted",
                              )}
                            >
                              {rm.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </PopoverContent>
                </Popover>
              )}
            </div>
            {mode === "image" && (
              <p className="text-[11px] text-muted-foreground">
                Image prompt and style options are shown below.
              </p>
            )}
          </div>

          {files.length > 0 && (
            <div className="flex gap-2 mb-2 flex-wrap">
              {files.map((file, i) => (
                <div
                  key={i}
                  className="relative group/file flex items-center gap-2 bg-muted rounded-lg px-3 py-2 text-xs text-foreground max-w-[200px]"
                >
                  {file.type.startsWith("image/") && previews[i] ? (
                    <img
                      src={previews[i]}
                      alt={file.name}
                      className="w-8 h-8 rounded object-cover shrink-0"
                    />
                  ) : (
                    <FileText className="w-4 h-4 text-muted-foreground shrink-0" />
                  )}
                  <span className="truncate">{file.name}</span>
                  <button
                    onClick={() => removeFile(i)}
                    className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-destructive text-destructive-foreground flex items-center justify-center opacity-0 group-hover/file:opacity-100 transition-opacity"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div
            className={cn(
              "flex gap-2 items-end bg-card border border-border rounded-2xl p-2 shadow-sm focus-within:border-primary/40 focus-within:shadow-md transition-all",
              mode === "image" && "border-primary/30 bg-primary/5",
            )}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept={ACCEPTED_TYPES}
              multiple
              className="hidden"
              onChange={(e) => {
                addFiles(e.target.files);
                e.target.value = "";
              }}
            />
            <Button
              variant="ghost"
              size="icon"
              className="rounded-xl h-9 w-9 shrink-0 text-muted-foreground hover:text-foreground"
              onClick={handleCameraClick}
              disabled={isDisabled}
              title="Take photo"
            >
              <Camera className="w-4 h-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="rounded-xl h-9 w-9 shrink-0 text-muted-foreground hover:text-foreground"
              onClick={() => fileInputRef.current?.click()}
              disabled={isDisabled}
              title="Attach file"
            >
              <Paperclip className="w-4 h-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className={cn(
                "rounded-xl h-9 w-9 shrink-0 text-muted-foreground hover:text-foreground",
                listening && "text-primary bg-primary/10",
              )}
              onClick={toggleVoiceInput}
              disabled={isDisabled}
              title={listening ? "Stop voice dictation" : "Voice dictation"}
            >
              {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </Button>
            {mode === "image" && (
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="rounded-xl h-9 w-9 shrink-0 text-muted-foreground hover:text-foreground"
                    disabled={isDisabled}
                    title="Image creation options"
                  >
                    <Check className="w-4 h-4" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="start" className="w-72 p-3">
                  <div className="space-y-3">
                    <div>
                      <p className="text-xs font-medium text-foreground mb-1.5">Image style</p>
                      <div className="grid grid-cols-2 gap-1">
                        {IMAGE_STYLES.map((s) => (
                          <button
                            key={s.value}
                            type="button"
                            onClick={() => setImageStyle(sanitizeImageStyle(s.value))}
                            className={cn(
                              "flex items-center justify-between gap-1 rounded-md px-2 py-1.5 text-xs text-left hover:bg-muted transition-colors",
                              imageStyle === s.value && "bg-muted text-foreground font-medium",
                            )}
                          >
                            <span className="truncate">{s.label}</span>
                            {imageStyle === s.value && <Check className="w-3 h-3 shrink-0 text-primary" />}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <p className="text-xs font-medium text-foreground mb-1.5">Aspect ratio</p>
                      <div className="flex flex-wrap gap-1">
                        {ASPECT_RATIOS.map((r) => (
                          <button
                            key={r.value}
                            type="button"
                            onClick={() => setAspectRatio(sanitizeAspectRatio(r.value))}
                            className={cn(
                              "rounded-md px-2 py-1 text-xs hover:bg-muted transition-colors border border-transparent",
                              aspectRatio === r.value
                                ? "bg-muted text-foreground font-medium border-border"
                                : "text-muted-foreground",
                            )}
                            title={r.hint}
                          >
                            {r.label} <span className="text-muted-foreground">{r.hint}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                    <p className="text-[11px] text-muted-foreground italic">
                      Applied when you create an image.
                    </p>
                  </div>
                </PopoverContent>
              </Popover>
            )}
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={uploading ? "Uploading…" : mode === "image" ? "Describe the image you want…" : "Reply to Assistant…"}
              disabled={isDisabled}
              rows={1}
              className={cn(
                "flex-1 resize-none bg-transparent px-2 py-2 text-[15px] leading-relaxed text-foreground placeholder:text-muted-foreground focus:outline-none",
                mode === "image" && "min-h-[72px]",
              )}
            />
            <Button
              onClick={handleSubmit}
              disabled={isDisabled || !canSend}
              size="icon"
              className="rounded-xl h-9 w-9 shrink-0"
              variant={isLoading ? "destructive" : "default"}
            >
              {isLoading ? <Square className="w-4 h-4" /> : <Send className="w-4 h-4" />}
            </Button>
          </div>
          <p className="text-[11px] text-muted-foreground text-center mt-2 font-serif italic">
            Assistant can make mistakes. Verify important information.
          </p>
        </div>
      </div>
    </>
  );
}
