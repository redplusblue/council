"use client";

import { useState, useEffect } from "react";
import { Plus, Edit2, Trash2 } from "lucide-react";
import { api, type Agent, type Persona } from "@/lib/api";
import { Modal } from "@/components/ui/modal";

const DEFAULT_COLORS = [
    "#6366f1", "#8b5cf6", "#ec4899", "#f43f5e",
    "#f97316", "#eab308", "#22c55e", "#14b8a6",
    "#06b6d4", "#3b82f6",
];

export function AgentManager() {
    const [agents, setAgents] = useState<Agent[]>([]);
    const [loading, setLoading] = useState(true);
    const [modalOpen, setModalOpen] = useState(false);
    const [editing, setEditing] = useState<Agent | null>(null);

    const loadAgents = async () => {
        try {
            const data = await api.listAgents();
            setAgents(data);
        } catch (err) {
            console.error("Failed to load agents:", err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadAgents();
    }, []);

    const handleDelete = async (id: string) => {
        if (!confirm("Delete this agent?")) return;
        try {
            await api.deleteAgent(id);
            setAgents((prev) => prev.filter((a) => a.id !== id));
        } catch (err) {
            console.error("Failed to delete agent:", err);
        }
    };

    const handleEdit = (agent: Agent) => {
        setEditing(agent);
        setModalOpen(true);
    };

    const handleCreate = () => {
        setEditing(null);
        setModalOpen(true);
    };

    const handleSaved = () => {
        setModalOpen(false);
        setEditing(null);
        loadAgents();
    };

    if (loading) {
        return <div className="text-sm text-neutral-500 py-8 text-center">Loading agents…</div>;
    }

    return (
        <div>
            <div className="flex items-center justify-between mb-4">
                <p className="text-sm text-neutral-400">{agents.length} agent{agents.length !== 1 ? "s" : ""}</p>
                <button
                    onClick={handleCreate}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-accent/20 text-accent text-sm font-medium hover:bg-accent/30 transition-colors"
                >
                    <Plus className="h-3.5 w-3.5" />
                    New Agent
                </button>
            </div>

            {agents.length === 0 ? (
                <div className="text-center py-12 text-neutral-500">
                    <p className="text-sm">No agents yet. Create a persona first, then add an agent.</p>
                </div>
            ) : (
                <div className="space-y-2">
                    {agents.map((agent) => (
                        <div
                            key={agent.id}
                            className="group flex items-center gap-3 p-3 rounded-lg border border-surface-300 hover:border-surface-200 bg-surface-50/50 transition-colors"
                        >
                            <div
                                className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold flex-shrink-0"
                                style={{ backgroundColor: agent.avatar_color }}
                            >
                                {(agent.display_name || agent.persona?.name || "?")[0].toUpperCase()}
                            </div>
                            <div className="flex-1 min-w-0">
                                <h4 className="text-sm font-medium text-neutral-200">
                                    {agent.display_name || agent.persona?.name || "Unnamed"}
                                </h4>
                                <p className="text-xs text-neutral-500 mt-0.5">
                                    <span className="font-mono">{agent.model_id}</span>
                                    {agent.persona && (
                                        <span className="ml-2">· Persona: {agent.persona.name}</span>
                                    )}
                                </p>
                            </div>
                            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                <button
                                    onClick={() => handleEdit(agent)}
                                    className="p-1.5 rounded-lg hover:bg-surface-200 text-neutral-400 hover:text-neutral-200"
                                    title="Edit"
                                >
                                    <Edit2 className="h-3.5 w-3.5" />
                                </button>
                                <button
                                    onClick={() => handleDelete(agent.id)}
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
                title={editing ? "Edit Agent" : "New Agent"}
            >
                <AgentForm
                    initial={editing}
                    onSaved={handleSaved}
                    onCancel={() => { setModalOpen(false); setEditing(null); }}
                />
            </Modal>
        </div>
    );
}

// ── Form ───────────────────────────────────────────────────

interface AgentFormProps {
    initial: Agent | null;
    onSaved: () => void;
    onCancel: () => void;
}

function AgentForm({ initial, onSaved, onCancel }: AgentFormProps) {
    const [personas, setPersonas] = useState<Persona[]>([]);
    const [personaId, setPersonaId] = useState(initial?.persona_id || "");
    const [modelId, setModelId] = useState(initial?.model_id || "anthropic/claude-sonnet-4");
    const [displayName, setDisplayName] = useState(initial?.display_name || "");
    const [avatarColor, setAvatarColor] = useState(initial?.avatar_color || DEFAULT_COLORS[0]);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        api.listPersonas().then(setPersonas).catch(console.error);
    }, []);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        try {
            const data = {
                persona_id: personaId,
                model_id: modelId,
                display_name: displayName || null,
                avatar_color: avatarColor,
                tool_permissions: [],
            };
            if (initial) {
                await api.updateAgent(initial.id, data);
            } else {
                await api.createAgent(data);
            }
            onSaved();
        } catch (err) {
            console.error("Failed to save agent:", err);
            alert("Failed to save agent. Check the console for details.");
        } finally {
            setSaving(false);
        }
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-4">
            <div>
                <label className="block text-xs font-medium text-neutral-400 mb-1.5">Persona</label>
                {personas.length === 0 ? (
                    <p className="text-xs text-neutral-500">No personas available. Create one first.</p>
                ) : (
                    <select
                        value={personaId}
                        onChange={(e) => setPersonaId(e.target.value)}
                        required
                        className="w-full px-3 py-2 rounded-lg bg-surface-200 border border-surface-300 text-sm text-neutral-100 focus:outline-none focus:ring-1 focus:ring-accent focus:border-accent"
                    >
                        <option value="">Select a persona…</option>
                        {personas.map((p) => (
                            <option key={p.id} value={p.id}>{p.name}</option>
                        ))}
                    </select>
                )}
            </div>
            <div>
                <label className="block text-xs font-medium text-neutral-400 mb-1.5">Model ID</label>
                <input
                    type="text"
                    value={modelId}
                    onChange={(e) => setModelId(e.target.value)}
                    required
                    placeholder="e.g. openai/gpt-4o-mini"
                    className="w-full px-3 py-2 rounded-lg bg-surface-200 border border-surface-300 text-sm text-neutral-100 placeholder-neutral-600 focus:outline-none focus:ring-1 focus:ring-accent focus:border-accent"
                />
                <p className="text-[10px] text-neutral-600 mt-1">Any model available on OpenRouter</p>
            </div>
            <div>
                <label className="block text-xs font-medium text-neutral-400 mb-1.5">
                    Display Name <span className="text-neutral-600 font-normal">(optional, overrides persona name)</span>
                </label>
                <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Leave blank to use persona name"
                    className="w-full px-3 py-2 rounded-lg bg-surface-200 border border-surface-300 text-sm text-neutral-100 placeholder-neutral-600 focus:outline-none focus:ring-1 focus:ring-accent focus:border-accent"
                />
            </div>
            <div>
                <label className="block text-xs font-medium text-neutral-400 mb-1.5">Avatar Color</label>
                <div className="flex items-center gap-2 flex-wrap">
                    {DEFAULT_COLORS.map((color) => (
                        <button
                            key={color}
                            type="button"
                            onClick={() => setAvatarColor(color)}
                            className={`w-7 h-7 rounded-full border-2 transition-all ${avatarColor === color ? "border-white scale-110" : "border-transparent opacity-70 hover:opacity-100"
                                }`}
                            style={{ backgroundColor: color }}
                        />
                    ))}
                </div>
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
                    disabled={saving || !personaId || !modelId.trim()}
                    className="px-4 py-2 text-sm rounded-lg bg-accent text-white font-medium hover:bg-accent/90 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                    {saving ? "Saving…" : initial ? "Update" : "Create"}
                </button>
            </div>
        </form>
    );
}
