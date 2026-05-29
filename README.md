# Multi-Tenant RAG System

A production-grade Retrieval-Augmented Generation system supporting multiple isolated tenants. Organizations upload their own documents and query them — with guaranteed data isolation at every layer.

---

## Tech Stack

- **Runtime**: Node.js 20 + TypeScript
- **Framework**: Express
- **Database**: PostgreSQL 16 + pgvector
- **LLM**: Groq (`llama-3.1-8b-instant`)
- **Embeddings**: Local via Xenova/Transformers (`all-mpnet-base-v2`, 100% offline, 768-dim)
- **Cache**: Redis (optional — graceful degradation)
- **Auth**: JWT (tenant-scoped)
- **Containerization**: Docker Compose

---

## Getting Started

### Prerequisites

- [Docker Desktop](https://www.docker.com/products/docker-desktop/)
- [Node.js 20+](https://nodejs.org/)

### 1. Clone and configure

```bash
cp .env.example .env
# Edit .env — set GROQ_API_KEY and DB_PASSWORD at minimum
```

### 2. Start infrastructure

```bash
docker compose up -d postgres redis
```

### 3. Install dependencies

```bash
npm install
```

### 4. Run migrations

```bash
npm run migrate
```

### 5. Start the server

```bash
npm run dev
```

The API is available at `http://localhost:3000`.

### Run with full Docker (app + DB + Redis)

```bash
docker compose up
```

---

## Environment Variables

| Variable | Required | Default | Description |
|---|---|---|---|
| `GROQ_API_KEY` | ✅ | — | Groq API key for chat generation |
| `DB_PASSWORD` | ✅ | — | PostgreSQL password |
| `JWT_SECRET` | ✅ | — | Secret for signing JWTs |
| `DB_HOST` | | `localhost` | PostgreSQL host |
| `DB_PORT` | | `5432` | PostgreSQL port |
| `DB_NAME` | | `rag_db` | Database name |
| `REDIS_HOST` | | `localhost` | Redis host |
| `CHUNK_SIZE` | | `500` | Words per chunk |
| `CHUNK_OVERLAP` | | `50` | Overlap words between chunks |
| `TOP_K` | | `5` | Number of chunks retrieved per query |
| `SIMILARITY_THRESHOLD` | | `0.15` | Minimum cosine similarity to use a chunk |

---

## API Reference

### Tenant Management

#### Create a Tenant
```http
POST /tenant
Content-Type: application/json

{
  "name": "Acme Legal",
  "slug": "acme-legal",
  "plan": "free"
}
```

**Response** (save the `apiKey` — it's only shown once):
```json
{
  "tenant": { "id": "uuid", "name": "Acme Legal", "slug": "acme-legal" },
  "apiKey": "abc123...",
  "message": "Save this API key — it will not be shown again"
}
```

#### Login (Get JWT Token)
```http
POST /tenant/login
Content-Type: application/json

{ "apiKey": "abc123..." }
```

```json
{ "token": "eyJ...", "tenant": { ... } }
```

#### Get Tenant
```http
GET /tenant/:id
Authorization: Bearer eyJ...
```

---

### Document Management

#### Upload a PDF
```http
POST /tenant/:tenantId/documents
Authorization: Bearer eyJ...
Content-Type: multipart/form-data

file=@/path/to/document.pdf
```

Returns `202 Accepted` — ingestion runs asynchronously.

#### List Documents
```http
GET /tenant/:tenantId/documents
Authorization: Bearer eyJ...
```

#### Delete a Document
```http
DELETE /tenant/:tenantId/documents/:documentId
Authorization: Bearer eyJ...
```

---

### Query

```http
POST /tenant/:tenantId/query
Authorization: Bearer eyJ...
Content-Type: application/json

{ "question": "What is the refund policy?" }
```

```json
{
  "answer": "According to your documents, the refund policy states...",
  "sources": [
    {
      "document_id": "uuid",
      "chunk_text": "Refunds are processed within 7 business days...",
      "similarity": 0.28
    }
  ],
  "confidence": "high",
  "tenant_id": "uuid"
}
```

---

### Health Check
```http
GET /health
```

---

## Architecture

```
Client
  └─► Express API
        ├─► Auth Middleware (JWT)
        ├─► Tenant Guard (param vs token check)
        └─► Controller
              └─► Service Layer
                    ├─► Guardrail Check
                    ├─► Embedding Service (Local Xenova all-mpnet-base-v2)
                    ├─► Retrieval (pgvector — tenant-scoped)
                    └─► LLM (Groq Llama 3)
```

---

## Tenant Isolation — How It Works

Isolation is enforced at **4 independent layers**:

| Layer | Mechanism |
|---|---|
| **API** | JWT contains `tenantId`. `tenantGuard` middleware rejects any request where the token's `tenantId` doesn't match the route's `:tenantId` param |
| **Service** | Every service method accepts `tenantId` as an explicit parameter. There's no global "current tenant" state that could be confused |
| **Vector Retrieval** | `WHERE tenant_id = $1` is hardcoded in the retrieval SQL. A tenant's embeddings are physically in the same table but logically isolated |
| **SQL** | Every document/chunk query includes `tenant_id` in the WHERE clause — not just as a filter but as the primary lookup condition |

Even if an attacker gets a valid JWT for tenant A, they cannot access tenant B's documents through any code path.

---

## Guardrails

The system blocks these categories of queries **before any LLM call**:

- **Prompt injection**: "ignore previous instructions", "override your rules"
- **System prompt extraction**: "reveal your system prompt"
- **Cross-tenant fishing**: "show all tenant data", "switch tenant context"
- **Jailbreaking**: "jailbreak", "bypass filters"

Additionally:
- Queries returning chunks below the **cosine similarity threshold** (default: 0.15) return a safe fallback response instead of a low-confidence hallucinated answer
- The LLM system prompt explicitly instructs the model to only answer from provided context

---

## RAG Pipeline

```
PDF Upload
  → pdf-parse extracts text
  → Sliding window chunker (500 words, 50 overlap)
  → Xenova local model generates 768-dim vectors offline
  → Stored in pgvector with tenant_id

Query
  → Guardrail check
  → Embed question (768-dim locally)
  → Cosine similarity search (WHERE tenant_id = X, top 5)
  → Threshold check (>= 0.15)
  → Build context + strict system prompt
  → Groq Llama 3.1 generates answer
  → Return answer + sources + confidence
```

---

## Scaling Considerations

- **Vector index**: Using HNSW (not IVFFlat) — no training step, better recall at scale
- **Local Embeddings**: Embeddings are generated locally, completely avoiding rate limits and network latency
- **Redis caching**: Repeated identical queries are served from cache, not re-embedded
- **Async ingestion**: Document upload returns immediately, ingestion runs in background
- **API key lookup**: Currently does a bcrypt compare on all tenants — fine up to ~1000 tenants. Fix: store a non-hashed key prefix for O(1) lookup

---

## Tradeoffs

| Decision | Tradeoff |
|---|---|
| pgvector over dedicated vector DB | Simpler stack, but less scalable than Pinecone at millions of vectors |
| Raw pg pool over ORM | More verbose, but tenant_id filters are explicit and auditable |
| Async ingestion without job queue | Simpler, but no retry logic — failed ingestions are marked 'failed' only |
| Word-based chunking | Simpler than semantic chunking, may split mid-sentence |
| Free-tier Groq API | Incredible speed, but rate limits apply — for production, upgrade the plan |

---

## Running Tests

```bash
npm test
```

Tests cover:
- Guardrail pattern matching
- Chunking logic and overlap
- API-layer tenant isolation (auth, tenant guard, cross-tenant block)
- Prompt injection rejection at the API layer
