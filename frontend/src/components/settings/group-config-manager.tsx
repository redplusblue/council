"use client";

import { useState, useEffect } from "react";
import { Plus, Edit2, Trash2 } from "lucide-react";
import { api, type GroupConfig, type Agent } from "@/lib/api";
import { Modal } from "@/components/ui/modal";

export function GroupConfigManager() {
    const [configs, setConfigs] = useState<GroupConfig[]>([]);
    const [loading, setLoading] = useState(true);
    const [modalOpen, setModalOpen] = useState(false);
    const [editing, setEditing] = useState<GroupConfig | null>(null);

    const loadConfigs = async () => {
        try {
            const data = await api.listConfigs();
            setConfigs(data);
        } catch (err) {
            console.error("Failed to load configs:", err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadConfigs();
    }, []);

    const handleDelete = async (id: string) => {
        if (!confirm("Delete this group config? Existing chats will be unaffected.")) return;
        try {
            await api.deleteConfig(id);
            setConfigs((prev) => prev.filter((c) => c.id !== id));
        } catch (err) {
            console.error("Failed to delete config:", err);
        }
    };

    const handleEdit = (config: GroupConfig) => {
        setEditing(config);
        setModalOpen(true);
    };

    const handleCreate = () => {
        setEditing(null);
        setModalOpen(true);
    };

    const handleSaved = () => {
        setModalOpen(false);
        setEditing(null);
        loadConfigs();
    };

    if (loading) {
        return <div className="text-sm text-neutral-500 py-8 text-center">Loading group configs…</div>;
    }

    return (
        <div>
            <div className="flex items-center justify-between mb-4">
                <p className="text-sm text-neutral-400">{configs.length} config{configs.length !== 1 ? "s" : ""}</p>
                <button
                    onClick={handleCreate}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-accent/20 text-accent text-sm font-medium hover:bg-accent/30 transition-colors"
                >
                    <Plus className="h-3.5 w-3.5" />
                    New Group Config
                </button>
            </div>

            {configs.length === 0 ? (
                <div className="text-center py-12 text-neutral-500">
                    <p className="text-sm">No group configs yet. Create agents first, then group them here.</p>
                </div>
            ) : (
                <div className="space-y-2">
                    {configs.map((config) => (
                        <div
                            key={config.id}
                            className="group flex items-start gap-3 p-3 rounded-lg border border-surface-300 hover:border-surface-200 bg-surface-50/50 transition-colors"
                        >
                            <div className="flex-1 min-w-0">
                                <h4 className="text-sm font-medium text-neutral-200">{config.name}</h4>
                                <p className="text-xs text-neutral-500 mt-0.5">{config.description}</p>
                                <p className="text-[10px] text-neutral-600 mt-1">
                                    {config.agent_ids.length} agent{config.agent_ids.length !== 1 ? "s" : ""}
                                </p>
                            </div>
                            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                <button
                                    onClick={() => handleEdit(config)}
                                    className="p-1.5 rounded-lg hover:bg-surface-200 text-neutral-400 hover:text-neutral-200"
                                    title="Edit"
                                >
                                    <Edit2 className="h-3.5 w-3.5" />
                                </button>
                                <button
                                    onClick={() => handleDelete(config.id)}
                                    className="p-1.5 rounded-lg hover:bg-surface-200 text-neutral-400 hover:text-red-400"
                                    title="Delete"
                                >
                                    <Trash2 className="h-3.5 w-3.5" />
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            <Modal
                open={modalOpen}
                onClose={() => { setModalOpen(false); setEditing(null); }}
                title={editing ? "Edit Group Config" : "New Group Config"}
                maxWidth="max-w-xl"
            >
                <GroupConfigForm
                    initial={editing}
                    onSaved={handleSaved}
                    onCancel={() => { setModalOpen(false); setEditing(null); }}
                />
            </Modal>
        </div>
    );
}

// ── Form ───────────────────────────────────────────────────

interface GroupConfigFormProps {
    initial: GroupConfig | null;
    onSaved: () => void;
    onCancel: () => void;
}

function GroupConfigForm({ initial, onSaved, onCancel }: GroupConfigFormProps) {
    const [agents, setAgents] = useState<Agent[]>([]);
    const [name, setName] = useState(initial?.name || "");
    const [description, setDescription] = useState(initial?.description || "");
    const [selectedAgentIds, setSelectedAgentIds] = useState<string[]>(initial?.agent_ids || []);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        api.listAgents().then(setAgents).catch(console.error);
    }, []);

    const toggleAgent = (agentId: string) => {
        setSelectedAgentIds((prev) =>
            prev.includes(agentId)
                ? prev.filter((id) => id !== agentId)
                : [...prev, agentId]
        );
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        try {
            const data = {
                name,
                description,
                agent_ids: selectedAgentIds,
            };
            if (initial) {
                await api.updateConfig(initial.id, data);
            } else {
                await api.createConfig(data);
            }
            onSaved();
        } catch (err) {
            console.error("Failed to save config:", err);
            alert("Failed to save group config. Check the console for details.");
        } finally {
            setSaving(false);
        }
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-4">
            <div>
                <label className="block text-xs font-medium text-neutral-400 mb-1.5">Name</label>
                <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    placeholder="e.g. Tech Council"
                    className="w-full px-3 py-2 rounded-lg bg-surface-200 border border-surface-300 text-sm text-neutral-100 placeholder-neutral-600 focus:outline-none focus:ring-1 focus:ring-accent focus:border-accent"
                />
            </div>
            <div>
                <label className="block text-xs font-medium text-neutral-400 mb-1.5">Description</label>
                <input
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    required
                    placeholder="A group of agents that discuss..."
                    className="w-full px-3 py-2 rounded-lg bg-surface-200 border border-surface-300 text-sm text-neutral-100 placeholder-neutral-600 focus:outline-none focus:ring-1 focus:ring-accent focus:border-accent"
                />
            </div>
            <div>
                <label className="block text-xs font-medium text-neutral-400 mb-1.5">
                    Agents <span className="text-neutral-600 font-normal">({selectedAgentIds.length} selected)</span>
                </label>
                {agents.length === 0 ? (
                    <p className="text-xs text-neutral-500">No agents available. Create some first.</p>
                ) : (
                    <div className="space-y-1 max-h-48 overflow-y-auto scrollbar-thin">
                        {agents.map((agent) => {
                            const isSelected = selectedAgentIds.includes(agent.id);
                            return (
                                <button
                                    key={agent.id}
                                    type="button"
                                    onClick={() => toggleAgent(agent.id)}
                                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors ${isSelected
                                            ? "bg-accent/15 border border-accent/40 text-neutral-100"
                                            : "border border-surface-300 text-neutral-400 hover:bg-surface-200 hover:text-neutral-200"
                                        }`}
                                >
                                    <div
                                        className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold text-white flex-shrink-0"
                                        style={{ backgroundColor: agent.avatar_color }}
                                    >
                                        {(agent.display_name || agent.persona?.name || "?")[0].toUpperCase()}
                                    </div>
                                    <span className="truncate">
                                        {agent.display_name || agent.persona?.name || "Unnamed"}
                                    </span>
                                    <span className="text-[10px] text-neutral-600 font-mono ml-auto">
                                        {agent.model_id}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                )}
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
                <button
                    type="button"
                    onClick={onCancel}
                    className="px-4 py-2 text-sm rounded-lg text-neutral-400 hover:text-neutral-200 hover:bg-surface-200 transition-colors"
                >
                    Cancel
                </button>
                <button
                    type="submit"
                    disabled={saving || !name.trim() || selectedAgentIds.length === 0}
                    className="px-4 py-2 text-sm rounded-lg bg-accent text-white font-medium hover:bg-accent/90 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                    {saving ? "Saving…" : initial ? "Update" : "Create"}
                </button>
            </div>
        </form>
    );
}
