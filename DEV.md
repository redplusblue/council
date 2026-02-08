# 🛠️ Local Development Guide

Run the backend and frontend outside Docker with hot-reload for faster iteration.

---

## Prerequisites

- **Python 3.12+** (3.13 recommended; 3.14 has compatibility issues with some deps)
- **Node.js 20+** (22 LTS recommended)
- **Docker** (for Postgres and ChromaDB only)
- An [OpenRouter API key](https://openrouter.ai/keys)

---

## 1. Environment Setup

```bash
cd council
cp .env.example .env
```

Edit `.env` and add your API key:

```env
OPENROUTER_API_KEY=sk-or-v1-your-actual-key
```

The defaults are configured for local dev — Postgres on `localhost:5432`, ChromaDB on `localhost:8001`.

---

## 2. Start Infrastructure (Postgres + ChromaDB)

Only the databases run in Docker:

```bash
docker compose up -d db chromadb
```

Verify they're healthy:

```bash
docker compose ps
# db should show "healthy", chromadb should show "running"
```

The database is auto-initialized with schema and seed data from `db/init.sql` on first run.

---

## 3. Backend (FastAPI)

### Install dependencies

```bash
cd backend
python -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -e ".[dev]"
```

> **Python 3.14 note:** If you're on Python 3.14, the editable install may fail due to `hatchling` compatibility. Install dependencies directly instead:
> ```bash
> pip install fastapi uvicorn[standard] sqlalchemy[asyncio] asyncpg alembic \
>     pydantic pydantic-settings openai httpx python-dotenv hatchling
> ```

### Run with hot-reload

```bash
uvicorn app.main:app --reload --port 8000
```

### Verify

```bash
curl http://localhost:8000/api/health
# {"status":"ok","service":"council-backend"}

curl http://localhost:8000/api/personas/ | python -m json.tool
# Should return 3 seeded personas
```

### API docs

Open [http://localhost:8000/docs](http://localhost:8000/docs) for the interactive Swagger UI.

---

## 4. Frontend (Next.js)

### Install dependencies

```bash
cd frontend
npm install
```

### Run with hot-reload

```bash
npx next dev --port 3000
```

The Next.js dev server proxies `/api/*` requests to `http://localhost:8000` automatically (configured in `next.config.js`).

### Verify

Open [http://localhost:3000](http://localhost:3000). You should see the Council UI with the sidebar showing "Tech Council" under "New Council Session".

---

## 5. All-in-One (tmux / separate terminals)

You need 3 processes running:

| Terminal | Command | Port |
|----------|---------|------|
| 1 | `docker compose up -d db chromadb` | 5432, 8001 |
| 2 | `cd backend && source .venv/bin/activate && uvicorn app.main:app --reload --port 8000` | 8000 |
| 3 | `cd frontend && npx next dev --port 3000` | 3000 |

Or use background processes:

```bash
# Start infra
docker compose up -d db chromadb

# Start backend (background)
cd backend && source .venv/bin/activate
nohup uvicorn app.main:app --reload --port 8000 > /tmp/council-backend.log 2>&1 &

# Start frontend (background)
cd ../frontend
nohup npx next dev --port 3000 > /tmp/council-frontend.log 2>&1 &

# Tail logs
tail -f /tmp/council-backend.log /tmp/council-frontend.log
```

---

## Project Layout

```
backend/
├── app/
│   ├── main.py              # FastAPI app, CORS, router registration
│   ├── config.py            # Pydantic settings (reads .env)
│   ├── core/
│   │   ├── __init__.py      # SQLAlchemy async engine + session factory
│   │   └── dependencies.py  # get_db() FastAPI dependency
│   ├── models/
│   │   ├── tables.py        # ORM: Persona, Agent, GroupConfig, GroupChat, Message
│   │   └── schemas.py       # Pydantic: request/response schemas, SSE events
│   ├── routers/
│   │   ├── personas.py      # CRUD /api/personas/
│   │   ├── agents.py        # CRUD /api/agents/ (eager-loads persona)
│   │   ├── groups.py        # CRUD /api/configs/, /api/chats/, messages
│   │   └── council.py       # POST /api/council/{id}/message → SSE
│   └── services/
│       ├── llm.py           # OpenRouter client (OpenAI SDK, streaming)
│       ├── council.py       # Orchestration: sequential agents + shadow judgments
│       └── memory.py        # ChromaDB REST API via httpx (per-agent collections)
├── alembic/                 # Migration scaffolding (schema managed by init.sql)
├── pyproject.toml
└── Dockerfile

frontend/
├── src/
│   ├── app/
│   │   ├── layout.tsx       # Root layout, metadata, dark mode
│   │   └── page.tsx         # Renders <ChatLayout />
│   ├── components/
│   │   ├── chat-layout.tsx  # Main orchestrator (chat view ↔ settings view)
│   │   ├── sidebar.tsx      # Config list, chat history, settings button
│   │   ├── chat/            # message-list, message-bubble, input-bar, agent-avatar
│   │   ├── settings/        # persona-manager, agent-manager, group-config-manager
│   │   └── ui/modal.tsx     # Reusable modal component
│   ├── hooks/
│   │   └── use-council-stream.ts  # SSE consumer, message state management
│   ├── lib/
│   │   ├── api.ts           # Typed fetch wrapper + all API methods
│   │   └── utils.ts         # cn(), formatTime(), getInitials()
│   └── styles/
│       └── globals.css      # Dark theme, scrollbars, animations
├── next.config.js           # API proxy rewrites
├── tailwind.config.js
└── Dockerfile
```

---

## Key Patterns

### SSE Streaming Flow

1. Frontend calls `POST /api/council/{chat_id}/message` with `{ content: "..." }`
2. Backend returns `text/event-stream` response
3. For each agent (sequentially):
   - Queries ChromaDB for past shadow judgments on this user
   - Injects RAG context into the agent's system prompt
   - Streams LLM response token-by-token as `token` events
   - Emits `agent_done` event with full content
   - Fires background `asyncio.create_task` for shadow judgment
4. After all agents: emits `council_done` event
5. Frontend `useCouncilStream` hook accumulates tokens into message bubbles

### Shadow Judgment (RAG)

Each agent has a private ChromaDB collection (`judgments_{agent_id}`). After every user message, a background task:
1. Sends the user's message + the agent's shadow judgment prompt to the LLM
2. Gets back an analysis (intent, tone, accuracy, etc.)
3. Stores it as a vector document in ChromaDB

On the next message, the agent queries its collection for relevant past judgments and injects them into its system prompt, creating evolving context.

### Database

Schema is managed by `db/init.sql` (runs on first `docker compose up`). Alembic is scaffolded but not actively used — if you modify `tables.py`, either:
- Update `init.sql` to match and `docker compose down -v && docker compose up`
- Or generate an Alembic migration: `alembic revision --autogenerate -m "description"`

---

## Troubleshooting

### Backend can't connect to Postgres

```
sqlalchemy.exc.OperationalError: connection refused
```

Make sure Postgres is running: `docker compose up -d db` and check `DATABASE_URL` in `.env` points to `localhost:5432`.

### Frontend shows empty sidebar

The Next.js proxy may not be forwarding correctly. Check:
- Backend is running on port 8000
- `next.config.js` has `skipTrailingSlashRedirect: true`
- Try `curl http://localhost:3000/api/personas/` — should return JSON

### ChromaDB errors in backend logs

Verify ChromaDB is running: `curl http://localhost:8001/api/v2` should return version info. Check `CHROMA_HOST=localhost` and `CHROMA_PORT=8001` in `.env`.

### "Failed to save persona" in UI

This was caused by Next.js stripping trailing slashes from proxied requests. Fixed by `skipTrailingSlashRedirect: true` in `next.config.js`. If it recurs, check browser DevTools Network tab for 307 redirects.

---

## Linting & Formatting

```bash
# Backend (Python)
cd backend
ruff check .
ruff format .

# Frontend (if ESLint is configured)
cd frontend
npx next lint
```

---

## Resetting Everything

```bash
# Wipe database + vector store (fresh start)
docker compose down -v
docker compose up -d db chromadb
# Wait a few seconds for Postgres to initialize, then restart backend
```
