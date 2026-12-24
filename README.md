# FinGenie — AI Financial Literacy Assistant

> *"Make smarter money moves."*

FinGenie is a full-stack financial literacy platform built for college students, young professionals, and beginners learning personal finance, budgeting, saving habits, expense analysis, and foundational investing concepts.

## Features

- **Luxury Fintech Landing Page** — Editorial design system (Warm Ivory `#F8F7F3`, Deep Forest Green `#123C32`, Muted Champagne Gold `#C6A66A`, Obsidian `#151B19`) with all 11 marketing sections.
- **Complete Authentication & Onboarding** — Sign Up, Login, Forgot/Reset Password, Logout, Argon2 hashing, JWT auth, and personalized optional onboarding.
- **Live Data Dashboard** — Real user-entered summary cards, Recharts visualizations, date filters (`This month`, `Last month`, `Last 3 months`, `Custom range`), and clean empty states.
- **AI Financial Assistant** — Multi-conversation chat supporting **OpenAI** (`OPENAI_API_KEY`) and **Google Gemini** (`GEMINI_API_KEY`) with retrieval-augmented personal finance grounding, citations, copy/clear controls, and transparent setup notices when unconfigured.
- **Smart Monthly Budget Planner** — Interactive inputs, real-time calculations, allocation charts, month comparisons, CRUD persistence, and AI coaching tips.
- **Expense Statement Analyzer** — Drag-and-drop **PDF, CSV, and XLSX** upload, flexible column normalization, PII/account-number redaction, 11 expense categories with inline manual recategorization, spending insights, and full document/transaction deletion.
- **AI Savings Coach** — Goal tracking with automatic required monthly contribution calculations, status indicators, and coaching notes.
- **Financial Learning Center (14 Topics)** — Beginner-friendly lessons, real-world examples, terminology, practical scenarios, takeaways, mini-quizzes, and progress tracking.
- **Investment Basics & Interactive Calculators** — Compound Interest, SIP Educational, Savings, and Inflation calculators with Recharts visuals and clear hypothetical disclaimers.
- **AI-Powered Financial Quiz** — Dynamic Gemini MCQ quiz generation (beginner, intermediate, advanced), validation, scoring, explanations, and saved history.
- **Reports & Settings** — Printable reports, CSV transaction export, JSON personal data export, currency switching (INR default), privacy toggles, password change, and account deletion.

## Project Structure

```text
.
├── backend/
│   ├── app/
│   │   ├── ai/                  # Gemini service layer + RAG knowledge base
│   │   ├── api/routes/          # Auth, dashboard, AI, budgets, expenses, savings, learning
│   │   ├── core/                # Config, Argon2/JWT security, rate limiter
│   │   ├── database/            # SQLAlchemy engine, session, init
│   │   ├── document_processing/ # In-memory PDF, CSV, XLSX statement parser
│   │   ├── models/              # Normalized SQLAlchemy models (DECIMAL currency)
│   │   ├── schemas/             # Pydantic v2 validation schemas
│   │   ├── services/            # 14-topic financial literacy curriculum
│   │   └── main.py              # FastAPI application entrypoint
│   ├── migrations/              # Alembic database migrations (MySQL 8.0 ready)
│   ├── tests/                   # End-to-end API & parser verification tests
│   ├── alembic.ini
│   └── requirements.txt
├── frontend/
│   └── src/
│       ├── components/          # Brand logo & reusable UI primitives
│       ├── contexts/            # Auth & Toast contexts
│       ├── layouts/             # Responsive sidebar AppLayout
│       ├── pages/               # Landing, Auth, Onboarding, Dashboard, Assistant, Budget, Expenses, Savings, Learning, Investments, Reports, Settings
│       ├── services/            # Axios API client
│       ├── types/               # Shared TypeScript interfaces
│       └── utils/               # Currency/date formatting & chart palette
├── docs/
│   ├── architecture.md
│   ├── database-schema.md
│   └── api-documentation.md
├── .env.example
└── README.md
```

## Quick Start (Local Development)

### 1. Configure Environment Variables

Copy `.env.example` to `.env`:

```powershell
Copy-Item .env.example .env
```

Set:
- `SECRET_KEY` — a strong random string
- `DATABASE_URL` — your MySQL 8.0 URL, e.g.:
  `mysql+pymysql://fingenie:your_password@localhost:3306/fingenie`
  *(For quick local testing without MySQL, you can temporarily use `sqlite:///./fingenie_dev.db`.)*
- `AI_PROVIDER` — `auto`, `openai`, or `gemini`
- `OPENAI_API_KEY` — your key from [OpenAI Platform](https://platform.openai.com/api-keys) *(or)*
- `GEMINI_API_KEY` — your key from [Google AI Studio](https://aistudio.google.com/) (without a funded key, AI sections display an honest setup/quota notice instead of fake responses).

### 2. Run the Backend (FastAPI)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt

# If using MySQL 8.0, run Alembic migrations first:
alembic upgrade head

# Start API server
uvicorn app.main:app --reload --port 8000
```

API docs available at `http://localhost:8000/docs`.

### 3. Run the Frontend (React + Vite)

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. Vite proxies `/api` requests automatically to `http://localhost:8000`.

### 4. Run Backend Tests

```powershell
cd backend
pytest -v
```

## Safety & Privacy Note

FinGenie is strictly an **educational** financial literacy tool. It is not a SEBI-registered financial advisor, never guarantees investment returns, never recommends specific buy/sell securities, and never asks for banking passwords, OTPs, or card security codes.
