"use client";

import { useState, useEffect } from "react";
import { Plus, Edit2, Trash2 } from "lucide-react";
import { api, type Persona } from "@/lib/api";
import { Modal } from "@/components/ui/modal";

export function PersonaManager() {
    const [personas, setPersonas] = useState<Persona[]>([]);
    const [loading, setLoading] = useState(true);
    const [modalOpen, setModalOpen] = useState(false);
    const [editing, setEditing] = useState<Persona | null>(null);

    const loadPersonas = async () => {
        try {
            const data = await api.listPersonas();
            setPersonas(data);
        } catch (err) {
            console.error("Failed to load personas:", err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadPersonas();
    }, []);

    const handleDelete = async (id: string) => {
        if (!confirm("Delete this persona? Any agents using it will be affected.")) return;
        try {
            await api.deletePersona(id);
            setPersonas((prev) => prev.filter((p) => p.id !== id));
        } catch (err) {
            console.error("Failed to delete persona:", err);
        }
    };

    const handleEdit = (persona: Persona) => {
        setEditing(persona);
        setModalOpen(true);
    };

    const handleCreate = () => {
        setEditing(null);
        setModalOpen(true);
    };

    const handleSaved = () => {
        setModalOpen(false);
        setEditing(null);
        loadPersonas();
    };

    if (loading) {
        return <div className="text-sm text-neutral-500 py-8 text-center">Loading personas…</div>;
    }

    return (
        <div>
            <div className="flex items-center justify-between mb-4">
                <p className="text-sm text-neutral-400">{personas.length} persona{personas.length !== 1 ? "s" : ""}</p>
                <button
                    onClick={handleCreate}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-accent/20 text-accent text-sm font-medium hover:bg-accent/30 transition-colors"
                >
                    <Plus className="h-3.5 w-3.5" />
                    New Persona
                </button>
            </div>

            {personas.length === 0 ? (
                <div className="text-center py-12 text-neutral-500">
                    <p className="text-sm">No personas yet. Create one to get started.</p>
                </div>
            ) : (
                <div className="space-y-2">
                    {personas.map((persona) => (
                        <div
                            key={persona.id}
                            className="group flex items-start gap-3 p-3 rounded-lg border border-surface-300 hover:border-surface-200 bg-surface-50/50 transition-colors"
                        >
                            <div className="flex-1 min-w-0">
                                <h4 className="text-sm font-medium text-neutral-200">{persona.name}</h4>
                                <p className="text-xs text-neutral-500 mt-0.5 line-clamp-2">{persona.description}</p>
                            </div>
                            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                <button
                                    onClick={() => handleEdit(persona)}
                                    className="p-1.5 rounded-lg hover:bg-surface-200 text-neutral-400 hover:text-neutral-200"
                                    title="Edit"
                                >
                                    <Edit2 className="h-3.5 w-3.5" />
                                </button>
                                <button
                                    onClick={() => handleDelete(persona.id)}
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
                title={editing ? "Edit Persona" : "New Persona"}
            >
                <PersonaForm
                    initial={editing}
                    onSaved={handleSaved}
                    onCancel={() => { setModalOpen(false); setEditing(null); }}
                />
            </Modal>
        </div>
    );
}

// ── Form ───────────────────────────────────────────────────

interface PersonaFormProps {
    initial: Persona | null;
    onSaved: () => void;
    onCancel: () => void;
}

function PersonaForm({ initial, onSaved, onCancel }: PersonaFormProps) {
    const [name, setName] = useState(initial?.name || "");
    const [description, setDescription] = useState(initial?.description || "");
    const [systemPrompt, setSystemPrompt] = useState(initial?.system_prompt || "");
    const [shadowPrompt, setShadowPrompt] = useState(initial?.shadow_judgment_prompt || "");
    const [saving, setSaving] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        try {
            const data = {
                name,
                description,
                system_prompt: systemPrompt,
                shadow_judgment_prompt: shadowPrompt,
            };
            if (initial) {
                await api.updatePersona(initial.id, data);
            } else {
                await api.createPersona(data);
            }
            onSaved();
        } catch (err) {
            console.error("Failed to save persona:", err);
            alert("Failed to save persona. Check the console for details.");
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
                    placeholder="e.g. The Realist"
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
                    placeholder="A brief description of this persona"
                    className="w-full px-3 py-2 rounded-lg bg-surface-200 border border-surface-300 text-sm text-neutral-100 placeholder-neutral-600 focus:outline-none focus:ring-1 focus:ring-accent focus:border-accent"
                />
            </div>
            <div>
                <label className="block text-xs font-medium text-neutral-400 mb-1.5">System Prompt</label>
                <textarea
                    value={systemPrompt}
                    onChange={(e) => setSystemPrompt(e.target.value)}
                    required
                    rows={4}
                    placeholder="You are a council advisor who..."
                    className="w-full px-3 py-2 rounded-lg bg-surface-200 border border-surface-300 text-sm text-neutral-100 placeholder-neutral-600 focus:outline-none focus:ring-1 focus:ring-accent focus:border-accent resize-y"
                />
            </div>
            <div>
                <label className="block text-xs font-medium text-neutral-400 mb-1.5">
                    Shadow Judgment Prompt
                    <span className="text-neutral-600 font-normal ml-1">(optional)</span>
                </label>
                <textarea
                    value={shadowPrompt}
                    onChange={(e) => setShadowPrompt(e.target.value)}
                    rows={3}
                    placeholder="Silently analyze this message for..."
                    className="w-full px-3 py-2 rounded-lg bg-surface-200 border border-surface-300 text-sm text-neutral-100 placeholder-neutral-600 focus:outline-none focus:ring-1 focus:ring-accent focus:border-accent resize-y"
                />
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
                    disabled={saving || !name.trim() || !systemPrompt.trim()}
                    className="px-4 py-2 text-sm rounded-lg bg-accent text-white font-medium hover:bg-accent/90 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                    {saving ? "Saving…" : initial ? "Update" : "Create"}
                </button>
            </div>
        </form>
    );
}
