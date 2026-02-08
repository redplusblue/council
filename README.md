# 🏛️ Council — AI Group Chat

> Built with assistance from **Claude Opus 4.6** (GitHub Copilot) for accelerated prototyping and development.

A self-hosted multi-agent group chat where AI "council members" respond sequentially with distinct personas. Each agent has its own personality, model, and a hidden **Shadow Judgment** RAG system that silently analyzes every message you send — building a persistent memory that makes conversations feel increasingly personalized over time.

![License](https://img.shields.io/badge/license-GPLv3-blue)
![Stack](https://img.shields.io/badge/stack-FastAPI%20%2B%20Next.js-green)
![AI](https://img.shields.io/badge/LLM-OpenRouter-purple)

---

## How It Works

```
You send a message
    │
    ▼
┌─────────────────────────────────────────┐
│  For each Agent (sequentially):         │
│                                         │
│  1. Query ChromaDB for past judgments   │
│  2. Inject RAG context into prompt      │
│  3. Stream response via SSE             │
│  4. Persist message to Postgres         │
│  5. Background: run shadow judgment     │
│     └─ Store analysis in ChromaDB       │
└─────────────────────────────────────────┘
    │
    ▼
All agents done → council_done event
```

**Shadow Judgments** are invisible analyses each agent performs on your messages — assessing intent, tone, technical accuracy, and more. These accumulate in per-agent vector collections and get injected into future prompts as RAG context, so each agent develops its own evolving "read" on you.

---

## Architecture

```
┌──────────────┐     SSE Stream      ┌──────────────┐
│   Next.js    │◄────────────────────►│   FastAPI    │
│   Frontend   │     REST API         │   Backend    │
│   :3000      │────────────────────►│   :8000      │
└──────────────┘                      └──────┬───────┘
                                             │
                              ┌──────────────┼──────────────┐
                              │              │              │
                        ┌─────▼─────┐  ┌─────▼─────┐  ┌────▼────┐
                        │ PostgreSQL│  │  ChromaDB  │  │OpenRouter│
                        │   :5432   │  │   :8001    │  │   API   │
                        └───────────┘  └───────────┘  └─────────┘
```

| Component | Purpose |
|-----------|---------|
| **Next.js 15** | Dark-themed chat UI with SSE streaming, entity management panels |
| **FastAPI** | Async API with sequential agent orchestration |
| **PostgreSQL 17** | Personas, agents, group configs, chats, messages |
| **ChromaDB** | Per-agent vector collections for shadow judgment RAG |
| **OpenRouter** | Access to any LLM (GPT-4o, Claude, Llama, Gemini, etc.) |

---

## Quick Start (Docker Compose)

**Prerequisites:** [Docker](https://docs.docker.com/get-docker/) and an [OpenRouter API key](https://openrouter.ai/keys).

### 1. Clone & configure

```bash
git clone https://github.com/redplusblue/council.git
cd council
cp .env.example .env
```

### 2. Add your API key

Edit `.env` and replace the placeholder:

```env
OPENROUTER_API_KEY=sk-or-v1-your-actual-key
```

That's the only required config. Everything else has working defaults.

### 3. Launch

```bash
docker compose up --build
```

Wait for all 4 services to start (first build takes 2–3 minutes).

### 4. Open

- **Frontend:** [http://localhost:3000](http://localhost:3000)
- **API docs:** [http://localhost:8000/docs](http://localhost:8000/docs)

The database is auto-seeded with 3 example personas (Realist, Optimist, Cynic), 3 agents, and a "Tech Council" group config. Click **"+ Tech Council"** in the sidebar to start chatting immediately.

### Managing the stack

```bash
# Stop all services
docker compose down

# Stop and wipe all data (fresh start)
docker compose down -v

# Tail logs for a specific service
docker compose logs -f backend

# Rebuild after code changes
docker compose up --build
```

---

## What You Can Do

### From the UI (sidebar → "Manage Council")

- **Personas** — Create/edit/delete personalities with custom system prompts and shadow judgment prompts
- **Agents** — Assign a persona, pick any OpenRouter model, set a display name and avatar color
- **Group Configs** — Name a council and select which agents participate
- **Conversations** — Start a session from any config, watch agents stream responses in real-time

### From the API

Full interactive docs at [http://localhost:8000/docs](http://localhost:8000/docs):

| Endpoint | Description |
|----------|-------------|
| `GET/POST /api/personas/` | Persona CRUD |
| `GET/POST /api/agents/` | Agent CRUD (with persona eager-loading) |
| `GET/POST /api/configs/` | Group config CRUD |
| `GET/POST /api/chats/` | Chat session management |
| `POST /api/council/{id}/message` | SSE streaming council response |
| `GET /api/health` | Health check |

---

## Configuration

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `OPENROUTER_API_KEY` | **Yes** | — | Your [OpenRouter API key](https://openrouter.ai/keys) |
| `OPENROUTER_BASE_URL` | No | `https://openrouter.ai/api/v1` | API endpoint |
| `DATABASE_URL` | No | `...council:council@localhost:5432/council` | Postgres connection (auto-set in Docker) |
| `CHROMA_HOST` | No | `localhost` | ChromaDB hostname (auto-set in Docker) |
| `CHROMA_PORT` | No | `8001` | ChromaDB port |
| `LOG_LEVEL` | No | `info` | `debug` / `info` / `warning` / `error` |
| `POSTGRES_PASSWORD` | No | `council` | DB password (Docker Compose) |

---

## Project Structure

```
council/
├── docker-compose.yml          # Full stack (4 services)
├── .env.example                # Copy to .env, add API key
│
├── backend/                    # Python 3.12 / FastAPI
│   ├── app/
│   │   ├── main.py             # App factory, CORS, routers
│   │   ├── config.py           # Pydantic settings from .env
│   │   ├── core/               # DB engine + session dependency
│   │   ├── models/             # SQLAlchemy tables + Pydantic schemas
│   │   ├── routers/            # REST endpoints
│   │   └── services/           # LLM client, council orchestration, ChromaDB RAG
│   ├── Dockerfile
│   └── pyproject.toml
│
├── frontend/                   # Next.js 15 / React 19 / Tailwind
│   ├── src/
│   │   ├── components/         # Chat, sidebar, settings, modals
│   │   ├── hooks/              # useCouncilStream (SSE)
│   │   └── lib/                # Typed API client + utils
│   ├── Dockerfile
│   └── package.json
│
└── db/init.sql                 # Schema DDL + seed data
```

---

## Local Development

For running outside Docker with hot-reload, see **[DEV.md](DEV.md)**.

---

## Security Checklist

Before making this repo public or deploying anywhere:

- [ ] **`.env` is gitignored** — never committed (verified in `.gitignore`)
- [ ] **No real API keys in source** — only placeholders in `.env.example`
- [ ] **No hardcoded credentials** — all secrets flow through environment variables
- [ ] **Default Postgres password is `council`** — change for non-local deployments
- [ ] **No authentication** — designed for local/personal use; add auth before exposing publicly
- [ ] **CORS locked to localhost** — update `BACKEND_CORS_ORIGINS` if deploying
- [ ] **Shadow judgments stay local** — stored in ChromaDB volumes, never sent to third parties

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 15, React 19, Tailwind CSS 3.4, lucide-react |
| Backend | FastAPI, SQLAlchemy 2.0 (async), Pydantic 2, OpenAI SDK |
| Database | PostgreSQL 17 |
| Vector Store | ChromaDB 0.6.3 (accessed via REST/httpx) |
| LLM Gateway | OpenRouter (100+ models, single API key) |
| Streaming | Server-Sent Events (SSE) |
| Infra | Docker Compose |

---

## License

[GPLv3](LICENSE)

---

<sub>🏛️ AI-assisted development with **Claude Opus 4.6** — used as a coding partner for prototyping, debugging, and documentation.</sub>