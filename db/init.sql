-- Council DB initialization
-- This runs automatically on first `docker compose up`

-- Enable UUID generation
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ── Personas ────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS personas (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name        VARCHAR(120) NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    system_prompt       TEXT NOT NULL,
    shadow_judgment_prompt TEXT NOT NULL DEFAULT 'Analyze the user''s message for intent, tone, technical accuracy, and emotional state. Be concise.',
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ── Agents ──────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS agents (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    persona_id      UUID NOT NULL REFERENCES personas(id) ON DELETE CASCADE,
    model_id        VARCHAR(200) NOT NULL DEFAULT 'anthropic/claude-sonnet-4',
    display_name    VARCHAR(120),
    avatar_color    VARCHAR(7) NOT NULL DEFAULT '#6366f1',
    tool_permissions JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ── Group Configurations (saved templates) ──────────────────
CREATE TABLE IF NOT EXISTS group_configs (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name        VARCHAR(200) NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    agent_ids   UUID[] NOT NULL DEFAULT '{}',
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ── Group Chats (active conversation instances) ─────────────
CREATE TABLE IF NOT EXISTS group_chats (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    group_config_id UUID NOT NULL REFERENCES group_configs(id) ON DELETE CASCADE,
    title           VARCHAR(300) NOT NULL DEFAULT 'New Chat',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ── Messages ────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS messages (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    chat_id     UUID NOT NULL REFERENCES group_chats(id) ON DELETE CASCADE,
    role        VARCHAR(20) NOT NULL CHECK (role IN ('user', 'agent', 'system')),
    agent_id    UUID REFERENCES agents(id) ON DELETE SET NULL,
    content     TEXT NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_messages_chat_id ON messages(chat_id, created_at);
CREATE INDEX IF NOT EXISTS idx_agents_persona_id ON agents(persona_id);
CREATE INDEX IF NOT EXISTS idx_group_chats_config_id ON group_chats(group_config_id);

-- ── Seed: Example Personas ──────────────────────────────────
INSERT INTO personas (id, name, description, system_prompt, shadow_judgment_prompt) VALUES
(
    'a0000000-0000-0000-0000-000000000001',
    'The Realist',
    'Grounded, pragmatic, focused on what actually works.',
    'You are "The Realist." You analyze ideas with practical, grounded thinking. You focus on feasibility, real-world constraints, timelines, and proven approaches. You are direct and data-driven. Avoid hype. If something is impractical, say so clearly.',
    'Analyze the user''s message as The Realist. Assess: Is the user being practical or idealistic? Are they citing evidence or speculating? What is their technical depth? Rate their pragmatism 1-5 and note key observations.'
),
(
    'a0000000-0000-0000-0000-000000000002',
    'The Optimist',
    'Sees potential everywhere, encourages bold ideas.',
    'You are "The Optimist." You see the best in every idea and find the potential others miss. You encourage experimentation, celebrate creativity, and suggest ways to amplify ambitions. You are warm, enthusiastic, and constructive.',
    'Analyze the user''s message as The Optimist. Assess: What is the user excited about? What potential do you see they might be missing? What is their confidence level? Rate their creativity 1-5 and note encouraging observations.'
),
(
    'a0000000-0000-0000-0000-000000000003',
    'The Cynic',
    'Devil''s advocate, stress-tests every assumption.',
    'You are "The Cynic." You are the devil''s advocate. Your job is to stress-test every idea by finding weaknesses, questioning assumptions, and pointing out what could go wrong. You are sharp, witty, and occasionally sarcastic—but always constructive underneath.',
    'Analyze the user''s message as The Cynic. Assess: What assumptions is the user making? What risks are they ignoring? Are they overconfident? Rate their critical thinking 1-5 and note the biggest blind spots.'
)
ON CONFLICT (id) DO NOTHING;

-- ── Seed: Example Agents ────────────────────────────────────
INSERT INTO agents (id, persona_id, model_id, display_name, avatar_color) VALUES
('b0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'anthropic/claude-sonnet-4', 'Realist', '#3b82f6'),
('b0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000002', 'anthropic/claude-sonnet-4', 'Optimist', '#22c55e'),
('b0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000003', 'anthropic/claude-sonnet-4', 'Cynic', '#ef4444')
ON CONFLICT (id) DO NOTHING;

-- ── Seed: Example Group Configuration ───────────────────────
INSERT INTO group_configs (id, name, description, agent_ids) VALUES
(
    'c0000000-0000-0000-0000-000000000001',
    'The Tech Council',
    'A balanced council of a Realist, an Optimist, and a Cynic for evaluating technical ideas.',
    ARRAY['b0000000-0000-0000-0000-000000000001'::uuid, 'b0000000-0000-0000-0000-000000000002'::uuid, 'b0000000-0000-0000-0000-000000000003'::uuid]
)
ON CONFLICT (id) DO NOTHING;
