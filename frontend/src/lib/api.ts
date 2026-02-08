/**
 * API client for the Council backend.
 */

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "";

async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json", ...options?.headers },
    ...options,
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`API ${res.status}: ${body}`);
  }
  return res.json();
}

// ── Types ──────────────────────────────────────────────────

export interface Persona {
  id: string;
  name: string;
  description: string;
  system_prompt: string;
  shadow_judgment_prompt: string;
  created_at: string;
  updated_at: string;
}

export interface Agent {
  id: string;
  persona_id: string;
  model_id: string;
  display_name: string | null;
  avatar_color: string;
  tool_permissions: string[];
  persona?: Persona;
  created_at: string;
  updated_at: string;
}

export interface GroupConfig {
  id: string;
  name: string;
  description: string;
  agent_ids: string[];
  created_at: string;
  updated_at: string;
}

export interface GroupChat {
  id: string;
  group_config_id: string;
  title: string;
  created_at: string;
  updated_at: string;
}

export interface Message {
  id: string;
  chat_id: string;
  role: "user" | "agent" | "system";
  agent_id: string | null;
  content: string;
  created_at: string;
}

// ── SSE Event Types ────────────────────────────────────────

export interface TokenEvent {
  type: "token";
  agent_id: string;
  agent_name: string;
  agent_color: string;
  token: string;
}

export interface AgentDoneEvent {
  type: "agent_done";
  agent_id: string;
  agent_name: string;
  full_content: string;
}

export interface CouncilDoneEvent {
  type: "council_done";
}

export interface ErrorEvent {
  type: "error";
  message: string;
}

export type SSEEvent = TokenEvent | AgentDoneEvent | CouncilDoneEvent | ErrorEvent;

// ── API Methods ────────────────────────────────────────────

export const api = {
  // Personas
  listPersonas: () => apiFetch<Persona[]>("/api/personas/"),
  createPersona: (data: Omit<Persona, "id" | "created_at" | "updated_at">) =>
    apiFetch<Persona>("/api/personas/", { method: "POST", body: JSON.stringify(data) }),
  updatePersona: (id: string, data: Omit<Persona, "id" | "created_at" | "updated_at">) =>
    apiFetch<Persona>(`/api/personas/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  deletePersona: (id: string) =>
    fetch(`${API_BASE}/api/personas/${id}`, { method: "DELETE" }),

  // Agents
  listAgents: () => apiFetch<Agent[]>("/api/agents/"),
  createAgent: (data: Omit<Agent, "id" | "created_at" | "updated_at" | "persona">) =>
    apiFetch<Agent>("/api/agents/", { method: "POST", body: JSON.stringify(data) }),
  updateAgent: (id: string, data: Omit<Agent, "id" | "created_at" | "updated_at" | "persona">) =>
    apiFetch<Agent>(`/api/agents/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  deleteAgent: (id: string) =>
    fetch(`${API_BASE}/api/agents/${id}`, { method: "DELETE" }),

  // Group Configs
  listConfigs: () => apiFetch<GroupConfig[]>("/api/configs/"),
  getConfig: (id: string) => apiFetch<GroupConfig>(`/api/configs/${id}`),
  createConfig: (data: Omit<GroupConfig, "id" | "created_at" | "updated_at">) =>
    apiFetch<GroupConfig>("/api/configs/", { method: "POST", body: JSON.stringify(data) }),
  updateConfig: (id: string, data: Omit<GroupConfig, "id" | "created_at" | "updated_at">) =>
    apiFetch<GroupConfig>(`/api/configs/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  deleteConfig: (id: string) =>
    fetch(`${API_BASE}/api/configs/${id}`, { method: "DELETE" }),

  // Group Chats
  listChats: () => apiFetch<GroupChat[]>("/api/chats/"),
  getChat: (id: string) => apiFetch<GroupChat>(`/api/chats/${id}`),
  createChat: (data: { group_config_id: string; title?: string }) =>
    apiFetch<GroupChat>("/api/chats/", { method: "POST", body: JSON.stringify(data) }),
  deleteChat: (id: string) =>
    fetch(`${API_BASE}/api/chats/${id}`, { method: "DELETE" }),

  // Messages
  listMessages: (chatId: string) =>
    apiFetch<Message[]>(`/api/chats/${chatId}/messages`),

  // Council — returns SSE stream (handled by useCouncilStream hook)
  sendMessage: (chatId: string, content: string) =>
    fetch(`${API_BASE}/api/council/${chatId}/message`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content }),
    }),
};
