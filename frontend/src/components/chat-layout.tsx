"use client";

import { useCallback, useEffect, useState } from "react";
import { Menu } from "lucide-react";
import { useCouncilStream } from "@/hooks/use-council-stream";
import { MessageList } from "@/components/chat/message-list";
import { InputBar } from "@/components/chat/input-bar";
import { Sidebar } from "@/components/sidebar";
import { SettingsPanel } from "@/components/settings/settings-panel";

export function ChatLayout() {
    const [chatId, setChatId] = useState<string | null>(null);
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [view, setView] = useState<"chat" | "settings">("chat");
    const [sidebarRefreshKey, setSidebarRefreshKey] = useState(0);
    const { messages, isStreaming, sendMessage, loadMessages, clear } =
        useCouncilStream(chatId);

    // Load messages when chat changes
    useEffect(() => {
        if (chatId) {
            clear();
            loadMessages(chatId);
        }
    }, [chatId, loadMessages, clear]);

    const handleSelectChat = useCallback((id: string) => {
        setChatId(id || null);
    }, []);

    const handleNewChat = useCallback((id: string) => {
        setChatId(id);
        setSidebarOpen(false);
    }, []);

    const handleSend = useCallback(
        (content: string) => {
            sendMessage(content);
        },
        [sendMessage]
    );

    const handleOpenSettings = useCallback(() => {
        setView("settings");
    }, []);

    const handleBackFromSettings = useCallback(() => {
        setView("chat");
        setSidebarRefreshKey((k) => k + 1);
    }, []);

    return (
        <div className="flex h-dvh overflow-hidden">
            <Sidebar
                currentChatId={chatId}
                onSelectChat={handleSelectChat}
                onNewChat={handleNewChat}
                onOpenSettings={handleOpenSettings}
                isOpen={sidebarOpen}
                onClose={() => setSidebarOpen(false)}
                refreshKey={sidebarRefreshKey}
            />

            {view === "settings" ? (
                <SettingsPanel onBack={handleBackFromSettings} />
            ) : (
                /* Main Chat Area */
                <main className="flex-1 flex flex-col min-w-0">
                    {/* Top Bar */}
                    <header className="flex items-center gap-3 px-4 py-3 border-b border-surface-300 bg-surface-50">
                        <button
                            onClick={() => setSidebarOpen(true)}
                            className="lg:hidden p-1.5 rounded-lg hover:bg-surface-200 text-neutral-400"
                            aria-label="Open sidebar"
                        >
                            <Menu className="h-5 w-5" />
                        </button>
                        <h2 className="text-sm font-medium text-neutral-200 truncate">
                            {chatId ? "Council Session" : "Select or start a conversation"}
                        </h2>
                    </header>

                    {/* Message Area */}
                    {chatId ? (
                        <>
                            <MessageList messages={messages} isStreaming={isStreaming} />
                            <InputBar onSend={handleSend} disabled={isStreaming || !chatId} />
                        </>
                    ) : (
                        <div className="flex-1 flex items-center justify-center px-6">
                            <div className="text-center">
                                <div className="text-5xl mb-4">🏛️</div>
                                <h2 className="text-xl font-semibold text-neutral-200 mb-2">
                                    Council
                                </h2>
                                <p className="text-sm text-neutral-500 max-w-sm">
                                    Start a new council session from the sidebar, or select an
                                    existing conversation to continue.
                                </p>
                            </div>
                        </div>
                    )}
                </main>
            )}
        </div>
    );
}
