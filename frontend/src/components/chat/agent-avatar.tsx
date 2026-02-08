"use client";

import { getInitials } from "@/lib/utils";

interface AgentAvatarProps {
    name: string;
    color: string;
    size?: "sm" | "md";
}

export function AgentAvatar({ name, color, size = "md" }: AgentAvatarProps) {
    const sizeClasses = size === "sm" ? "h-6 w-6 text-[10px]" : "h-8 w-8 text-xs";

    return (
        <div
            className={`${sizeClasses} flex-shrink-0 rounded-full flex items-center justify-center font-semibold text-white`}
            style={{ backgroundColor: color }}
            title={name}
        >
            {getInitials(name)}
        </div>
    );
}
