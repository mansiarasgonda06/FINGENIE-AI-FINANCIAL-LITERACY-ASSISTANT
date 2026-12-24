import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, Printer } from 'lucide-react';
import { Badge, Card, SectionHeader } from '@/components/ui';
import { useAuth } from '@/contexts/AuthContext';
import { api } from '@/services/api';
import type { Budget, ExpenseAnalysis, SavingsGoal, Transaction } from '@/types';
import { formatCurrency, formatMonthLabel, formatShortDate } from '@/utils/format';

export function ReportsPage() {
  const { user, currency } = useAuth();

  const analysisQuery = useQuery({
    queryKey: ['expense-analysis', 'all'],
    queryFn: async () => (await api.get<{ analysis: ExpenseAnalysis }>('/expenses/analysis')).data,
  });

  const txQuery = useQuery({
    queryKey: ['expenses', 'report'],
    queryFn: async () => (await api.get<Transaction[]>('/expenses')).data,
  });

  const budgetsQuery = useQuery({
    queryKey: ['budgets'],
    queryFn: async () => (await api.get<Budget[]>('/budgets')).data,
  });

  const goalsQuery = useQuery({
    queryKey: ['savings-goals'],
    queryFn: async () => (await api.get<SavingsGoal[]>('/savings/goals')).data,
  });

  const exportCsv = () => {
    const rows = txQuery.data || [];
    const header = ['Date', 'Description', 'Type', 'Category', 'Amount', 'Source'];
    const lines = rows.map((t) =>
      [
        t.transaction_date,
        `"${t.description.replace(/"/g, '""')}"`,
        t.transaction_type,
        t.category,
        t.amount.toFixed(2),
        t.source,
      ].join(',')
    );
    const csv = [header.join(','), ...lines].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fingenie-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const analysis = analysisQuery.data?.analysis;

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Financial Reports"
        subtitle={`Summary generated for ${user?.full_name || 'Member'} · ${new Date().toLocaleDateString('en-IN')}`}
        action={
          <div className="no-print flex items-center gap-2">
            <button type="button" onClick={exportCsv} className="btn-secondary">
              <Download className="w-4 h-4" />
              Export CSV
            </button>
            <button type="button" onClick={() => window.print()} className="btn-primary">
              <Printer className="w-4 h-4" />
              Print Report
            </button>
          </div>
        }
      />

      <div className="grid sm:grid-cols-3 gap-4">
        <Card>
          <p className="text-xs text-muted uppercase tracking-wider">Cumulative Received</p>
          <p className="font-heading text-2xl font-bold text-success tabular-nums mt-2">
            {formatCurrency(analysis?.total_received || 0, currency)}
          </p>
        </Card>
        <Card>
          <p className="text-xs text-muted uppercase tracking-wider">Cumulative Spent</p>
          <p className="font-heading text-2xl font-bold text-charcoal tabular-nums mt-2">
            {formatCurrency(analysis?.total_spent || 0, currency)}
          </p>
        </Card>
        <Card>
          <p className="text-xs text-muted uppercase tracking-wider">Saved Across Goals</p>
          <p className="font-heading text-2xl font-bold text-forest tabular-nums mt-2">
            {formatCurrency((goalsQuery.data || []).reduce((s, g) => s + g.current_saved, 0), currency)}
          </p>
        </Card>
      </div>

      <Card>
        <h2 className="font-heading font-semibold text-base text-charcoal mb-4">Spending by Category</h2>
        {(analysis?.category_breakdown || []).length === 0 ? (
          <p className="text-sm text-muted py-4">No categorized transactions recorded yet.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-muted border-b border-line">
                <th className="pb-2.5 font-medium">Category</th>
                <th className="pb-2.5 font-medium text-right">Share</th>
                <th className="pb-2.5 font-medium text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/70">
              {(analysis?.category_breakdown || []).map((c) => (
                <tr key={c.category}>
                  <td className="py-2.5 font-medium text-charcoal">{c.category}</td>
                  <td className="py-2.5 text-right text-muted tabular-nums">{c.percentage}%</td>
                  <td className="py-2.5 text-right font-semibold tabular-nums">{formatCurrency(c.amount, currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      <div className="grid lg:grid-cols-2 gap-5">
        <Card>
          <h2 className="font-heading font-semibold text-base text-charcoal mb-4">Budget History</h2>
          {(budgetsQuery.data || []).length === 0 ? (
            <p className="text-sm text-muted py-4">No saved budgets yet.</p>
          ) : (
            <div className="space-y-3">
              {(budgetsQuery.data || []).map((b) => (
                <div key={b.id} className="flex items-center justify-between text-sm border-b border-line/70 pb-2.5 last:border-b-0">
                  <div>
                    <p className="font-medium text-charcoal">{formatMonthLabel(b.month)}</p>
                    <p className="text-xs text-muted">Target savings: {formatCurrency(b.desired_savings, currency)}</p>
                  </div>
                  <div className="text-right tabular-nums">
                    <p className="font-semibold text-charcoal">{formatCurrency(b.monthly_income, currency)}</p>
                    <p className="text-xs text-muted">Allocated: {formatCurrency(b.total_allocated, currency)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <h2 className="font-heading font-semibold text-base text-charcoal mb-4">Savings Milestones</h2>
          {(goalsQuery.data || []).length === 0 ? (
            <p className="text-sm text-muted py-4">No savings goals created yet.</p>
          ) : (
            <div className="space-y-3">
              {(goalsQuery.data || []).map((g) => (
                <div key={g.id} className="flex items-center justify-between text-sm border-b border-line/70 pb-2.5 last:border-b-0">
                  <div>
                    <p className="font-medium text-charcoal">{g.name}</p>
                    <p className="text-xs text-muted">Target: {formatShortDate(g.target_date)}</p>
                  </div>
                  <div className="text-right">
                    <Badge variant={g.status === 'completed' ? 'success' : 'forest'}>{g.completion_percentage}%</Badge>
                    <p className="text-xs text-muted tabular-nums mt-0.5">
                      {formatCurrency(g.current_saved, currency)} / {formatCurrency(g.target_amount, currency)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
