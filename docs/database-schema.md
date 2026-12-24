# FinGenie Database Schema

All tables use UUID `CHAR(36)` / `VARCHAR(36)` primary keys, UTC timestamps (`created_at`, `updated_at`), foreign keys with `ON DELETE CASCADE`, and `DECIMAL(14, 2)` for all monetary values.

## Entity Relationship Summary

| Table | Purpose | Key Columns & Constraints |
|---|---|---|
| `users` | Authentication accounts | `id` (PK), `full_name`, `email` (UNIQUE, IDX), `password_hash`, `is_active` |
| `user_profiles` | Onboarding & preferences | `user_id` (FK UNIQUE -> `users`), `display_name`, `age_range`, `occupation`, `monthly_income_range`, `experience_level`, `primary_goal`, `preferred_currency` (default `INR`), `notification_preferences` (JSON), `privacy_settings` (JSON), `onboarding_completed` |
| `password_reset_tokens` | Single-use password resets | `user_id` (FK), `token_hash` (UNIQUE SHA-256), `expires_at`, `used` |
| `uploaded_documents` | Statement metadata only | `user_id` (FK), `original_filename`, `file_type`, `file_size_bytes`, `transaction_count`, `total_spent` DECIMAL(14,2), `total_received` DECIMAL(14,2), `ai_insights` (JSON) |
| `transactions` | Manual & extracted entries | `user_id` (FK), `document_id` (FK nullable, CASCADE), `transaction_date`, `description`, `amount` DECIMAL(14,2), `transaction_type` (`expense`/`income`), `category`, `source`; composite indexes `(user_id, transaction_date)` and `(user_id, category)` |
| `budgets` | Monthly budget plans | `user_id` (FK), `month` (`YYYY-MM`), `monthly_income`, `desired_savings`, `total_allocated`, `remaining_budget`, `ai_suggestions` (JSON); UNIQUE `(user_id, month)` |
| `budget_categories` | Category splits per budget | `budget_id` (FK CASCADE), `category_name`, `allocated_amount` DECIMAL(14,2), `category_group` |
| `savings_goals` | Savings milestones | `user_id` (FK), `name`, `target_amount`, `current_saved`, `target_date`, `monthly_contribution`, `ai_suggestion`, `status` |
| `chat_conversations` | AI assistant threads | `user_id` (FK), `title` |
| `chat_messages` | Messages within a thread | `conversation_id` (FK CASCADE), `role` (`user`/`assistant`), `content`, `metadata_json` (JSON) |
| `learning_progress` | 14-topic completion tracking | `user_id` (FK), `topic_slug`, `completed`, `quiz_score`, `completed_at`; UNIQUE `(user_id, topic_slug)` |
| `quiz_results` | Scored AI quiz attempts | `user_id` (FK), `topic`, `difficulty`, `total_questions`, `correct_answers`, `score_percentage` DECIMAL(5,2), `questions_json` (JSON) |

## Migrations

Initial migration: `backend/migrations/versions/0001_initial_schema.py`.

Run against MySQL 8.0:

```bash
cd backend
alembic upgrade head
```
