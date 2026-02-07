"""Pydantic schemas for API request/response validation."""

from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import BaseModel, Field


# ── Persona ──────────────────────────────────────────────────

class PersonaBase(BaseModel):
    name: str = Field(..., max_length=120)
    description: str = ""
    system_prompt: str
    shadow_judgment_prompt: str = (
        "Analyze the user's message for intent, tone, technical accuracy, "
        "and emotional state. Be concise."
    )


class PersonaCreate(PersonaBase):
    pass


class PersonaRead(PersonaBase):
    id: uuid.UUID
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


# ── Agent ────────────────────────────────────────────────────

class AgentBase(BaseModel):
    persona_id: uuid.UUID
    model_id: str = "anthropic/claude-sonnet-4"
    display_name: str | None = None
    avatar_color: str = "#6366f1"
    tool_permissions: list[str] = []


class AgentCreate(AgentBase):
    pass


class AgentRead(AgentBase):
    id: uuid.UUID
    created_at: datetime
    updated_at: datetime
    persona: PersonaRead | None = None

    model_config = {"from_attributes": True}


# ── Group Config ─────────────────────────────────────────────

class GroupConfigBase(BaseModel):
    name: str = Field(..., max_length=200)
    description: str = ""
    agent_ids: list[uuid.UUID] = []


class GroupConfigCreate(GroupConfigBase):
    pass


class GroupConfigRead(GroupConfigBase):
    id: uuid.UUID
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


# ── Group Chat ───────────────────────────────────────────────

class GroupChatCreate(BaseModel):
    group_config_id: uuid.UUID
    title: str = "New Chat"


class GroupChatRead(BaseModel):
    id: uuid.UUID
    group_config_id: uuid.UUID
    title: str
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


# ── Message ──────────────────────────────────────────────────

class MessageCreate(BaseModel):
    content: str = Field(..., min_length=1)


class MessageRead(BaseModel):
    id: uuid.UUID
    chat_id: uuid.UUID
    role: str
    agent_id: uuid.UUID | None = None
    content: str
    created_at: datetime

    model_config = {"from_attributes": True}


class MessageWithAgent(MessageRead):
    """Message enriched with agent display info for the frontend."""
    agent_name: str | None = None
    agent_color: str | None = None


# ── SSE Events ───────────────────────────────────────────────

class AgentTokenEvent(BaseModel):
    """Single SSE event: a token chunk from an agent."""
    type: str = "token"
    agent_id: str
    agent_name: str
    agent_color: str
    token: str


class AgentDoneEvent(BaseModel):
    """SSE event: agent finished its response."""
    type: str = "agent_done"
    agent_id: str
    agent_name: str
    full_content: str


class CouncilDoneEvent(BaseModel):
    """SSE event: all agents have responded."""
    type: str = "council_done"
