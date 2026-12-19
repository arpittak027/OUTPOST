"use client";

import { useState, useEffect, useRef } from "react";
import { ArrowUp, Sparkles, Square, Wand2, X } from "lucide-react";
import { isToolUIPart, isDynamicToolUIPart } from "ai";
import type { WorkspaceAgentChat } from "@/hooks/use-workspace-agent-chat";
import { BrandMascot } from "@/components/BrandMascot";
import { Button } from "@/components/ui/button";
import { MicButton } from "@/components/MicButton";
import { useUpgradeDialog } from "@/components/UpgradeDialog";
import { PROMPT_LIMIT_ERROR, UPGRADE_REASONS } from "@/lib/plan-limits";
import { submitOnEnter } from "@/lib/utils";

function formatToolSummary(toolName: string, args: Record<string, unknown> | undefined): string {
  if (!args) return toolName;
  if (toolName === "createRectangle") {
    const label = (typeof args.label === "string" ? args.label.split("\n")[0] : null) || (typeof args.id === "string" ? args.id : "");
    return `createRectangle ${label}`.trim();
  }
  if (toolName === "createArrow") {
    return `createArrow ${args.fromShapeId || ""} → ${args.toShapeId || ""}`.trim();
  }
  if (toolName === "createEntityTable") {
    return `createEntityTable ${args.tableName || args.id || ""}`.trim();
  }
  if (toolName === "updateShape") {
    const label = (typeof args.label === "string" ? args.label.split("\n")[0] : null) || (typeof args.id === "string" ? args.id : "");
    return `updateShape ${label}`.trim();
  }
  if (toolName === "insertDocContent") {
    return `insertDocContent`;
  }
  if (toolName === "updateDocBlock") {
    return `updateDocBlock ${args.blockId || ""}`.trim();
  }
  if (toolName === "replaceDoc") {
    return `replaceDoc`;
  }
  return toolName;
}

export function AgentChatPanel({
  chat,
  isReady,
  onClose,
}: {
  chat: WorkspaceAgentChat;
  isReady: boolean;
  onClose?: () => void;
}) {
  const [input, setInput] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const { messages, sendMessage, regenerate, stop, status, error } = chat;
  const openUpgrade = useUpgradeDialog();

  const isBusy = status === "submitted" || status === "streaming";

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: status === "streaming" ? "auto" : "smooth" });
  }, [messages, status]);

  const handleSend = () => {
    const trimmed = input.trim();
    if (!trimmed || !isReady || isBusy) return;
    sendMessage({ text: trimmed });
    setInput("");
  };

  const handleRetry = () => {
    if (isBusy || messages.length === 0) return;
    regenerate();
  };

  const formatErrorMessage = (rawMessage: string | undefined) => {
    if (!rawMessage) {
      return "The agent request was interrupted or timed out. Please try again.";
    }
    try {
      const parsed = JSON.parse(rawMessage) as { message?: string };
      if (parsed.message) return parsed.message;
    } catch {
      // Raw text error message
    }
    if (rawMessage.includes("GOOGLE_GENERATIVE_AI_API_KEY")) {
      return "Google Gemini API key is not configured on the server.";
    }
    return rawMessage.length > 220
      ? "The agent request was interrupted or timed out. Please try again."
      : rawMessage;
  };

  return (
    <div className="flex h-full w-full flex-col border-l border-border/80 bg-background/65 backdrop-blur-xl dark:border-white/8 dark:bg-[#0f1015]/75">
      {/* Sidebar Header matching reference video */}
      <div className="glass-header flex h-13 shrink-0 items-center justify-between px-4">
        <div className="flex items-center gap-2">
          <BrandMascot size={18} className="size-4.5" />
          <span className="text-sm font-semibold text-foreground">Agent</span>
        </div>

        <div className="flex items-center gap-3">
          {/* Status badge from video: ● working (amber) or ● ready (emerald) */}
          <div className="flex items-center gap-1.5 text-xs font-medium">
            {isBusy ? (
              <span className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
                <span className="size-2 rounded-full bg-amber-500 dark:bg-amber-400 animate-pulse" />
                working
              </span>
            ) : (
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <span className="size-1.5 rounded-full bg-emerald-500/80" />
                ready
              </span>
            )}
          </div>

          {onClose && (
            <button
              type="button"
              className="size-6 rounded-md flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted dark:hover:bg-white/5 transition-colors cursor-pointer"
              onClick={onClose}
              title="Collapse agent panel"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Messages Scroll Area */}
      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {messages.length === 0 ? (
          <div className="glass-surface rounded-xl border-dashed p-5 text-center">
            <Sparkles className="size-6 text-amber-500 dark:text-amber-400 mx-auto mb-2 opacity-80" />
            <p className="text-xs leading-relaxed text-muted-foreground">
              Ask the agent to draw a diagram, write or edit the doc, or both. Say
              &ldquo;in the doc&rdquo; or &ldquo;on the canvas&rdquo; to target one side.
            </p>
          </div>
        ) : (
          messages.map((message) => {
            if (message.role === "user") {
              const textContent = message.parts
                ?.filter((p) => p.type === "text")
                .map((p) => (p as { text: string }).text)
                .join("\n") || "";

              return (
                <div key={message.id} className="space-y-1.5 animate-fade-in-up">
                  <span className="text-[10px] font-bold tracking-widest text-muted-foreground uppercase px-1">
                    YOU
                  </span>
                  <div className="glass-surface rounded-xl px-4 py-3 text-sm leading-relaxed text-foreground">
                    {textContent}
                  </div>
                </div>
              );
            }

            // Assistant messages with video-matching tool cards
            return (
              <div key={message.id} className="space-y-2 animate-fade-in">
                {message.parts.map((part, i) => {
                  if (part.type === "reasoning") {
                    const isStreaming = part.state === "streaming";
                    return (
                      <div
                        key={i}
                        className="glass-surface rounded-lg p-3 text-xs text-foreground space-y-1.5"
                      >
                        <div className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400/80 font-medium">
                          <Wand2 className={`size-3 shrink-0 ${isStreaming ? "animate-pulse" : ""}`} />
                          <span className="text-[10px] uppercase tracking-wider">
                            {part.text ? "Agent reasoning" : "Thinking..."}
                          </span>
                        </div>
                        {part.text && (
                          <p className="text-[12px] leading-relaxed text-muted-foreground font-sans">
                            {part.text}
                          </p>
                        )}
                      </div>
                    );
                  }

                  if (part.type === "text" && part.text?.trim()) {
                    return (
                      <div
                        key={i}
                        className="glass-surface rounded-xl p-3 text-xs leading-relaxed text-foreground"
                      >
                        {part.text}
                      </div>
                    );
                  }

                  if (isToolUIPart(part) || isDynamicToolUIPart(part)) {
                    const toolName = isDynamicToolUIPart(part)
                      ? part.toolName
                      : part.type.replace(/^tool-/, "");
                    const isDone = part.state === "output-available";
                    const args = ((part as { args?: Record<string, unknown> }).args ||
                      (part as { input?: Record<string, unknown> }).input);

                    return (
                      <div
                        key={i}
                        className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs transition-all backdrop-blur-md ${
                          isDone
                            ? "glass-surface hover:border-amber-500/30 text-foreground"
                            : "border-amber-500/30 bg-amber-500/12 text-amber-800 dark:border-amber-500/25 dark:bg-amber-500/8 dark:text-amber-200 animate-pulse"
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`flex size-4 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                              isDone
                                ? "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                                : "bg-amber-500/20 text-amber-700 dark:text-amber-300"
                            }`}
                          >
                            {isDone ? "✓" : "◌"}
                          </span>
                          <span className="font-mono text-[11px] truncate">
                            {formatToolSummary(toolName, args)}
                          </span>
                        </div>
                      </div>
                    );
                  }

                  return null;
                })}
              </div>
            );
          })
        )}

        {isBusy && (
          <div className="flex items-center gap-2 text-xs text-amber-600 dark:text-amber-400/90 py-1 px-1 animate-pulse">
            <span className="inline-flex gap-1">
              <span className="size-1.5 animate-bounce rounded-full bg-amber-500 dark:bg-amber-400 [animation-delay:-0.3s]" />
              <span className="size-1.5 animate-bounce rounded-full bg-amber-500 dark:bg-amber-400 [animation-delay:-0.15s]" />
              <span className="size-1.5 animate-bounce rounded-full bg-amber-500 dark:bg-amber-400" />
            </span>
            <span className="font-medium text-xs">Agent is working on canvas & doc...</span>
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-red-500/25 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-200 space-y-2">
            <p>
              {error.message?.includes(PROMPT_LIMIT_ERROR) ? (
                <>
                  You&apos;re out of agent prompts this month.{" "}
                  <button
                    type="button"
                    onClick={() => openUpgrade(UPGRADE_REASONS.prompts)}
                    className="font-medium text-amber-600 dark:text-amber-400 underline"
                  >
                    Upgrade
                  </button>
                </>
              ) : (
                formatErrorMessage(error.message)
              )}
            </p>
            {!error.message?.includes(PROMPT_LIMIT_ERROR) && (
              <Button
                size="sm"
                variant="outline"
                className="h-7 text-xs"
                onClick={handleRetry}
              >
                Retry
              </Button>
            )}
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Floating Prompt Input Bar matching reference video */}
      <div className="shrink-0 p-3 border-t border-border/70 bg-transparent dark:border-white/6">
        <div className="glass-panel flex items-center gap-2 rounded-2xl p-1.5 focus-within:border-amber-500/50 focus-within:ring-2 focus-within:ring-amber-500/15 transition-all">
          <div className="flex size-7 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400">
            <Sparkles className="size-3.5" />
          </div>

          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={submitOnEnter(handleSend)}
            placeholder="Ask the agent..."
            rows={1}
            disabled={!isReady}
            className="max-h-32 flex-1 resize-none bg-transparent px-1 py-1.5 text-xs text-foreground placeholder:text-muted-foreground outline-none disabled:opacity-50"
          />

          <MicButton value={input} onChange={setInput} disabled={!isReady} className="size-7 rounded-xl hover:bg-muted dark:hover:bg-white/5" />

          {isBusy ? (
            <button
              type="button"
              onClick={stop}
              title="Stop agent"
              className="flex size-7 shrink-0 items-center justify-center rounded-xl bg-muted text-foreground hover:bg-muted/80 dark:bg-white/10 dark:text-zinc-300 dark:hover:bg-white/15 transition-all cursor-pointer"
            >
              <Square className="size-3" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSend}
              disabled={!input.trim() || !isReady}
              title="Send prompt"
              className="flex size-7 shrink-0 items-center justify-center rounded-xl bg-[#f59e0b] hover:bg-[#ea580c] text-black font-bold transition-all hover:scale-105 active:scale-95 disabled:opacity-40 disabled:hover:scale-100 cursor-pointer shadow-md shadow-amber-500/20"
            >
              <ArrowUp className="size-3.5 stroke-[2.5]" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
