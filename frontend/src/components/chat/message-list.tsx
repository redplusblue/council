"use client";

import { useEffect, useRef } from "react";
import type { ChatMessage } from "@/hooks/use-council-stream";
import { MessageBubble } from "./message-bubble";

interface MessageListProps {
    messages: ChatMessage[];
    isStreaming: boolean;
}

export function MessageList({ messages, isStreaming }: MessageListProps) {
    const bottomRef = useRef<HTMLDivElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);

    // Auto-scroll to bottom on new messages or streaming tokens
    useEffect(() => {
        const container = containerRef.current;
        if (!container) return;

        // Only auto-scroll if user is near the bottom
        const isNearBottom =
            container.scrollHeight - container.scrollTop - container.clientHeight < 150;

        if (isNearBottom) {
            bottomRef.current?.scrollIntoView({ behavior: "smooth" });
        }
    }, [messages]);

    if (messages.length === 0) {
        return (
            <div className="flex-1 flex items-center justify-center px-6">
                <div className="text-center">
                    <div className="text-4xl mb-3">🏛️</div>
                    <h2 className="text-lg font-semibold text-neutral-300 mb-1">
                        The Council awaits
                    </h2>
                    <p className="text-sm text-neutral-500 max-w-xs">
                        Send a message to begin. Each agent will respond in turn, bringing their
                        unique perspective.
                    </p>
                </div>
            </div>
        );
    }

    return (
        <div
            ref={containerRef}
            className="flex-1 overflow-y-auto scrollbar-thin scroll-smooth-container py-4 space-y-2"
        >
            {messages.map((msg) => (
                <MessageBubble key={msg.id} message={msg} />
            ))}

            {isStreaming && (
                <div className="px-4 py-2">
                    <div className="flex items-center gap-2 text-xs text-neutral-500">
                        <div className="flex gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-accent animate-bounce" />
                            <span className="w-1.5 h-1.5 rounded-full bg-accent animate-bounce [animation-delay:0.15s]" />
                            <span className="w-1.5 h-1.5 rounded-full bg-accent animate-bounce [animation-delay:0.3s]" />
                        </div>
                        Council is deliberating…
                    </div>
                </div>
            )}

            <div ref={bottomRef} />
        </div>
    );
}
