"""Group Configuration & Group Chat endpoints."""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.dependencies import get_db
from app.models.schemas import (
    GroupChatCreate,
    GroupChatRead,
    GroupConfigCreate,
    GroupConfigRead,
    MessageRead,
)
from app.models.tables import Agent, GroupChat, GroupConfig, Message

router = APIRouter(tags=["groups"])


# ── Group Configs ────────────────────────────────────────────


@router.get("/configs", response_model=list[GroupConfigRead])
async def list_configs(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(GroupConfig).order_by(GroupConfig.created_at))
    return result.scalars().all()


@router.post("/configs", response_model=GroupConfigRead, status_code=201)
async def create_config(body: GroupConfigCreate, db: AsyncSession = Depends(get_db)):
    config = GroupConfig(**body.model_dump())
    db.add(config)
    await db.flush()
    await db.refresh(config)
    return config


@router.get("/configs/{config_id}", response_model=GroupConfigRead)
async def get_config(config_id: uuid.UUID, db: AsyncSession = Depends(get_db)):
    config = await db.get(GroupConfig, config_id)
    if not config:
        raise HTTPException(404, "Group config not found")
    return config


@router.put("/configs/{config_id}", response_model=GroupConfigRead)
async def update_config(
    config_id: uuid.UUID,
    body: GroupConfigCreate,
    db: AsyncSession = Depends(get_db),
):
    config = await db.get(GroupConfig, config_id)
    if not config:
        raise HTTPException(404, "Group config not found")
    for key, value in body.model_dump().items():
        setattr(config, key, value)
    await db.flush()
    await db.refresh(config)
    return config


@router.delete("/configs/{config_id}", status_code=204)
async def delete_config(config_id: uuid.UUID, db: AsyncSession = Depends(get_db)):
    config = await db.get(GroupConfig, config_id)
    if not config:
        raise HTTPException(404, "Group config not found")
    await db.delete(config)


# ── Group Chats ──────────────────────────────────────────────


@router.get("/chats", response_model=list[GroupChatRead])
async def list_chats(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(GroupChat).order_by(GroupChat.created_at.desc()))
    return result.scalars().all()


@router.post("/chats", response_model=GroupChatRead, status_code=201)
async def create_chat(body: GroupChatCreate, db: AsyncSession = Depends(get_db)):
    # Verify the config exists
    config = await db.get(GroupConfig, body.group_config_id)
    if not config:
        raise HTTPException(404, "Group config not found")
    chat = GroupChat(**body.model_dump())
    db.add(chat)
    await db.flush()
    await db.refresh(chat)
    return chat


@router.get("/chats/{chat_id}", response_model=GroupChatRead)
async def get_chat(chat_id: uuid.UUID, db: AsyncSession = Depends(get_db)):
    chat = await db.get(GroupChat, chat_id)
    if not chat:
        raise HTTPException(404, "Chat not found")
    return chat


@router.get("/chats/{chat_id}/messages", response_model=list[MessageRead])
async def list_messages(chat_id: uuid.UUID, db: AsyncSession = Depends(get_db)):
    """Get all messages in a chat, ordered chronologically."""
    stmt = (
        select(Message)
        .options(selectinload(Message.agent).selectinload(Agent.persona))
        .where(Message.chat_id == chat_id)
        .order_by(Message.created_at)
    )
    result = await db.execute(stmt)
    return result.scalars().all()


@router.delete("/chats/{chat_id}", status_code=204)
async def delete_chat(chat_id: uuid.UUID, db: AsyncSession = Depends(get_db)):
    chat = await db.get(GroupChat, chat_id)
    if not chat:
        raise HTTPException(404, "Chat not found")
    await db.delete(chat)
