import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { Save, Sparkles, Trash2 } from 'lucide-react';
import { Badge, Card, SectionHeader, SetupNotice } from '@/components/ui';
import { RagSourcesPanel } from '@/components/ui/RagSourcesPanel';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { api, getApiErrorMessage } from '@/services/api';
import type { Budget, BudgetCategory, RagSource } from '@/types';
import { CHART_COLORS, currentMonthKey, formatCurrency, formatMonthLabel } from '@/utils/format';

interface BudgetFormState {
  month: string;
  monthly_income: string;
  fixed_rent: string;
  food: string;
  transportation: string;
  education: string;
  shopping: string;
  entertainment: string;
  bills: string;
  other: string;
  desired_savings: string;
}

const DEFAULT_FORM: BudgetFormState = {
  month: currentMonthKey(),
  monthly_income: '',
  fixed_rent: '',
  food: '',
  transportation: '',
  education: '',
  shopping: '',
  entertainment: '',
  bills: '',
  other: '',
  desired_savings: '',
};

const FIELD_META: Array<{ key: keyof BudgetFormState; label: string; group: BudgetCategory['category_group']; cat: string }> = [
  { key: 'fixed_rent', label: 'Rent / Housing', group: 'essential', cat: 'Rent' },
  { key: 'food', label: 'Food & Groceries', group: 'essential', cat: 'Food' },
  { key: 'transportation', label: 'Transportation', group: 'essential', cat: 'Transportation' },
  { key: 'education', label: 'Education', group: 'essential', cat: 'Education' },
  { key: 'bills', label: 'Bills & Utilities', group: 'essential', cat: 'Bills' },
  { key: 'shopping', label: 'Shopping', group: 'lifestyle', cat: 'Shopping' },
  { key: 'entertainment', label: 'Entertainment', group: 'lifestyle', cat: 'Entertainment' },
  { key: 'other', label: 'Other Expenses', group: 'lifestyle', cat: 'Other' },
];

export function BudgetPlannerPage() {
  const { currency } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [form, setForm] = useState<BudgetFormState>(DEFAULT_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [ragSources, setRagSources] = useState<RagSource[]>([]);
  const [llmStatus, setLlmStatus] = useState<string | null>(null);
  const [aiMessage, setAiMessage] = useState<string | null>(null);
  const [aiConfigured, setAiConfigured] = useState<boolean | null>(null);

  const budgetsQuery = useQuery({
    queryKey: ['budgets'],
    queryFn: async () => (await api.get<Budget[]>('/budgets')).data,
  });

  const budgets = budgetsQuery.data || [];

  // Load existing budget if user picks a month that already exists
  useEffect(() => {
    const match = budgets.find((b) => b.month === form.month);
    if (match && editingId !== match.id) {
      loadBudgetIntoForm(match);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.month, budgets.length]);

  const loadBudgetIntoForm = (b: Budget) => {
    const getAmt = (name: string) => {
      const found = b.categories.find((c) => c.category_name.toLowerCase() === name.toLowerCase());
      return found ? String(found.allocated_amount) : '';
    };
    setEditingId(b.id);
    setSuggestions(b.ai_suggestions || []);
    setForm({
      month: b.month,
      monthly_income: String(b.monthly_income),
      fixed_rent: getAmt('Rent'),
      food: getAmt('Food'),
      transportation: getAmt('Transportation'),
      education: getAmt('Education'),
      bills: getAmt('Bills'),
      shopping: getAmt('Shopping'),
      entertainment: getAmt('Entertainment'),
      other: getAmt('Other'),
      desired_savings: String(b.desired_savings),
    });
  };

  const num = (v: string) => {
    const parsed = parseFloat(v);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  };

  const income = num(form.monthly_income);
  const essentials = num(form.fixed_rent) + num(form.food) + num(form.transportation) + num(form.education) + num(form.bills);
  const lifestyle = num(form.shopping) + num(form.entertainment) + num(form.other);
  const desiredSavings = num(form.desired_savings);
  const emergencyPart = Math.round(desiredSavings * 0.33 * 100) / 100;
  const savingsPart = Math.round((desiredSavings - emergencyPart) * 100) / 100;
  const totalAllocated = essentials + lifestyle + desiredSavings;
  const remaining = income - totalAllocated;
  const spendingPct = income > 0 ? Math.round(((essentials + lifestyle) / income) * 100) : 0;

  const pieData = [
    { name: 'Essentials', value: essentials },
    { name: 'Lifestyle', value: lifestyle },
    { name: 'Savings', value: savingsPart },
    { name: 'Emergency Fund', value: emergencyPart },
  ].filter((d) => d.value > 0);

  const generateMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        month: form.month,
        monthly_income: income,
        fixed_rent: num(form.fixed_rent),
        food: num(form.food),
        transportation: num(form.transportation),
        education: num(form.education),
        shopping: num(form.shopping),
        entertainment: num(form.entertainment),
        bills: num(form.bills),
        other: num(form.other),
        desired_savings: desiredSavings,
      };
      return (await api.post('/budgets/generate', payload)).data;
    },
    onSuccess: (data) => {
      setAiConfigured(Boolean(data.ai_configured));
      setLlmStatus(data.llm_status || null);
      setAiMessage(data.ai_message || null);
      setSuggestions(data.ai_suggestions || []);
      setRagSources(data.rag_sources || []);
      if (desiredSavings === 0 && data.desired_savings > 0) {
        setForm((prev) => ({ ...prev, desired_savings: String(data.desired_savings) }));
      }
      toast(
        data.llm_status === 'ok'
          ? 'Generated LLM + RAG budget suggestions.'
          : 'Generated data-driven + RAG suggestions (live LLM paused due to API key/quota).',
        data.llm_status === 'ok' ? 'success' : 'info'
      );
    },
    onError: (err) => toast(getApiErrorMessage(err), 'error'),
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (income <= 0) throw new Error('Please enter a monthly income greater than zero.');
      const categories: BudgetCategory[] = FIELD_META.map((f) => ({
        category_name: f.cat,
        allocated_amount: num(form[f.key]),
        category_group: f.group,
      }));
      categories.push({ category_name: 'Savings', allocated_amount: savingsPart, category_group: 'savings' });
      categories.push({ category_name: 'Emergency Fund', allocated_amount: emergencyPart, category_group: 'emergency' });

      const payload = {
        month: form.month,
        monthly_income: income,
        desired_savings: desiredSavings,
        categories,
        ai_suggestions: suggestions,
      };
      if (editingId) {
        return (await api.put<Budget>(`/budgets/${editingId}`, payload)).data;
      }
      return (await api.post<Budget>('/budgets', payload)).data;
    },
    onSuccess: (saved) => {
      setEditingId(saved.id);
      queryClient.invalidateQueries({ queryKey: ['budgets'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-analytics'] });
      toast(`Budget saved for ${formatMonthLabel(saved.month)}.`, 'success');
    },
    onError: (err) => toast(getApiErrorMessage(err), 'error'),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/budgets/${id}`);
      return id;
    },
    onSuccess: (id) => {
      if (editingId === id) {
        setEditingId(null);
        setForm({ ...DEFAULT_FORM, month: currentMonthKey() });
        setSuggestions([]);
      }
      queryClient.invalidateQueries({ queryKey: ['budgets'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      toast('Budget deleted.', 'success');
    },
    onError: (err) => toast(getApiErrorMessage(err), 'error'),
  });

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Smart Budget Planner"
        subtitle="Plan your monthly allocation and receive tailored guidance grounded in your real income."
        action={
          <input
            type="month"
            className="input-field h-10 w-auto text-sm"
            value={form.month}
            onChange={(e) => {
              setEditingId(null);
              setForm({ ...DEFAULT_FORM, month: e.target.value });
              setSuggestions([]);
            }}
          />
        }
      />

      <div className="grid lg:grid-cols-12 gap-5 min-w-0">
        {/* Form column */}
        <Card className="lg:col-span-7 min-w-0 space-y-5">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-charcoal mb-1.5">Monthly Income ({currency})</label>
              <input
                type="number"
                min="0"
                step="any"
                className="input-field tabular-nums"
                placeholder="e.g. 20000"
                value={form.monthly_income}
                onChange={(e) => setForm({ ...form, monthly_income: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-charcoal mb-1.5">Desired Monthly Savings ({currency})</label>
              <input
                type="number"
                min="0"
                step="any"
                className="input-field tabular-nums"
                placeholder="e.g. 6000"
                value={form.desired_savings}
                onChange={(e) => setForm({ ...form, desired_savings: e.target.value })}
              />
            </div>
          </div>

          <div className="border-t border-line pt-4">
            <h2 className="font-heading font-semibold text-sm text-charcoal mb-3">Category Allocations</h2>
            <div className="grid sm:grid-cols-2 gap-3.5">
              {FIELD_META.map((f) => (
                <div key={f.key}>
                  <label className="flex items-center justify-between text-xs text-muted mb-1">
                    <span className="font-medium text-charcoal">{f.label}</span>
                    <span className="capitalize text-[10px]">{f.group}</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    className="input-field h-10 tabular-nums"
                    placeholder="0"
                    value={form[f.key]}
                    onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-2.5 pt-2 border-t border-line">
            <button
              type="button"
              onClick={() => generateMutation.mutate()}
              disabled={income <= 0 || generateMutation.isPending}
              className="btn-secondary"
            >
              <Sparkles className="w-4 h-4 text-gold-dark" />
              {generateMutation.isPending ? 'Analyzing...' : 'Generate AI Suggestions'}
            </button>
            <button
              type="button"
              onClick={() => saveMutation.mutate()}
              disabled={income <= 0 || saveMutation.isPending}
              className="btn-primary"
            >
              <Save className="w-4 h-4" />
              {saveMutation.isPending ? 'Saving...' : editingId ? 'Update Budget' : 'Save Budget'}
            </button>
          </div>
        </Card>

        {/* Visual Summary */}
        <div className="lg:col-span-5 min-w-0 space-y-5">
          <Card>
            <h2 className="font-heading font-semibold text-base text-charcoal mb-4">Allocation Breakdown</h2>

            <div className="grid grid-cols-2 gap-3 mb-4 text-xs">
              <div className="rounded-control bg-ivory p-3">
                <p className="text-muted">Spending %</p>
                <p className="font-heading font-bold text-lg text-charcoal tabular-nums mt-0.5">{spendingPct}%</p>
              </div>
              <div className="rounded-control bg-ivory p-3">
                <p className="text-muted">Remaining Unallocated</p>
                <p
                  className={`font-heading font-bold text-lg tabular-nums mt-0.5 ${
                    remaining < 0 ? 'text-danger' : 'text-forest'
                  }`}
                >
                  {formatCurrency(remaining, currency)}
                </p>
              </div>
            </div>

            {pieData.length > 0 ? (
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={52} outerRadius={80} paddingAngle={2}>
                      {pieData.map((entry, idx) => (
                        <Cell key={entry.name} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(val: number) => formatCurrency(val, currency)} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="text-xs text-muted text-center py-10">Enter income and allocations to visualize your split.</p>
            )}

            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-line text-xs">
              <span className="text-muted">Essentials: <strong className="text-charcoal tabular-nums">{formatCurrency(essentials, currency)}</strong></span>
              <span className="text-muted">Lifestyle: <strong className="text-charcoal tabular-nums">{formatCurrency(lifestyle, currency)}</strong></span>
              <span className="text-muted">Savings: <strong className="text-charcoal tabular-nums">{formatCurrency(savingsPart, currency)}</strong></span>
              <span className="text-muted">Emergency: <strong className="text-charcoal tabular-nums">{formatCurrency(emergencyPart, currency)}</strong></span>
            </div>
          </Card>

          <Card className="space-y-3 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Sparkles className="w-4 h-4 text-gold-dark shrink-0" />
                <h2 className="font-heading font-semibold text-sm text-charcoal">AI + RAG Budget Guidance</h2>
              </div>
              {llmStatus === 'ok' && <Badge variant="success">LLM + RAG</Badge>}
              {llmStatus === 'quota_exceeded' && (
                <Badge variant="warning">Rule + RAG (LLM 429)</Badge>
              )}
              {llmStatus === 'not_configured' && (
                <Badge variant="gold">Rule + RAG</Badge>
              )}
            </div>
            {(aiConfigured === false || llmStatus === 'quota_exceeded') && (
              <SetupNotice
                title={llmStatus === 'quota_exceeded' ? 'Live LLM paused (429 quota) — showing RAG + math analysis' : 'AI Provider Not Configured — showing RAG + math analysis'}
                description={
                  aiMessage ||
                  'Add OPENAI_API_KEY credits or a Gemini key in .env to switch from local rule-based + RAG suggestions to live LLM output.'
                }
              />
            )}
            {suggestions.length > 0 ? (
              <ul className="space-y-2 text-xs text-charcoal leading-relaxed">
                {suggestions.map((s, idx) => (
                  <li key={idx} className="flex items-start gap-2 bg-ivory/70 border border-line rounded-lg px-3 py-2 break-words">
                    <span className="font-semibold text-forest mt-0.5 shrink-0">{idx + 1}.</span>
                    <span className="min-w-0">{s}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-muted">
                Click “Generate AI Suggestions” after filling in your numbers to run RAG retrieval + tailored budget analysis.
              </p>
            )}
            {ragSources.length > 0 && (
              <RagSourcesPanel sources={ragSources} title="Retrieved Budgeting Guides" defaultOpen={false} />
            )}
          </Card>
        </div>
      </div>

      {/* Previous Months Comparison */}
      <Card>
        <h2 className="font-heading font-semibold text-base text-charcoal mb-4">Saved Monthly Budgets</h2>
        {budgets.length === 0 ? (
          <p className="text-sm text-muted py-6 text-center">No saved budgets yet. Create your first monthly plan above.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-muted border-b border-line">
                  <th className="pb-2.5 font-medium">Month</th>
                  <th className="pb-2.5 font-medium text-right">Income</th>
                  <th className="pb-2.5 font-medium text-right">Allocated</th>
                  <th className="pb-2.5 font-medium text-right">Target Savings</th>
                  <th className="pb-2.5 font-medium text-right">Remaining</th>
                  <th className="pb-2.5 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/70">
                {budgets.map((b) => (
                  <tr key={b.id} className="hover:bg-ivory/40">
                    <td className="py-3 font-medium text-charcoal">
                      {formatMonthLabel(b.month)}
                      {b.id === editingId && <Badge variant="forest" className="ml-2">Editing</Badge>}
                    </td>
                    <td className="py-3 text-right tabular-nums">{formatCurrency(b.monthly_income, currency)}</td>
                    <td className="py-3 text-right tabular-nums">{formatCurrency(b.total_allocated, currency)}</td>
                    <td className="py-3 text-right tabular-nums text-success font-medium">{formatCurrency(b.desired_savings, currency)}</td>
                    <td className={`py-3 text-right tabular-nums font-medium ${b.remaining_budget < 0 ? 'text-danger' : 'text-charcoal'}`}>
                      {formatCurrency(b.remaining_budget, currency)}
                    </td>
                    <td className="py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => loadBudgetIntoForm(b)}
                        className="text-xs font-medium text-forest hover:underline mr-3"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteMutation.mutate(b.id)}
                        className="text-xs text-muted hover:text-danger inline-flex items-center"
                        aria-label="Delete budget"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
