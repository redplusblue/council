"""Council orchestration — sequential agent responses + background shadow judgments."""

from __future__ import annotations

import asyncio
import json
import logging
import uuid
from collections.abc import AsyncGenerator

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core import async_session_factory
from app.models.tables import Agent, GroupChat, Message
from app.services.llm import chat_completion, stream_chat_completion
from app.services.memory import query_judgments, store_judgment

logger = logging.getLogger(__name__)

# ── Helpers ──────────────────────────────────────────────────


async def _load_chat_with_agents(
    db: AsyncSession, chat_id: uuid.UUID
) -> tuple[GroupChat, list[Agent]]:
    """Load a group chat and its ordered list of agents (with personas eager-loaded)."""
    # Load the chat with its config
    stmt = (
        select(GroupChat)
        .options(selectinload(GroupChat.config))
        .where(GroupChat.id == chat_id)
    )
    result = await db.execute(stmt)
    chat = result.scalar_one_or_none()
    if chat is None:
        raise ValueError(f"GroupChat {chat_id} not found")

    # Load agents in config order, with their personas
    agent_ids = chat.config.agent_ids
    if not agent_ids:
        return chat, []

    stmt = (
        select(Agent)
        .options(selectinload(Agent.persona))
        .where(Agent.id.in_(agent_ids))
    )
    result = await db.execute(stmt)
    agent_map = {a.id: a for a in result.scalars().all()}

    # Preserve the ordering defined in the group config
    ordered_agents = [agent_map[aid] for aid in agent_ids if aid in agent_map]
    return chat, ordered_agents


async def _get_conversation_history(
    db: AsyncSession, chat_id: uuid.UUID, limit: int = 50
) -> list[dict[str, str]]:
    """Fetch recent messages and format them as OpenAI-style message dicts."""
    stmt = (
        select(Message)
        .options(selectinload(Message.agent).selectinload(Agent.persona))
        .where(Message.chat_id == chat_id)
        .order_by(Message.created_at.desc())
        .limit(limit)
    )
    result = await db.execute(stmt)
    messages = list(reversed(result.scalars().all()))

    formatted: list[dict[str, str]] = []
    for msg in messages:
        if msg.role == "user":
            formatted.append({"role": "user", "content": msg.content})
        elif msg.role == "agent" and msg.agent:
            name = msg.agent.effective_name
            formatted.append({
                "role": "assistant",
                "content": f"[{name}]: {msg.content}",
            })
        else:
            formatted.append({"role": "system", "content": msg.content})

    return formatted


def _build_agent_system_prompt(
    agent: Agent,
    judgment_context: list[str],
) -> str:
    """Compose the full system prompt for an agent, including judgment RAG context."""
    parts = [agent.persona.system_prompt]

    parts.append(
        "\n\nYou are participating in a group chat with other AI agents. "
        "The user's messages are marked as 'user'. Other agents' messages are "
        "marked as 'assistant' with their name in brackets like [AgentName]. "
        f"Your name is '{agent.effective_name}'. Respond naturally as yourself. "
        "Do NOT prefix your response with your name."
    )

    if judgment_context:
        judgment_text = "\n---\n".join(judgment_context)
        parts.append(
            f"\n\n## Your Historical Analysis of This User\n"
            f"Below are your past observations about this user. Use them to "
            f"inform your tone and response, but do not mention them explicitly.\n\n"
            f"{judgment_text}"
        )

    return "\n".join(parts)


# ── Stream A: Council Response (SSE generator) ──────────────


async def stream_council_response(
    db: AsyncSession,
    chat_id: uuid.UUID,
    user_content: str,
) -> AsyncGenerator[str, None]:
    """
    Core council loop. For each agent in order:
      1. Query its judgment RAG for past analyses
      2. Build full context (system prompt + history + RAG)
      3. Stream its response token-by-token as SSE events
      4. Persist the completed message

    After all agents respond, fires background shadow judgments.
    Yields SSE-formatted `data: {...}\n\n` strings.
    """
    chat, agents = await _load_chat_with_agents(db, chat_id)

    if not agents:
        yield _sse({"type": "error", "message": "No agents in this group configuration"})
        return

    # 1. Persist the user message
    user_msg = Message(chat_id=chat_id, role="user", content=user_content)
    db.add(user_msg)
    await db.flush()

    # 2. Get conversation history (now includes the user message)
    history = await _get_conversation_history(db, chat_id)

    # 3. Sequential agent responses
    for agent in agents:
        # Query this agent's judgment RAG
        judgments = await query_judgments(agent.id, user_content)

        # Build messages payload
        system_prompt = _build_agent_system_prompt(agent, judgments)
        messages = [{"role": "system", "content": system_prompt}] + history

        # Stream the response
        full_response = ""

        try:
            async for token in stream_chat_completion(
                model=agent.model_id,
                messages=messages,
            ):
                full_response += token
                yield _sse({
                    "type": "token",
                    "agent_id": str(agent.id),
                    "agent_name": agent.effective_name,
                    "agent_color": agent.avatar_color,
                    "token": token,
                })
        except Exception as exc:
            logger.exception("LLM streaming failed for agent %s", agent.effective_name)
            yield _sse({
                "type": "error",
                "message": f"Agent '{agent.effective_name}' failed: {exc}",
            })
            yield _sse({"type": "council_done"})
            return

        # Persist agent message
        agent_msg = Message(
            chat_id=chat_id,
            role="agent",
            agent_id=agent.id,
            content=full_response,
        )
        db.add(agent_msg)
        await db.flush()

        # Add this agent's response to history for the next agent
        history.append({
            "role": "assistant",
            "content": f"[{agent.effective_name}]: {full_response}",
        })

        yield _sse({
            "type": "agent_done",
            "agent_id": str(agent.id),
            "agent_name": agent.effective_name,
            "full_content": full_response,
        })

    # Commit all messages
    await db.commit()

    # 4. Fire background shadow judgments (Stream B)
    asyncio.create_task(
        _run_shadow_judgments(chat_id, agents, user_content)
    )

    yield _sse({"type": "council_done"})


# ── Stream B: Shadow Judgment (background) ───────────────────


async def _run_shadow_judgments(
    chat_id: uuid.UUID,
    agents: list[Agent],
    user_message: str,
) -> None:
    """
    Background task: each agent judges the user's message
    and stores the result in its ChromaDB collection.

    Runs concurrently across agents (they don't depend on each other).
    """
    async def judge_single(agent: Agent) -> None:
        try:
            messages = [
                {"role": "system", "content": agent.persona.shadow_judgment_prompt},
                {"role": "user", "content": user_message},
            ]

            judgment = await chat_completion(
                model=agent.model_id,
                messages=messages,
                temperature=0.3,
                max_tokens=300,
            )

            await store_judgment(
                agent_id=agent.id,
                user_message=user_message,
                judgment=judgment,
                chat_id=chat_id,
            )

            logger.info("Shadow judgment complete for agent %s", agent.effective_name)

        except Exception:
            logger.exception("Shadow judgment failed for agent %s", agent.effective_name)

    # Run all shadow judgments concurrently
    await asyncio.gather(*(judge_single(agent) for agent in agents))


# ── SSE formatting ───────────────────────────────────────────


def _sse(data: dict) -> str:
    """Format a dict as an SSE data line."""
    return f"data: {json.dumps(data)}\n\n"
