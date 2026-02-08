"""ChromaDB memory service — per-agent judgment RAG via REST API.

Uses raw httpx calls to avoid chromadb Python client's Pydantic v1
incompatibility on Python 3.14.
"""

from __future__ import annotations

import logging
import uuid

import httpx

from app.config import settings

logger = logging.getLogger(__name__)

_http_client: httpx.AsyncClient | None = None


def _base_url() -> str:
    return f"http://{settings.chroma_host}:{settings.chroma_port}/api/v2"


async def _get_http() -> httpx.AsyncClient:
    global _http_client
    if _http_client is None:
        _http_client = httpx.AsyncClient(timeout=30.0)
    return _http_client


def _collection_name(agent_id: uuid.UUID) -> str:
    """Deterministic collection name for an agent's judgment store."""
    return f"agent_{str(agent_id).replace('-', '_')}"


async def _ensure_collection(name: str) -> str:
    """Get or create a collection, return its id."""
    http = await _get_http()
    base = _base_url()

    # Try to get existing collection
    resp = await http.get(f"{base}/tenants/default_tenant/databases/default_database/collections/{name}")
    if resp.status_code == 200:
        return resp.json()["id"]

    # Create it
    resp = await http.post(
        f"{base}/tenants/default_tenant/databases/default_database/collections",
        json={"name": name, "metadata": {"description": f"Shadow judgments collection"}},
    )
    if resp.status_code in (200, 201):
        return resp.json()["id"]

    # If already exists (race condition), fetch it
    resp = await http.get(f"{base}/tenants/default_tenant/databases/default_database/collections/{name}")
    resp.raise_for_status()
    return resp.json()["id"]


async def store_judgment(
    agent_id: uuid.UUID,
    user_message: str,
    judgment: str,
    chat_id: uuid.UUID,
) -> None:
    """Store a shadow judgment in the agent's ChromaDB collection."""
    http = await _get_http()
    base = _base_url()
    col_name = _collection_name(agent_id)

    col_id = await _ensure_collection(col_name)
    doc_id = str(uuid.uuid4())

    resp = await http.post(
        f"{base}/tenants/default_tenant/databases/default_database/collections/{col_id}/add",
        json={
            "ids": [doc_id],
            "documents": [judgment],
            "metadatas": [
                {
                    "agent_id": str(agent_id),
                    "chat_id": str(chat_id),
                    "user_message_preview": user_message[:200],
                }
            ],
        },
    )
    resp.raise_for_status()

    logger.info(
        "Stored judgment for agent %s (collection=%s, doc=%s)",
        agent_id,
        col_name,
        doc_id,
    )


async def query_judgments(
    agent_id: uuid.UUID,
    query_text: str,
    n_results: int = 5,
) -> list[str]:
    """
    Query an agent's judgment collection for past analyses relevant to the query.

    Returns list of judgment text strings, most relevant first.
    """
    http = await _get_http()
    base = _base_url()
    col_name = _collection_name(agent_id)

    # Try to get the collection
    resp = await http.get(f"{base}/tenants/default_tenant/databases/default_database/collections/{col_name}")
    if resp.status_code != 200:
        logger.debug("No judgment collection yet for agent %s", agent_id)
        return []

    col_id = resp.json()["id"]

    # Check count
    resp = await http.get(f"{base}/tenants/default_tenant/databases/default_database/collections/{col_id}/count")
    if resp.status_code != 200:
        return []
    count = resp.json()
    if count == 0:
        return []

    # Query
    resp = await http.post(
        f"{base}/tenants/default_tenant/databases/default_database/collections/{col_id}/query",
        json={
            "query_texts": [query_text],
            "n_results": min(n_results, count),
        },
    )
    if resp.status_code != 200:
        logger.warning("ChromaDB query failed: %s", resp.text)
        return []

    data = resp.json()
    documents = data.get("documents", [[]])[0]
    logger.info("Retrieved %d judgments for agent %s", len(documents), agent_id)
    return documents
