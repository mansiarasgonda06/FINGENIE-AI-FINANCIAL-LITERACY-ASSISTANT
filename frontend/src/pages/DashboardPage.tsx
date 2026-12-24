import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowDownRight,
  ArrowUpRight,
  FileSpreadsheet,
  PieChart as PieChartIcon,
  Plus,
  Target,
  Wallet,
} from 'lucide-react';
import { Badge, Card, EmptyState, ProgressBar, Skeleton } from '@/components/ui';
import { useAuth } from '@/contexts/AuthContext';
import { api } from '@/services/api';
import type { DashboardAnalytics, DashboardSummary } from '@/types';
import { CHART_COLORS, formatCurrency, formatMonthLabel, formatShortDate, getGreeting } from '@/utils/format';

const PERIODS = [
  { id: 'this_month', label: 'This month' },
  { id: 'last_month', label: 'Last month' },
  { id: 'last_3_months', label: 'Last 3 months' },
  { id: 'custom', label: 'Custom range' },
] as const;

export function DashboardPage() {
  const { user, currency } = useAuth();
  const [period, setPeriod] = useState<string>('this_month');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const queryParams =
    period === 'custom' && startDate && endDate
      ? { period, start_date: startDate, end_date: endDate }
      : { period: period === 'custom' ? 'this_month' : period };

  const summaryQuery = useQuery({
    queryKey: ['dashboard-summary', queryParams],
    queryFn: async () => (await api.get<DashboardSummary>('/dashboard/summary', { params: queryParams })).data,
  });

  const analyticsQuery = useQuery({
    queryKey: ['dashboard-analytics', queryParams],
    queryFn: async () => (await api.get<DashboardAnalytics>('/dashboard/analytics', { params: queryParams })).data,
  });

  const summary = summaryQuery.data;
  const analytics = analyticsQuery.data;
  const firstName = user?.profile?.display_name || user?.full_name?.split(' ')[0] || 'there';

  return (
    <div className="space-y-6">
      {/* Header & Date Filter */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl sm:text-[28px] font-bold text-charcoal tracking-tight">
            {getGreeting()}, {firstName}
          </h1>
          <p className="text-sm text-muted mt-1">Here is your financial overview.</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex bg-white border border-line rounded-control p-1 gap-0.5">
            {PERIODS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPeriod(p.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  period === p.id ? 'bg-forest text-white' : 'text-muted hover:text-charcoal'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          {period === 'custom' && (
            <div className="flex items-center gap-2">
              <input
                type="date"
                className="input-field h-9 text-xs w-auto"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
              <span className="text-xs text-muted">to</span>
              <input
                type="date"
                className="input-field h-9 text-xs w-auto"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
          )}
        </div>
      </div>

      {/* Loading state */}
      {(summaryQuery.isLoading || analyticsQuery.isLoading) && (
        <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i} className="space-y-3">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-8 w-36" />
              <Skeleton className="h-3 w-28" />
            </Card>
          ))}
        </div>
      )}

      {/* Summary Cards */}
      {summary && (
        <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <Card>
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted uppercase tracking-wider">Monthly Income</span>
              <div className="w-8 h-8 rounded-lg bg-success-subtle text-success flex items-center justify-center">
                <ArrowUpRight className="w-4 h-4" />
              </div>
            </div>
            <p className="font-heading text-2xl font-bold text-charcoal tabular-nums mt-3">
              {formatCurrency(summary.monthly_income, currency)}
            </p>
            <p className="text-xs text-muted mt-1">
              {summary.transaction_count > 0 ? `${summary.transaction_count} transactions recorded` : 'From income or budget'}
            </p>
          </Card>

          <Card>
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted uppercase tracking-wider">Total Expenses</span>
              <div className="w-8 h-8 rounded-lg bg-danger-subtle text-danger flex items-center justify-center">
                <ArrowDownRight className="w-4 h-4" />
              </div>
            </div>
            <p className="font-heading text-2xl font-bold text-charcoal tabular-nums mt-3">
              {formatCurrency(summary.total_expenses, currency)}
            </p>
            <p className="text-xs text-muted mt-1">
              {formatShortDate(summary.start_date)} – {formatShortDate(summary.end_date)}
            </p>
          </Card>

          <Card className="bg-obsidian text-white border-white/10">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-white/70 uppercase tracking-wider">Total Savings</span>
              <div className="w-8 h-8 rounded-lg bg-gold/20 text-gold flex items-center justify-center">
                <Target className="w-4 h-4" />
              </div>
            </div>
            <p className="font-heading text-2xl font-bold text-white tabular-nums mt-3">
              {formatCurrency(summary.total_savings, currency)}
            </p>
            <p className="text-xs text-white/60 mt-1">
              Goals saved: {formatCurrency(summary.total_goal_savings, currency)}
            </p>
          </Card>

          <Card>
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted uppercase tracking-wider">Remaining Budget</span>
              <div className="w-8 h-8 rounded-lg bg-forest-subtle text-forest flex items-center justify-center">
                <Wallet className="w-4 h-4" />
              </div>
            </div>
            <p
              className={`font-heading text-2xl font-bold tabular-nums mt-3 ${
                summary.remaining_budget < 0 ? 'text-danger' : 'text-forest'
              }`}
            >
              {formatCurrency(summary.remaining_budget, currency)}
            </p>
            <p className="text-xs text-muted mt-1">
              {summary.budget_month ? `Active budget: ${formatMonthLabel(summary.budget_month)}` : 'Create a budget to track'}
            </p>
          </Card>
        </div>
      )}

      {/* Empty state for brand-new users */}
      {summary && !summary.has_data && (
        <EmptyState
          icon={<PieChartIcon className="w-6 h-6" />}
          title="Your financial overview is ready for real numbers"
          description="FinGenie never displays fabricated balances. Add your monthly budget or upload a PDF, CSV, or XLSX expense statement to populate every chart automatically."
          action={
            <>
              <Link to="/app/expenses" className="btn-primary">
                <FileSpreadsheet className="w-4 h-4" />
                Upload Statement
              </Link>
              <Link to="/app/budget" className="btn-secondary">
                <Plus className="w-4 h-4" />
                Create Monthly Budget
              </Link>
            </>
          }
        />
      )}

      {/* Charts Grid */}
      {summary && summary.has_data && analytics && (
        <>
          <div className="grid lg:grid-cols-12 gap-5">
            <Card className="lg:col-span-7">
              <div className="flex items-center justify-between mb-5">
                <div>
                  <h2 className="font-heading font-semibold text-base text-charcoal">Monthly Income vs Expenses</h2>
                  <p className="text-xs text-muted mt-0.5">Actual cash flow across recorded months</p>
                </div>
              </div>
              {analytics.monthly_series.length > 0 ? (
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analytics.monthly_series.map((d) => ({ ...d, label: formatMonthLabel(d.month) }))}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E7E4DC" vertical={false} />
                      <XAxis dataKey="label" tick={{ fill: '#777D82', fontSize: 12 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fill: '#777D82', fontSize: 12 }} axisLine={false} tickLine={false} />
                      <Tooltip
                        formatter={(val: number) => formatCurrency(val, currency)}
                        contentStyle={{ borderRadius: 12, borderColor: '#E7E4DC', fontSize: 12 }}
                      />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                      <Bar dataKey="income" name="Income" fill="#123C32" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="expenses" name="Expenses" fill="#C6A66A" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="text-sm text-muted py-16 text-center">Add transactions to view monthly comparisons.</p>
              )}
            </Card>

            <Card className="lg:col-span-5">
              <div className="mb-5">
                <h2 className="font-heading font-semibold text-base text-charcoal">Expense Categories</h2>
                <p className="text-xs text-muted mt-0.5">Share of spending in selected period</p>
              </div>
              {analytics.category_breakdown.length > 0 ? (
                <div className="h-72 flex flex-col">
                  <div className="flex-1 min-h-0">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={analytics.category_breakdown}
                          dataKey="amount"
                          nameKey="category"
                          innerRadius={58}
                          outerRadius={88}
                          paddingAngle={2}
                        >
                          {analytics.category_breakdown.map((entry, idx) => (
                            <Cell key={entry.category} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip
                          formatter={(val: number) => formatCurrency(val, currency)}
                          contentStyle={{ borderRadius: 12, borderColor: '#E7E4DC', fontSize: 12 }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 pt-2 text-xs">
                    {analytics.category_breakdown.slice(0, 6).map((c, idx) => (
                      <div key={c.category} className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 truncate text-charcoal">
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                          />
                          <span className="truncate">{c.category}</span>
                        </span>
                        <span className="text-muted tabular-nums">{c.percentage}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="text-sm text-muted py-16 text-center">No categorized expenses in this date range.</p>
              )}
            </Card>
          </div>

          <div className="grid lg:grid-cols-12 gap-5">
            <Card className="lg:col-span-6">
              <div className="mb-5">
                <h2 className="font-heading font-semibold text-base text-charcoal">Monthly Savings Trend</h2>
                <p className="text-xs text-muted mt-0.5">Net income minus recorded expenses</p>
              </div>
              {analytics.monthly_series.length > 0 ? (
                <div className="h-60">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={analytics.monthly_series.map((d) => ({ ...d, label: formatMonthLabel(d.month) }))}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E7E4DC" vertical={false} />
                      <XAxis dataKey="label" tick={{ fill: '#777D82', fontSize: 12 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fill: '#777D82', fontSize: 12 }} axisLine={false} tickLine={false} />
                      <Tooltip
                        formatter={(val: number) => formatCurrency(val, currency)}
                        contentStyle={{ borderRadius: 12, borderColor: '#E7E4DC', fontSize: 12 }}
                      />
                      <Area type="monotone" dataKey="savings" stroke="#123C32" fill="#123C32" fillOpacity={0.12} strokeWidth={2} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="text-sm text-muted py-12 text-center">Add multi-month transactions to track your savings trend.</p>
              )}
            </Card>

            <Card className="lg:col-span-6">
              <div className="flex items-center justify-between mb-5">
                <div>
                  <h2 className="font-heading font-semibold text-base text-charcoal">Budget Utilization</h2>
                  <p className="text-xs text-muted mt-0.5">Actual spend compared against your planned budget</p>
                </div>
                <Link to="/app/budget" className="text-xs font-medium text-forest hover:underline">
                  Manage
                </Link>
              </div>
              {analytics.budget_utilization.length > 0 ? (
                <div className="space-y-3.5 max-h-60 overflow-y-auto pr-1">
                  {analytics.budget_utilization.map((item) => (
                    <div key={item.category} className="space-y-1.5">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium text-charcoal">{item.category}</span>
                        <span className="text-muted tabular-nums">
                          {formatCurrency(item.spent, currency)} / {formatCurrency(item.allocated, currency)} ({item.utilization_pct}%)
                        </span>
                      </div>
                      <ProgressBar
                        value={item.utilization_pct}
                        barClassName={item.utilization_pct > 100 ? 'bg-danger' : item.utilization_pct > 80 ? 'bg-warning' : 'bg-forest'}
                      />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-12 text-center space-y-3">
                  <p className="text-sm text-muted">No budget configured for this month yet.</p>
                  <Link to="/app/budget" className="btn-secondary py-2 text-xs">Set Monthly Budget</Link>
                </div>
              )}
            </Card>
          </div>

          <div className="grid lg:grid-cols-12 gap-5">
            <Card className="lg:col-span-7 overflow-hidden">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-heading font-semibold text-base text-charcoal">Recent Transactions</h2>
                <Link to="/app/expenses" className="text-xs font-medium text-forest hover:underline">
                  View all
                </Link>
              </div>
              {analytics.recent_transactions.length > 0 ? (
                <div className="overflow-x-auto -mx-5 sm:-mx-6 px-5 sm:px-6">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-xs text-muted border-b border-line">
                        <th className="pb-2.5 font-medium">Date</th>
                        <th className="pb-2.5 font-medium">Description</th>
                        <th className="pb-2.5 font-medium">Category</th>
                        <th className="pb-2.5 font-medium text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line/70">
                      {analytics.recent_transactions.map((tx) => (
                        <tr key={tx.id}>
                          <td className="py-3 text-xs text-muted whitespace-nowrap">{formatShortDate(tx.transaction_date)}</td>
                          <td className="py-3 text-charcoal font-medium max-w-[200px] truncate">{tx.description}</td>
                          <td className="py-3"><Badge>{tx.category}</Badge></td>
                          <td
                            className={`py-3 text-right font-semibold tabular-nums whitespace-nowrap ${
                              tx.transaction_type === 'income' ? 'text-success' : 'text-charcoal'
                            }`}
                          >
                            {tx.transaction_type === 'income' ? '+' : '-'}
                            {formatCurrency(tx.amount, currency)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-sm text-muted py-10 text-center">No transactions recorded in this period.</p>
              )}
            </Card>

            <Card className="lg:col-span-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-heading font-semibold text-base text-charcoal">Savings Goal Progress</h2>
                <Link to="/app/savings" className="text-xs font-medium text-forest hover:underline">
                  Manage
                </Link>
              </div>
              {analytics.savings_goals.length > 0 ? (
                <div className="space-y-4">
                  {analytics.savings_goals.slice(0, 4).map((g) => (
                    <div key={g.id} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-charcoal truncate">{g.name}</span>
                        <span className="text-muted tabular-nums whitespace-nowrap">{g.completion_percentage}%</span>
                      </div>
                      <ProgressBar value={g.completion_percentage} barClassName={g.status === 'completed' ? 'bg-success' : 'bg-gold'} />
                      <p className="text-[11px] text-muted tabular-nums">
                        {formatCurrency(g.current_saved, currency)} of {formatCurrency(g.target_amount, currency)}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-10 text-center space-y-3">
                  <p className="text-sm text-muted">Start a savings goal to track steady progress.</p>
                  <Link to="/app/savings" className="btn-secondary py-2 text-xs">Create Goal</Link>
                </div>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
