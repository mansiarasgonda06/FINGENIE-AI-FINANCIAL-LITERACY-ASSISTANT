# FinGenie Architecture

## Overview

FinGenie is a full-stack AI-powered financial literacy platform designed for students and young beginners.

```text
Browser (React + TypeScript + Vite + Tailwind + Recharts)
        │  HTTPS / REST JSON + JWT Bearer Auth
        ▼
FastAPI Backend (Python 3.11+ / Pydantic v2 / SQLAlchemy 2.x)
   ├── Security Layer (Argon2 hashing, JWT, CORS, rate limiter, user isolation)
   ├── Document Processor (in-memory PDF/CSV/XLSX parsing + PII redaction)
   ├── AI Service Layer (OpenAI / Gemini via FinGenieAIService)
   ├── Persistent RAG Vector Engine (chunking + TF-IDF cosine + optional neural dense embeddings over 10 guides, 14 lessons & custom PDF/TXT/MD docs)
   └── Relational Database (MySQL 8.0 recommended; SQLite supported for local tests)
```

## Key Design Decisions

1. **Privacy-First Document Handling**: Uploaded bank/expense statements are read into memory, parsed into normalized transactions, stripped of account numbers / card numbers / PAN / IFSC / emails, and never saved permanently as raw files on disk. Users can delete any uploaded document and cascade-delete all extracted transactions.
2. **Honest AI Integration**: The `GeminiAIService` abstraction in `backend/app/ai/gemini_service.py` wraps Google's `google-genai` SDK with retrieval-augmented grounding (`backend/app/ai/knowledge_base.py`). When `GEMINI_API_KEY` is not set, endpoints explicitly return `ai_configured: false` with setup guidance—never fabricated responses.
3. **DECIMAL Financial Precision**: Every monetary column uses `Numeric(14, 2)` (`DECIMAL(14, 2)` in MySQL), avoiding binary floating-point rounding drift.
4. **Strict User Data Isolation**: Every protected route resolves the authenticated user from the signed JWT and filters all SQL queries by `user_id == current_user.id`.
5. **Frontend Architecture**:
   - `React Router v6` manages marketing, auth, onboarding, and authenticated workspace routes.
   - `@tanstack/react-query` handles caching, invalidation, loading, and error states cleanly.
   - Consistent warm-ivory, deep forest green, champagne gold, and obsidian design tokens live in `frontend/tailwind.config.js` and `frontend/src/index.css`.
