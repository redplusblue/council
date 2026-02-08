"use client";

import { useEffect, useState } from "react";
import { Plus, MessageSquare, Trash2, ChevronLeft, Settings } from "lucide-react";
import { api, type GroupChat, type GroupConfig } from "@/lib/api";
import { cn, formatTime } from "@/lib/utils";

interface SidebarProps {
    currentChatId: string | null;
    onSelectChat: (chatId: string) => void;
    onNewChat: (configId: string) => void;
    onOpenSettings: () => void;
    isOpen: boolean;
    onClose: () => void;
    refreshKey?: number;
}

export function Sidebar({
    currentChatId,
    onSelectChat,
    onNewChat,
    onOpenSettings,
    isOpen,
    onClose,
    refreshKey,
}: SidebarProps) {
    const [configs, setConfigs] = useState<GroupConfig[]>([]);
    const [chats, setChats] = useState<GroupChat[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        async function load() {
            try {
                const [c, ch] = await Promise.all([api.listConfigs(), api.listChats()]);
                setConfigs(c);
                setChats(ch);
            } catch (err) {
                console.error("Failed to load sidebar data:", err);
            } finally {
                setLoading(false);
            }
        }
        load();
    }, [refreshKey]);

    const handleNewChat = async (configId: string) => {
        const config = configs.find((c) => c.id === configId);
        const chat = await api.createChat({
            group_config_id: configId,
            title: config?.name || "New Chat",
        });
        setChats((prev) => [chat, ...prev]);
        onNewChat(chat.id);
    };

    const handleDelete = async (chatId: string, e: React.MouseEvent) => {
        e.stopPropagation();
        await api.deleteChat(chatId);
        setChats((prev) => prev.filter((c) => c.id !== chatId));
        if (currentChatId === chatId) {
            onSelectChat("");
        }
    };

    return (
        <>
            {/* Backdrop for mobile */}
            {isOpen && (
                <div
                    className="fixed inset-0 bg-black/50 z-40 lg:hidden"
                    onClick={onClose}
                />
            )}

            <aside
                className={cn(
                    "fixed lg:static inset-y-0 left-0 z-50 w-72 bg-surface-50 border-r border-surface-300 flex flex-col transition-transform duration-200",
                    isOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
                )}
            >
                {/* Header */}
                <div className="flex items-center justify-between px-4 py-3 border-b border-surface-300">
                    <div className="flex items-center gap-2">
                        <span className="text-lg">🏛️</span>
                        <h1 className="text-sm font-semibold text-neutral-100">Council</h1>
                    </div>
                    <button
                        onClick={onClose}
                        className="lg:hidden p-1.5 rounded-lg hover:bg-surface-200 text-neutral-400"
                    >
                        <ChevronLeft className="h-4 w-4" />
                    </button>
                </div>

                {/* New Chat Buttons */}
                <div className="px-3 py-3 space-y-1.5 border-b border-surface-300">
                    <p className="text-[10px] uppercase tracking-wider text-neutral-500 px-1 mb-2">
                        New Council Session
                    </p>
                    {loading ? (
                        <div className="text-xs text-neutral-500 px-1">Loading…</div>
                    ) : configs.length === 0 ? (
                        <div className="text-xs text-neutral-500 px-1">
                            No group configs yet. Create one via the API.
                        </div>
                    ) : (
                        configs.map((config) => (
                            <button
                                key={config.id}
                                onClick={() => handleNewChat(config.id)}
                                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-neutral-300 hover:bg-surface-200 hover:text-neutral-100 transition-colors"
                            >
                                <Plus className="h-3.5 w-3.5" />
                                {config.name}
                            </button>
                        ))
                    )}
                </div>

                {/* Chat List */}
                <div className="flex-1 overflow-y-auto scrollbar-thin px-3 py-3 space-y-0.5">
                    <p className="text-[10px] uppercase tracking-wider text-neutral-500 px-1 mb-2">
                        Conversations
                    </p>
                    {chats.length === 0 ? (
                        <p className="text-xs text-neutral-500 px-1">No conversations yet</p>
                    ) : (
                        chats.map((chat) => (
                            <button
                                key={chat.id}
                                onClick={() => {
                                    onSelectChat(chat.id);
                                    onClose();
                                }}
                                className={cn(
                                    "w-full group flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm transition-colors",
                                    currentChatId === chat.id
                                        ? "bg-surface-200 text-neutral-100"
                                        : "text-neutral-400 hover:bg-surface-200 hover:text-neutral-200"
                                )}
                            >
                                <MessageSquare className="h-3.5 w-3.5 flex-shrink-0" />
                                <span className="truncate flex-1 text-left">{chat.title}</span>
                                <button
                                    onClick={(e) => handleDelete(chat.id, e)}
                                    className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-surface-300 transition-opacity"
                                    aria-label="Delete chat"
                                >
                                    <Trash2 className="h-3 w-3 text-neutral-500 hover:text-red-400" />
                                </button>
                            </button>
                        ))
                    )}
                </div>

                {/* Settings Button */}
                <div className="px-3 py-3 border-t border-surface-300">
                    <button
                        onClick={() => { onOpenSettings(); onClose(); }}
                        className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-neutral-400 hover:bg-surface-200 hover:text-neutral-200 transition-colors"
                    >
                        <Settings className="h-4 w-4" />
                        Manage Council
                    </button>
                </div>
            </aside>
        </>
    );
}
