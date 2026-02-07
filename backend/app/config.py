"""Application configuration via environment variables."""

from pathlib import Path

from pydantic_settings import BaseSettings

# Find the .env in the project root (one level above backend/)
_env_file = Path(__file__).resolve().parent.parent.parent / ".env"


class Settings(BaseSettings):
    # ── Required ─────────────────────────────────────────────
    openrouter_api_key: str = ""

    # ── Optional (all have sensible defaults for local dev) ──
    openrouter_base_url: str = "https://openrouter.ai/api/v1"
    database_url: str = "postgresql+asyncpg://council:council@localhost:5432/council"
    chroma_host: str = "localhost"
    chroma_port: int = 8001
    backend_cors_origins: list[str] = ["http://localhost:3000"]
    log_level: str = "info"

    model_config = {"env_file": str(_env_file), "extra": "ignore"}


settings = Settings()
