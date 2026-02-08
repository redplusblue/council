"use client";

import { useCallback, useRef, useState } from "react";
import { api, type SSEEvent } from "@/lib/api";

/**
 * Represents a message in the UI — either fully persisted
 * or still streaming from an agent.
 */
export interface ChatMessage {
  id: string;
  role: "user" | "agent" | "system";
  agentId?: string;
  agentName?: string;
  agentColor?: string;
  content: string;
  isStreaming?: boolean;
  createdAt: string;
}

interface UseCouncilStreamReturn {
  /** All messages in the current chat, including streaming ones. */
  messages: ChatMessage[];
  /** Whether any agent is currently streaming. */
  isStreaming: boolean;
  /** Send a user message to the council. */
  sendMessage: (content: string) => Promise<void>;
  /** Load existing messages from the backend. */
  loadMessages: (chatId: string) => Promise<void>;
  /** Clear all messages (e.g., when switching chats). */
  clear: () => void;
}

/**
 * Hook that manages the SSE stream for a council chat.
 * Handles token-by-token streaming, message accumulation,
 * and auto-scroll coordination.
 */
export function useCouncilStream(chatId: string | null): UseCouncilStreamReturn {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const loadMessages = useCallback(
    async (id: string) => {
      try {
        const msgs = await api.listMessages(id);
        setMessages(
          msgs.map((m) => ({
            id: m.id,
            role: m.role,
            agentId: m.agent_id ?? undefined,
            content: m.content,
            createdAt: m.created_at,
          }))
        );
      } catch (err) {
        console.error("Failed to load messages:", err);
      }
    },
    []
  );

  const sendMessage = useCallback(
    async (content: string) => {
      if (!chatId || isStreaming) return;

      // Abort any previous stream
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      // Optimistically add the user message
      const userMsg: ChatMessage = {
        id: `temp-user-${Date.now()}`,
        role: "user",
        content,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, userMsg]);
      setIsStreaming(true);

      try {
        const response = await api.sendMessage(chatId, content);
        if (!response.body) throw new Error("No response body");

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        // Track the currently streaming agent message
        let currentAgentId: string | null = null;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });

          // Process complete SSE events (lines ending with \n\n)
          const lines = buffer.split("\n\n");
          buffer = lines.pop() || ""; // Keep incomplete chunk

          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed.startsWith("data: ")) continue;

            const jsonStr = trimmed.slice(6);
            if (jsonStr === "[DONE]") continue;

            try {
              const event: SSEEvent = JSON.parse(jsonStr);

              switch (event.type) {
                case "token": {
                  if (currentAgentId !== event.agent_id) {
                    // New agent started — add a new streaming message
                    currentAgentId = event.agent_id;
                    const agentMsg: ChatMessage = {
                      id: `stream-${event.agent_id}-${Date.now()}`,
                      role: "agent",
                      agentId: event.agent_id,
                      agentName: event.agent_name,
                      agentColor: event.agent_color,
                      content: event.token,
                      isStreaming: true,
                      createdAt: new Date().toISOString(),
                    };
                    setMessages((prev) => [...prev, agentMsg]);
                  } else {
                    // Append token to the current agent's message
                    setMessages((prev) => {
                      const updated = [...prev];
                      const last = updated[updated.length - 1];
                      if (last && last.agentId === event.agent_id) {
                        updated[updated.length - 1] = {
                          ...last,
                          content: last.content + event.token,
                        };
                      }
                      return updated;
                    });
                  }
                  break;
                }

                case "agent_done": {
                  // Finalize the streaming message
                  setMessages((prev) => {
                    const updated = [...prev];
                    const idx = updated.findIndex(
                      (m) => m.agentId === event.agent_id && m.isStreaming
                    );
                    if (idx !== -1) {
                      updated[idx] = {
                        ...updated[idx],
                        content: event.full_content,
                        isStreaming: false,
                      };
                    }
                    return updated;
                  });
                  currentAgentId = null;
                  break;
                }

                case "council_done": {
                  setIsStreaming(false);
                  break;
                }

                case "error": {
                  console.error("Council error:", event.message);
                  setIsStreaming(false);
                  break;
                }
              }
            } catch {
              console.warn("Failed to parse SSE event:", jsonStr);
            }
          }
        }
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          console.error("Stream error:", err);
        }
      } finally {
        setIsStreaming(false);
      }
    },
    [chatId, isStreaming]
  );

  const clear = useCallback(() => {
    abortRef.current?.abort();
    setMessages([]);
    setIsStreaming(false);
  }, []);

  return { messages, isStreaming, sendMessage, loadMessages, clear };
}
