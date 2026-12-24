export interface UserProfile {
  display_name: string | null;
  age_range: string | null;
  occupation: string | null;
  monthly_income_range: string | null;
  experience_level: string | null;
  primary_goal: string | null;
  preferred_currency: string;
  notification_preferences: Record<string, boolean>;
  privacy_settings: Record<string, boolean>;
  onboarding_completed: boolean;
}

export interface User {
  id: string;
  full_name: string;
  email: string;
  created_at: string;
  profile: UserProfile | null;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface Transaction {
  id: string;
  document_id?: string | null;
  transaction_date: string;
  description: string;
  amount: number;
  transaction_type: 'expense' | 'income';
  category: string;
  source: string;
  notes?: string | null;
  created_at: string;
}

export interface UploadedDocument {
  id: string;
  original_filename: string;
  file_type: string;
  file_size_bytes: number;
  status: string;
  transaction_count: number;
  total_spent: number;
  total_received: number;
  ai_insights: AIInsight[];
  created_at: string;
}

export interface AIInsight {
  title: string;
  detail: string;
  severity: 'info' | 'warning' | 'positive';
}

export interface ExpenseAnalysis {
  total_spent: number;
  total_received: number;
  transaction_count: number;
  expense_count: number;
  average_transaction_value: number;
  highest_spending_category: { category: string; amount: number } | null;
  category_breakdown: Array<{ category: string; amount: number; count?: number; percentage: number }>;
  monthly_trend: Array<{ month: string; spent: number }>;
  largest_transactions: Array<{
    id: string;
    transaction_date: string;
    description: string;
    amount: number;
    category: string;
  }>;
}

export interface BudgetCategory {
  id?: string;
  category_name: string;
  allocated_amount: number;
  category_group: 'essential' | 'lifestyle' | 'savings' | 'emergency' | 'other';
}

export interface Budget {
  id: string;
  month: string;
  monthly_income: number;
  desired_savings: number;
  total_allocated: number;
  remaining_budget: number;
  ai_suggestions: string[];
  notes?: string | null;
  categories: BudgetCategory[];
  created_at: string;
  updated_at: string;
}

export interface SavingsGoal {
  id: string;
  name: string;
  target_amount: number;
  current_saved: number;
  remaining_amount: number;
  completion_percentage: number;
  months_remaining: number;
  required_monthly_contribution: number;
  monthly_contribution: number;
  target_date: string;
  status: 'on_track' | 'needs_attention' | 'completed';
  ai_suggestion?: string | null;
  created_at: string;
  updated_at: string;
}

export interface RagSource {
  id: string;
  doc_id?: string;
  title: string;
  category?: string;
  source: string;
  snippet?: string;
  similarity_pct?: number;
  retrieval_mode?: string;
  is_custom?: boolean;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  metadata_json?: {
    ai_configured?: boolean;
    llm_status?: 'ok' | 'quota_exceeded' | 'not_configured' | 'error';
    provider?: string | null;
    model?: string | null;
    sources?: RagSource[];
    error?: string | null;
  } | null;
  created_at: string;
}

export interface ChatConversation {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
  messages?: ChatMessage[];
}

export interface LearningTopic {
  slug: string;
  title: string;
  category: string;
  read_time: string;
  difficulty: string;
  summary: string;
  explanation: string;
  example: string;
  terminology: Array<{ term: string; definition: string }>;
  scenario: string;
  key_takeaways: string[];
  quiz: {
    question: string;
    options: string[];
    correct_index: number;
    explanation: string;
  };
  completed: boolean;
  quiz_score: number | null;
}

export interface QuizQuestion {
  id: number;
  question: string;
  options: string[];
  correct_index: number;
  explanation: string;
}

export interface DashboardSummary {
  period: string;
  start_date: string;
  end_date: string;
  has_data: boolean;
  currency: string;
  monthly_income: number;
  total_expenses: number;
  total_savings: number;
  net_cash_flow: number;
  total_goal_savings: number;
  remaining_budget: number;
  budget_month: string | null;
  budget_total: number;
  transaction_count: number;
}

export interface DashboardAnalytics {
  period: string;
  start_date: string;
  end_date: string;
  monthly_series: Array<{ month: string; income: number; expenses: number; savings: number }>;
  category_breakdown: Array<{ category: string; amount: number; percentage: number }>;
  budget_utilization: Array<{ category: string; allocated: number; spent: number; utilization_pct: number }>;
  recent_transactions: Array<{
    id: string;
    transaction_date: string;
    description: string;
    amount: number;
    transaction_type: 'expense' | 'income';
    category: string;
    source: string;
  }>;
  savings_goals: Array<{
    id: string;
    name: string;
    target_amount: number;
    current_saved: number;
    completion_percentage: number;
    status: string;
    target_date: string;
  }>;
}
