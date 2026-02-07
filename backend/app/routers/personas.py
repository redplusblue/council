"""Persona CRUD endpoints."""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.dependencies import get_db
from app.models.schemas import PersonaCreate, PersonaRead
from app.models.tables import Persona

router = APIRouter(prefix="/personas", tags=["personas"])


@router.get("/", response_model=list[PersonaRead])
async def list_personas(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Persona).order_by(Persona.created_at))
    return result.scalars().all()


@router.post("/", response_model=PersonaRead, status_code=201)
async def create_persona(body: PersonaCreate, db: AsyncSession = Depends(get_db)):
    persona = Persona(**body.model_dump())
    db.add(persona)
    await db.flush()
    await db.refresh(persona)
    return persona


@router.get("/{persona_id}", response_model=PersonaRead)
async def get_persona(persona_id: uuid.UUID, db: AsyncSession = Depends(get_db)):
    persona = await db.get(Persona, persona_id)
    if not persona:
        raise HTTPException(404, "Persona not found")
    return persona


@router.put("/{persona_id}", response_model=PersonaRead)
async def update_persona(
    persona_id: uuid.UUID,
    body: PersonaCreate,
    db: AsyncSession = Depends(get_db),
):
    persona = await db.get(Persona, persona_id)
    if not persona:
        raise HTTPException(404, "Persona not found")
    for key, value in body.model_dump().items():
        setattr(persona, key, value)
    await db.flush()
    await db.refresh(persona)
    return persona


@router.delete("/{persona_id}", status_code=204)
async def delete_persona(persona_id: uuid.UUID, db: AsyncSession = Depends(get_db)):
    persona = await db.get(Persona, persona_id)
    if not persona:
        raise HTTPException(404, "Persona not found")
    await db.delete(persona)
