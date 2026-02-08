"use client";

import { useState } from "react";
import { Users, Bot, Layers, ArrowLeft } from "lucide-react";
import { PersonaManager } from "./persona-manager";
import { AgentManager } from "./agent-manager";
import { GroupConfigManager } from "./group-config-manager";
import { cn } from "@/lib/utils";

type Tab = "personas" | "agents" | "configs";

const TABS: { id: Tab; label: string; icon: React.ReactNode }[] = [
    { id: "personas", label: "Personas", icon: <Users className="h-4 w-4" /> },
    { id: "agents", label: "Agents", icon: <Bot className="h-4 w-4" /> },
    { id: "configs", label: "Group Configs", icon: <Layers className="h-4 w-4" /> },
];

interface SettingsPanelProps {
    onBack: () => void;
}

export function SettingsPanel({ onBack }: SettingsPanelProps) {
    const [activeTab, setActiveTab] = useState<Tab>("personas");

    return (
        <div className="flex-1 flex flex-col min-w-0">
            {/* Header */}
            <header className="flex items-center gap-3 px-4 py-3 border-b border-surface-300 bg-surface-50">
                <button
                    onClick={onBack}
                    className="p-1.5 rounded-lg hover:bg-surface-200 text-neutral-400 hover:text-neutral-200 transition-colors"
                    title="Back to chat"
                >
                    <ArrowLeft className="h-5 w-5" />
                </button>
                <h2 className="text-sm font-medium text-neutral-200">Manage Council</h2>
            </header>

            {/* Tab Bar */}
            <div className="flex items-center gap-1 px-4 pt-3 pb-0 border-b border-surface-300 bg-surface-50">
                {TABS.map((tab) => (
                    <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id)}
                        className={cn(
                            "flex items-center gap-1.5 px-3 py-2 text-sm rounded-t-lg transition-colors border-b-2 -mb-px",
                            activeTab === tab.id
                                ? "text-accent border-accent bg-surface-100/50"
                                : "text-neutral-500 border-transparent hover:text-neutral-300 hover:bg-surface-200/50"
                        )}
                    >
                        {tab.icon}
                        {tab.label}
                    </button>
                ))}
            </div>

            {/* Tab Content */}
            <div className="flex-1 overflow-y-auto scrollbar-thin p-4 max-w-2xl mx-auto w-full">
                {activeTab === "personas" && <PersonaManager />}
                {activeTab === "agents" && <AgentManager />}
                {activeTab === "configs" && <GroupConfigManager />}
            </div>
        </div>
    );
}
