"""FastAPI application factory and entrypoint."""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.routers import agents, council, groups, personas

logging.basicConfig(
    level=getattr(logging, settings.log_level.upper(), logging.INFO),
    format="%(asctime)s | %(levelname)-7s | %(name)s | %(message)s",
)

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup / shutdown lifecycle."""
    logger.info("Council backend starting up")
    logger.info("OpenRouter base URL: %s", settings.openrouter_base_url)
    logger.info("ChromaDB: %s:%d", settings.chroma_host, settings.chroma_port)
    yield
    logger.info("Council backend shutting down")


app = FastAPI(
    title="Council API",
    description="AI Group Chat with sequential agent responses and shadow judgment RAG",
    version="0.1.0",
    lifespan=lifespan,
)

# ── CORS ─────────────────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.backend_cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Routers ──────────────────────────────────────────────────
app.include_router(personas.router, prefix="/api")
app.include_router(agents.router, prefix="/api")
app.include_router(groups.router, prefix="/api")
app.include_router(council.router, prefix="/api")


@app.get("/api/health")
async def health():
    return {"status": "ok", "service": "council-backend"}
