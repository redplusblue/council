"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";

interface ModalProps {
    open: boolean;
    onClose: () => void;
    title: string;
    children: React.ReactNode;
    maxWidth?: string;
}

export function Modal({ open, onClose, title, children, maxWidth = "max-w-lg" }: ModalProps) {
    const overlayRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) return;
        const handler = (e: KeyboardEvent) => {
            if (e.key === "Escape") onClose();
        };
        document.addEventListener("keydown", handler);
        return () => document.removeEventListener("keydown", handler);
    }, [open, onClose]);

    if (!open) return null;

    return (
        <div
            ref={overlayRef}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm"
            onClick={(e) => {
                if (e.target === overlayRef.current) onClose();
            }}
        >
            <div
                className={`${maxWidth} w-full mx-4 bg-surface-100 border border-surface-300 rounded-xl shadow-2xl animate-in fade-in zoom-in-95 duration-200`}
            >
                <div className="flex items-center justify-between px-5 py-4 border-b border-surface-300">
                    <h3 className="text-base font-semibold text-neutral-100">{title}</h3>
                    <button
                        onClick={onClose}
                        className="p-1.5 rounded-lg hover:bg-surface-200 text-neutral-400 hover:text-neutral-200 transition-colors"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>
                <div className="px-5 py-4 max-h-[70vh] overflow-y-auto scrollbar-thin">
                    {children}
                </div>
            </div>
        </div>
    );
}
