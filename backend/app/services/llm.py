"""OpenRouter LLM client — streaming chat completions via the OpenAI SDK."""

from __future__ import annotations

import logging
from collections.abc import AsyncGenerator

from openai import AsyncOpenAI

from app.config import settings

logger = logging.getLogger(__name__)

_client: AsyncOpenAI | None = None


def get_openrouter_client() -> AsyncOpenAI:
    """Lazily create and return a singleton async OpenAI client pointed at OpenRouter."""
    global _client
    if _client is None:
        _client = AsyncOpenAI(
            api_key=settings.openrouter_api_key,
            base_url=settings.openrouter_base_url,
            default_headers={
                "HTTP-Referer": "https://github.com/council",
                "X-Title": "Council AI Group Chat",
            },
        )
    return _client


async def stream_chat_completion(
    model: str,
    messages: list[dict[str, str]],
    *,
    temperature: float = 0.7,
    max_tokens: int = 2048,
) -> AsyncGenerator[str, None]:
    """
    Stream a chat completion from OpenRouter, yielding content deltas.

    Args:
        model: OpenRouter model ID (e.g. "anthropic/claude-sonnet-4").
        messages: OpenAI-format message list (role + content dicts).
        temperature: Sampling temperature.
        max_tokens: Maximum tokens in the response.

    Yields:
        Content token strings as they arrive.
    """
    client = get_openrouter_client()

    logger.info("Streaming %s (temp=%.1f, max_tokens=%d)", model, temperature, max_tokens)

    stream = await client.chat.completions.create(
        model=model,
        messages=messages,
        temperature=temperature,
        max_tokens=max_tokens,
        stream=True,
    )

    async for chunk in stream:
        if chunk.choices and chunk.choices[0].delta.content:
            yield chunk.choices[0].delta.content


async def chat_completion(
    model: str,
    messages: list[dict[str, str]],
    *,
    temperature: float = 0.5,
    max_tokens: int = 512,
) -> str:
    """
    Non-streaming chat completion — used for shadow judgments.

    Returns:
        The full assistant response as a string.
    """
    client = get_openrouter_client()

    logger.info("Non-stream %s (temp=%.1f, max_tokens=%d)", model, temperature, max_tokens)

    response = await client.chat.completions.create(
        model=model,
        messages=messages,
        temperature=temperature,
        max_tokens=max_tokens,
        stream=False,
    )

    return response.choices[0].message.content or ""
