"""Council endpoint — SSE streaming of sequential agent responses."""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.dependencies import get_db
from app.models.schemas import MessageCreate
from app.models.tables import GroupChat
from app.services.council import stream_council_response

router = APIRouter(prefix="/council", tags=["council"])


@router.post("/{chat_id}/message")
async def send_message(
    chat_id: uuid.UUID,
    body: MessageCreate,
    db: AsyncSession = Depends(get_db),
):
    """
    Send a user message to the council.

    Returns an SSE stream with sequential agent responses.
    Each event is a JSON object with one of these types:
    - `token`: A token chunk from an agent (includes agent_id, agent_name, agent_color, token)
    - `agent_done`: An agent finished responding (includes full_content)
    - `council_done`: All agents have responded
    - `error`: Something went wrong
    """
    # Verify chat exists
    chat = await db.get(GroupChat, chat_id)
    if not chat:
        raise HTTPException(404, "Chat not found")

    return StreamingResponse(
        stream_council_response(db, chat_id, body.content),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )
