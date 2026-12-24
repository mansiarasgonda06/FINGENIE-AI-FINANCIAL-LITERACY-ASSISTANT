# FinGenie REST API Documentation

Base URL: `http://localhost:8000/api`

Protected endpoints require header: `Authorization: Bearer <access_token>`.

## Health
- `GET /health` — Service status, active database dialect, and `ai_configured` boolean.

## Authentication & Account (`/auth`)
- `POST /auth/register` — Create user account + profile, returns JWT and user object.
- `POST /auth/login` — Authenticate with email/password, returns JWT and user object.
- `POST /auth/logout` — Stateless logout acknowledgment.
- `POST /auth/forgot-password` — Generates hashed expiring reset token (`dev_reset_url` returned only when `APP_ENV=development`).
- `POST /auth/reset-password` — Validates token and replaces password hash.
- `GET /auth/me` *(auth)* — Current user + profile.
- `POST /auth/onboarding` *(auth)* — Save onboarding answers (all optional) and mark completed.
- `PUT /auth/settings` *(auth)* — Update profile, currency, notification preferences, and privacy toggles.
- `POST /auth/change-password` *(auth)* — Verify current password and update to new password.
- `GET /auth/export-data` *(auth)* — Download complete personal data snapshot as JSON.
- `DELETE /auth/account` *(auth)* — Permanently delete user and cascade all related records.

## Dashboard (`/dashboard`)
- `GET /dashboard/summary?period=this_month|last_month|last_3_months|custom&start_date=YYYY-MM-DD&end_date=YYYY-MM-DD` *(auth)*
- `GET /dashboard/analytics?period=...` *(auth)* — Monthly series, category breakdown, budget utilization, recent transactions, and savings progress.

## AI Financial Assistant (`/ai`)
- `GET /ai/status` *(auth)* — Check whether Gemini API is configured.
- `POST /ai/chat` *(auth, rate-limited)* — Send message (with optional `conversation_id`), persists user + assistant messages, injects RAG citations and anonymized financial context if permitted.
- `GET /ai/conversations` *(auth)* — List user conversations.
- `GET /ai/conversations/{id}` *(auth)* — Conversation with full message history.
- `DELETE /ai/conversations/{id}` *(auth)* — Delete conversation.

## Smart Budget Planner (`/budgets`)
- `GET /budgets` *(auth)* — List all monthly budgets.
- `POST /budgets` *(auth)* — Create monthly budget (`409` if month exists).
- `PUT /budgets/{id}` *(auth)* — Update budget and categories.
- `DELETE /budgets/{id}` *(auth)* — Delete budget.
- `POST /budgets/generate` *(auth, rate-limited)* — Compute tailored allocation + optional Gemini AI suggestions.

## Expense Statement Analyzer (`/expenses`)
- `POST /expenses/upload` *(auth)* — Multipart upload (`file`) supporting PDF, CSV, XLSX (max 10 MB). Extracts, normalizes, redacts PII, categorizes, saves transactions, and runs Gemini insights when configured.
- `GET /expenses` *(auth)* — Filterable transaction list (`category`, `transaction_type`, `document_id`, `start_date`, `end_date`, `search`).
- `POST /expenses` *(auth)* — Create manual transaction.
- `GET /expenses/analysis` *(auth)* — Totals, average, top category, category breakdown, monthly trend, largest transactions, uploaded document metadata, and AI insights.
- `PUT /expenses/{id}` *(auth)* — Update transaction / manually recategorize.
- `DELETE /expenses/{id}` *(auth)* — Delete transaction.
- `DELETE /expenses/documents/{id}` *(auth)* — Delete uploaded document metadata and cascade-delete all extracted transactions.

## Savings Goals (`/savings`)
- `GET /savings/goals` *(auth)* — Goals with computed remaining amount, completion %, months left, required monthly saving, and status.
- `POST /savings/goals` *(auth)* — Create goal (generates AI coaching note if Gemini is configured).
- `PUT /savings/goals/{id}` *(auth)* — Update goal.
- `DELETE /savings/goals/{id}` *(auth)* — Delete goal.

## Financial Learning & Quizzes (`/learning`)
- `GET /learning/topics` *(auth)* — All 14 topics merged with completion progress.
- `GET /learning/progress` *(auth)* — Overall progress and quiz history.
- `POST /learning/progress` *(auth)* — Mark topic complete / record mini-quiz score.
- `POST /learning/quiz` *(auth, rate-limited)* — Generate validated MCQ quiz via Gemini API.
- `POST /learning/quiz/submit` *(auth)* — Grade quiz answers and save result.
