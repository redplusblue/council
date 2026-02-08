"use client";

import { useCallback, useRef, useState } from "react";
import { Send } from "lucide-react";

interface InputBarProps {
    onSend: (content: string) => void;
    disabled?: boolean;
}

export function InputBar({ onSend, disabled }: InputBarProps) {
    const [value, setValue] = useState("");
    const textareaRef = useRef<HTMLTextAreaElement>(null);

    const handleSend = useCallback(() => {
        const trimmed = value.trim();
        if (!trimmed || disabled) return;
        onSend(trimmed);
        setValue("");
        // Reset textarea height
        if (textareaRef.current) {
            textareaRef.current.style.height = "auto";
        }
    }, [value, disabled, onSend]);

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    };

    const handleInput = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
        setValue(e.target.value);
        // Auto-grow textarea
        const el = e.target;
        el.style.height = "auto";
        el.style.height = Math.min(el.scrollHeight, 120) + "px";
    };

    return (
        <div className="border-t border-surface-300 bg-surface-50 px-3 py-3 sm:px-4">
            <div className="flex items-end gap-2 max-w-3xl mx-auto">
                <textarea
                    ref={textareaRef}
                    value={value}
                    onChange={handleInput}
                    onKeyDown={handleKeyDown}
                    placeholder="Message the council…"
                    disabled={disabled}
                    rows={1}
                    className="flex-1 resize-none rounded-xl bg-surface-200 border border-surface-300 px-4 py-2.5 text-sm text-neutral-100 placeholder-neutral-500 outline-none focus:border-accent/50 focus:ring-1 focus:ring-accent/30 transition-colors disabled:opacity-50"
                    style={{ maxHeight: "120px" }}
                />
                <button
                    onClick={handleSend}
                    disabled={disabled || !value.trim()}
                    className="flex-shrink-0 h-10 w-10 rounded-xl bg-accent hover:bg-accent-light disabled:opacity-30 disabled:hover:bg-accent flex items-center justify-center transition-colors active:scale-95"
                    aria-label="Send message"
                >
                    <Send className="h-4 w-4 text-white" />
                </button>
            </div>
        </div>
    );
}
