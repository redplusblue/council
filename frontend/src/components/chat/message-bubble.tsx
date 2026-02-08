"use client";

import { cn, formatTime } from "@/lib/utils";
import type { ChatMessage } from "@/hooks/use-council-stream";
import { AgentAvatar } from "./agent-avatar";

interface MessageBubbleProps {
    message: ChatMessage;
}

export function MessageBubble({ message }: MessageBubbleProps) {
    const isUser = message.role === "user";

    if (isUser) {
        return (
            <div className="animate-message flex justify-end px-4 py-1">
                <div className="max-w-[85%] sm:max-w-[70%]">
                    <div className="rounded-2xl rounded-br-md bg-accent px-4 py-2.5 text-white">
                        <p className="text-sm whitespace-pre-wrap break-words leading-relaxed">
                            {message.content}
                        </p>
                    </div>
                    <p className="text-[10px] text-neutral-500 mt-1 text-right pr-1">
                        {formatTime(message.createdAt)}
                    </p>
                </div>
            </div>
        );
    }

    // Agent message
    return (
        <div className="animate-message flex gap-2.5 px-4 py-1">
            <div className="pt-1">
                <AgentAvatar
                    name={message.agentName || "Agent"}
                    color={message.agentColor || "#6366f1"}
                />
            </div>
            <div className="max-w-[85%] sm:max-w-[70%] min-w-0">
                <p className="text-xs font-medium mb-1" style={{ color: message.agentColor }}>
                    {message.agentName || "Agent"}
                </p>
                <div className="rounded-2xl rounded-tl-md bg-surface-100 border border-surface-300 px-4 py-2.5">
                    <p
                        className={cn(
                            "text-sm whitespace-pre-wrap break-words leading-relaxed text-neutral-200",
                            message.isStreaming && "streaming-cursor"
                        )}
                    >
                        {message.content}
                    </p>
                </div>
                <p className="text-[10px] text-neutral-500 mt-1 pl-1">
                    {formatTime(message.createdAt)}
                </p>
            </div>
        </div>
    );
}
