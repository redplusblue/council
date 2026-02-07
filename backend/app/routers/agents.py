"""Agent CRUD endpoints."""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.dependencies import get_db
from app.models.schemas import AgentCreate, AgentRead
from app.models.tables import Agent

router = APIRouter(prefix="/agents", tags=["agents"])


@router.get("/", response_model=list[AgentRead])
async def list_agents(db: AsyncSession = Depends(get_db)):
    stmt = select(Agent).options(selectinload(Agent.persona)).order_by(Agent.created_at)
    result = await db.execute(stmt)
    return result.scalars().all()


@router.post("/", response_model=AgentRead, status_code=201)
async def create_agent(body: AgentCreate, db: AsyncSession = Depends(get_db)):
    agent = Agent(**body.model_dump())
    db.add(agent)
    await db.flush()
    # Reload with persona
    stmt = select(Agent).options(selectinload(Agent.persona)).where(Agent.id == agent.id)
    result = await db.execute(stmt)
    return result.scalar_one()


@router.get("/{agent_id}", response_model=AgentRead)
async def get_agent(agent_id: uuid.UUID, db: AsyncSession = Depends(get_db)):
    stmt = select(Agent).options(selectinload(Agent.persona)).where(Agent.id == agent_id)
    result = await db.execute(stmt)
    agent = result.scalar_one_or_none()
    if not agent:
        raise HTTPException(404, "Agent not found")
    return agent


@router.put("/{agent_id}", response_model=AgentRead)
async def update_agent(
    agent_id: uuid.UUID,
    body: AgentCreate,
    db: AsyncSession = Depends(get_db),
):
    agent = await db.get(Agent, agent_id)
    if not agent:
        raise HTTPException(404, "Agent not found")
    for key, value in body.model_dump().items():
        setattr(agent, key, value)
    await db.flush()
    stmt = select(Agent).options(selectinload(Agent.persona)).where(Agent.id == agent.id)
    result = await db.execute(stmt)
    return result.scalar_one()


@router.delete("/{agent_id}", status_code=204)
async def delete_agent(agent_id: uuid.UUID, db: AsyncSession = Depends(get_db)):
    agent = await db.get(Agent, agent_id)
    if not agent:
        raise HTTPException(404, "Agent not found")
    await db.delete(agent)
