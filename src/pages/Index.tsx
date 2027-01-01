import { useState, useRef, useCallback, useEffect } from "react";
import { Menu, Moon, Sun, LogIn, LogOut, User, Settings, UserCog } from "lucide-react";
import { ChatMessage } from "@/components/ChatMessage";
import { ChatInput } from "@/components/ChatInput";
import { ChatSidebar } from "@/components/ChatSidebar";
import { TypingIndicator } from "@/components/TypingIndicator";
import { WelcomeScreen } from "@/components/WelcomeScreen";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useIsMobile } from "@/hooks/use-mobile";
import { Button } from "@/components/ui/button";
import { streamChat, imageUrlToBase64, type Message, type Attachment } from "@/lib/chat";
import { generateImage, isImageGenerationRequest, type ImageOptions } from "@/lib/imageGen";
import { buildPersonalContext } from "@/lib/personalContext";
import { buildConversationMemory } from "@/lib/conversationMemory";
import { useTheme } from "@/hooks/useTheme";
import { useAuth } from "@/hooks/useAuth";
import { getApi } from "@/lib/conversationApi";
import type { Conversation } from "@/lib/conversations";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";

const Index = () => {
  const isMobile = useIsMobile();
  const navigate = useNavigate();
  const { dark, toggle: toggleTheme } = useTheme();
  const { user, loading: authLoading, signOut } = useAuth();
  const api = getApi(!!user);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setActiveId(null);
    setMessages([]);
    api.listConversations().then(setConversations).catch(console.error);
  }, [user, api]);

  useEffect(() => {
    if (activeId) {
      api.loadMessages(activeId).then(setMessages).catch(console.error);
    } else {
      setMessages([]);
    }
  }, [activeId, api]);

  const scrollToBottom = useCallback(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  const refreshConversations = useCallback(async () => {
    const list = await api.listConversations();
    setConversations(list);
  }, [api]);

  const buildSystemContext = useCallback(async () => {
    const [personalContext, conversationMemory] = await Promise.all([
      user ? buildPersonalContext(user.id).catch(() => null) : Promise.resolve(null),
      buildConversationMemory({
        conversations,
        loadMessages: api.loadMessages,
        activeConversationId: activeId,
      }),
    ]);

    return [personalContext, conversationMemory].filter(Boolean).join("\n\n") || null;
  }, [user, conversations, api, activeId]);

  const handleNewChat = useCallback(() => {
    setActiveId(null);
    setMessages([]);
    setSidebarOpen(false);
  }, []);

  const handleSelectChat = useCallback((id: string) => {
    setActiveId(id);
    setSidebarOpen(false);
  }, []);

  const handleDeleteChat = useCallback(
    async (id: string) => {
      await api.deleteConversation(id);
      if (activeId === id) {
        setActiveId(null);
        setMessages([]);
      }
      await refreshConversations();
    },
    [activeId, api, refreshConversations]
  );

  const handleRenameChat = useCallback(
    async (id: string, title: string) => {
      await api.updateConversationTitle(id, title);
      await refreshConversations();
    },
    [api, refreshConversations]
  );

  const sendMessage = useCallback(
    async (
      input: string,
      attachments?: Attachment[],
      imageOptions?: ImageOptions,
      mode?: "chat" | "image",
    ) => {
      if (!user) {
        toast.error("Please sign in to chat or generate images", {
          action: {
            label: "Sign in",
            onClick: () => navigate("/auth"),
          },
        });
        return;
      }

      let convId = activeId;

      if (!convId) {
        const conv = await api.createConversation(await api.generateTitle(input));
        convId = conv.id;
        setActiveId(convId);
        await refreshConversations();
      }

      const userMsg: Message = { role: "user", content: input, created_at: new Date().toISOString(), attachments };
      const newMessages = [...messages, userMsg];
      setMessages(newMessages);
      setIsLoading(true);

      await api.saveMessage(convId, "user", input, attachments);

      if (messages.length === 0) {
        await api.updateConversationTitle(convId, await api.generateTitle(input));
        await refreshConversations();
      }

      // Image generation intent: route to image edge function instead of chat
      const imgPrompt = mode === "image" ? input.trim() : isImageGenerationRequest(input);
      // Let's pass the prompt regardless if it's the exact sketch command
      const isRedrawSketch = input.startsWith("Redraw the attached image in the most clumsy");
      
      if (imgPrompt || isRedrawSketch) {
        try {
          const finalPrompt = imgPrompt || input;
          let base64Images: string[] | undefined;
          if (attachments && attachments.length > 0) {
             base64Images = await Promise.all(
               attachments
                 .filter(a => a.type.startsWith("image/"))
                 .map(a => imageUrlToBase64(a.url))
             );
          }
          
          const { imageUrl, text } = await generateImage(finalPrompt, imageOptions, base64Images);
          const assistantContent = `${text ? text + "\n\n" : ""}![Image](${imageUrl})`;
          setMessages((prev) => [
            ...prev,
            { role: "assistant", content: assistantContent, created_at: new Date().toISOString() },
          ]);
          await api.saveMessage(convId, "assistant", assistantContent);
        } catch (e) {
          toast.error((e as Error).message || "Image generation failed");
        } finally {
          setIsLoading(false);
        }
        return;
      }

      const controller = new AbortController();
      abortRef.current = controller;

      let assistantContent = "";
      const currentConvId = convId;

      const systemContext = await buildSystemContext();
      await streamChat({
        messages: newMessages,
        signal: controller.signal,
        systemContext,
        onDelta: (chunk) => {
          assistantContent += chunk;
          setMessages((prev) => {
            const last = prev[prev.length - 1];
            if (last?.role === "assistant") {
              return prev.map((m, i) =>
                i === prev.length - 1 ? { ...m, content: assistantContent } : m
              );
            }
            return [...prev, { role: "assistant", content: assistantContent, created_at: new Date().toISOString() }];
          });
        },
        onDone: async () => {
          setIsLoading(false);
          abortRef.current = null;
          if (assistantContent) {
            await api.saveMessage(currentConvId, "assistant", assistantContent);
          }
        },
        onError: (error) => {
          setIsLoading(false);
          abortRef.current = null;
          toast.error(error);
        },
      });
    },
    [messages, activeId, api, refreshConversations, buildSystemContext, user, navigate]
  );

  const stopStreaming = useCallback(() => {
    abortRef.current?.abort();
    setIsLoading(false);
    abortRef.current = null;
  }, []);

  const handleEditMessage = useCallback(
    async (index: number, newContent: string) => {
      if (!activeId || isLoading) return;
      if (!user) {
        toast.error("Please sign in to continue");
        navigate("/auth");
        return;
      }
      // Delete messages from this index onward in DB, then re-send
      await api.deleteMessagesFrom(activeId, index);
      const truncated = messages.slice(0, index);
      setMessages(truncated);
      // Small delay to let state settle, then send edited message
      const userMsg: Message = { role: "user", content: newContent, created_at: new Date().toISOString() };
      const newMessages = [...truncated, userMsg];
      setMessages(newMessages);
      setIsLoading(true);
      await api.saveMessage(activeId, "user", newContent);

      const controller = new AbortController();
      abortRef.current = controller;
      let assistantContent = "";

      const systemContext = await buildSystemContext();
      await streamChat({
        messages: newMessages,
        signal: controller.signal,
        systemContext,
        onDelta: (chunk) => {
          assistantContent += chunk;
          setMessages((prev) => {
            const last = prev[prev.length - 1];
            if (last?.role === "assistant") {
              return prev.map((m, i) =>
                i === prev.length - 1 ? { ...m, content: assistantContent } : m
              );
            }
            return [...prev, { role: "assistant", content: assistantContent, created_at: new Date().toISOString() }];
          });
        },
        onDone: async () => {
          setIsLoading(false);
          abortRef.current = null;
          if (assistantContent) {
            await api.saveMessage(activeId, "assistant", assistantContent);
          }
        },
        onError: (error) => {
          setIsLoading(false);
          abortRef.current = null;
          toast.error(error);
        },
      });
    },
    [activeId, messages, isLoading, api, buildSystemContext, user, navigate]
  );

  const handleRegenerate = useCallback(async () => {
    if (!activeId || isLoading || messages.length < 2) return;
    if (!user) {
      toast.error("Please sign in to continue");
      navigate("/auth");
      return;
    }
    // Find the last assistant message and remove it
    const lastAssistantIdx = messages.length - 1;
    if (messages[lastAssistantIdx]?.role !== "assistant") return;

    await api.deleteMessagesFrom(activeId, lastAssistantIdx);
    const truncated = messages.slice(0, lastAssistantIdx);
    setMessages(truncated);
    setIsLoading(true);

    const controller = new AbortController();
    abortRef.current = controller;
    let assistantContent = "";

    const systemContext = await buildSystemContext();
    await streamChat({
      messages: truncated,
      signal: controller.signal,
      systemContext,
      onDelta: (chunk) => {
        assistantContent += chunk;
        setMessages((prev) => {
          const last = prev[prev.length - 1];
          if (last?.role === "assistant") {
            return prev.map((m, i) =>
              i === prev.length - 1 ? { ...m, content: assistantContent } : m
            );
          }
          return [...prev, { role: "assistant", content: assistantContent, created_at: new Date().toISOString() }];
        });
      },
      onDone: async () => {
        setIsLoading(false);
        abortRef.current = null;
        if (assistantContent) {
          await api.saveMessage(activeId, "assistant", assistantContent);
        }
      },
      onError: (error) => {
        setIsLoading(false);
        abortRef.current = null;
        toast.error(error);
      },
    });
  }, [activeId, messages, isLoading, api, buildSystemContext, user, navigate]);

  const sidebarContent = (
    <ChatSidebar
      conversations={conversations}
      activeId={activeId}
      onSelect={handleSelectChat}
      onNew={handleNewChat}
      onDelete={handleDeleteChat}
      onRename={handleRenameChat}
    />
  );

  return (
    <div className="flex h-screen bg-background">
      {isMobile ? (
        <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
          <SheetContent side="left" className="p-0 w-72">
            <SheetTitle className="sr-only">Chat History</SheetTitle>
            {sidebarContent}
          </SheetContent>
        </Sheet>
      ) : (
        sidebarContent
      )}

      <div className="flex flex-col flex-1 min-w-0">
        <header className="px-4 py-3 flex items-center gap-3 shrink-0 bg-background/80 backdrop-blur-sm">
          {isMobile && (
            <Button variant="ghost" size="icon" onClick={() => setSidebarOpen(true)} className="shrink-0">
              <Menu className="w-5 h-5" />
            </Button>
          )}
          <div className="flex items-center gap-2">
            <span className="text-lg text-primary">✦</span>
            <h1 className="font-serif text-base text-foreground">
              {isLoading ? <span className="italic text-muted-foreground">Thinking…</span> : "Assistant"}
            </h1>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <Button variant="ghost" size="icon" onClick={toggleTheme} className="shrink-0">
              {dark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </Button>
            {user ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="flex items-center gap-2 px-2 py-1.5 rounded-lg bg-muted/50 hover:bg-muted transition-colors cursor-pointer outline-none">
                    <div className="w-7 h-7 rounded-full bg-primary flex items-center justify-center text-xs font-semibold text-primary-foreground">
                      {user.email?.charAt(0).toUpperCase() || "U"}
                    </div>
                    <span className="text-xs text-muted-foreground max-w-[120px] truncate hidden sm:inline">
                      {user.email}
                    </span>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel className="font-normal">
                    <p className="text-sm font-medium">{user.email}</p>
                    <p className="text-xs text-muted-foreground">Signed in</p>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => navigate("/me")}>
                    <UserCog className="mr-2 h-4 w-4" />
                    My profile & tasks
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => toast.info("Settings coming soon!")}>
                    <Settings className="mr-2 h-4 w-4" />
                    Settings
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={signOut} className="text-destructive focus:text-destructive">
                    <LogOut className="mr-2 h-4 w-4" />
                    Sign out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Button variant="ghost" size="sm" onClick={() => navigate("/auth")} className="shrink-0 gap-1.5">
                <LogIn className="w-4 h-4" />
                <span className="hidden sm:inline text-xs">Sign in</span>
              </Button>
            )}
          </div>
        </header>

        <div ref={scrollRef} className="flex-1 overflow-y-auto">
          {messages.length === 0 ? (
            <WelcomeScreen onSuggestionClick={sendMessage} />
          ) : (
            <div className="max-w-3xl mx-auto px-4 md:px-6 py-6 space-y-6">
              {messages.map((msg, i) => {
                const lastAssistantIdx = messages.reduce((acc, m, idx) => m.role === "assistant" ? idx : acc, -1);
                return (
                  <ChatMessage
                    key={i}
                    message={msg}
                    isStreaming={
                      isLoading &&
                      msg.role === "assistant" &&
                      i === messages.length - 1
                    }
                    isLastAssistant={i === lastAssistantIdx}
                    onEdit={(newContent) => handleEditMessage(i, newContent)}
                    onRegenerate={handleRegenerate}
                  />
                );
              })}
              {isLoading && messages[messages.length - 1]?.role === "user" && (
                <TypingIndicator />
              )}
            </div>
          )}
        </div>

        <ChatInput
          onSend={sendMessage}
          onStop={stopStreaming}
          isLoading={isLoading}
        />
      </div>
    </div>
  );
};

export default Index;
