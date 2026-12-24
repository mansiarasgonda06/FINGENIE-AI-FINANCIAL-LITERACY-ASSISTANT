import React, { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  FileSpreadsheet,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { Badge, Card, EmptyState, Modal, SectionHeader, SetupNotice } from '@/components/ui';
import { RagSourcesPanel } from '@/components/ui/RagSourcesPanel';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { api, getApiErrorMessage } from '@/services/api';
import type { AIInsight, ExpenseAnalysis, RagSource, Transaction, UploadedDocument } from '@/types';
import { CHART_COLORS, EXPENSE_CATEGORIES, formatCurrency, formatMonthLabel, formatShortDate } from '@/utils/format';

export function ExpenseAnalyzerPage() {
  const { currency } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [dragActive, setDragActive] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [selectedDocId, setSelectedDocId] = useState<string>('');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [manualForm, setManualForm] = useState({
    transaction_date: new Date().toISOString().slice(0, 10),
    description: '',
    amount: '',
    transaction_type: 'expense' as 'expense' | 'income',
    category: 'Food',
  });

  const analysisQuery = useQuery({
    queryKey: ['expense-analysis', selectedDocId],
    queryFn: async () =>
      (
        await api.get<{
          analysis: ExpenseAnalysis;
          ai_insights: AIInsight[];
          rag_sources?: RagSource[];
          llm_status?: string | null;
          ai_message?: string | null;
          ai_configured: boolean;
          documents: UploadedDocument[];
        }>('/expenses/analysis', { params: selectedDocId ? { document_id: selectedDocId } : {} })
      ).data,
  });

  const txQuery = useQuery({
    queryKey: ['expenses', selectedDocId, search, categoryFilter],
    queryFn: async () =>
      (
        await api.get<Transaction[]>('/expenses', {
          params: {
            document_id: selectedDocId || undefined,
            search: search || undefined,
            category: categoryFilter || undefined,
          },
        })
      ).data,
  });

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const lower = file.name.toLowerCase();
      if (!lower.endsWith('.pdf') && !lower.endsWith('.csv') && !lower.endsWith('.xlsx')) {
        throw new Error('Only PDF, CSV, and XLSX files are supported.');
      }
      if (file.size > 10 * 1024 * 1024) {
        throw new Error('File must be smaller than 10 MB.');
      }
      const formData = new FormData();
      formData.append('file', file);
      setUploadProgress(15);
      const { data } = await api.post('/expenses/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (evt) => {
          if (evt.total) setUploadProgress(Math.round((evt.loaded / evt.total) * 90));
        },
      });
      setUploadProgress(100);
      return data;
    },
    onSuccess: (data) => {
      setTimeout(() => setUploadProgress(0), 600);
      setSelectedDocId(data.document.id);
      queryClient.invalidateQueries({ queryKey: ['expense-analysis'] });
      queryClient.invalidateQueries({ queryKey: ['expenses'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-analytics'] });
      toast(`Extracted ${data.document.transaction_count} transactions successfully.`, 'success');
    },
    onError: (err) => {
      setUploadProgress(0);
      toast(getApiErrorMessage(err), 'error');
    },
  });

  const createTxMutation = useMutation({
    mutationFn: async () => {
      return (
        await api.post('/expenses', {
          ...manualForm,
          amount: parseFloat(manualForm.amount),
        })
      ).data;
    },
    onSuccess: () => {
      setManualModalOpen(false);
      setManualForm({
        transaction_date: new Date().toISOString().slice(0, 10),
        description: '',
        amount: '',
        transaction_type: 'expense',
        category: 'Food',
      });
      queryClient.invalidateQueries({ queryKey: ['expense-analysis'] });
      queryClient.invalidateQueries({ queryKey: ['expenses'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-analytics'] });
      toast('Transaction added.', 'success');
    },
    onError: (err) => toast(getApiErrorMessage(err), 'error'),
  });

  const recategorizeMutation = useMutation({
    mutationFn: async ({ id, category }: { id: string; category: string }) => {
      await api.put(`/expenses/${id}`, { category });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['expense-analysis'] });
      queryClient.invalidateQueries({ queryKey: ['expenses'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-analytics'] });
      toast('Category updated.', 'success');
    },
    onError: (err) => toast(getApiErrorMessage(err), 'error'),
  });

  const deleteTxMutation = useMutation({
    mutationFn: async (id: string) => api.delete(`/expenses/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['expense-analysis'] });
      queryClient.invalidateQueries({ queryKey: ['expenses'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-analytics'] });
      toast('Transaction deleted.', 'success');
    },
    onError: (err) => toast(getApiErrorMessage(err), 'error'),
  });

  const deleteDocMutation = useMutation({
    mutationFn: async (id: string) => api.delete(`/expenses/documents/${id}`),
    onSuccess: (_, id) => {
      if (selectedDocId === id) setSelectedDocId('');
      queryClient.invalidateQueries({ queryKey: ['expense-analysis'] });
      queryClient.invalidateQueries({ queryKey: ['expenses'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-analytics'] });
      toast('Document and extracted transactions deleted.', 'success');
    },
    onError: (err) => toast(getApiErrorMessage(err), 'error'),
  });

  const handleFile = (file?: File) => {
    if (file) uploadMutation.mutate(file);
  };

  const analysis = analysisQuery.data?.analysis;
  const docs = analysisQuery.data?.documents || [];
  const insights = analysisQuery.data?.ai_insights || [];
  const ragSources = analysisQuery.data?.rag_sources || [];
  const llmStatus = analysisQuery.data?.llm_status;
  const aiMessage = analysisQuery.data?.ai_message;
  const transactions = txQuery.data || [];

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Expense Statement Analyzer"
        subtitle="Upload PDF, CSV, or XLSX statements. Account numbers are redacted automatically and raw files are never stored."
        action={
          <button type="button" onClick={() => setManualModalOpen(true)} className="btn-secondary">
            <Plus className="w-4 h-4" />
            Add Transaction
          </button>
        }
      />

      {/* Drag and drop upload */}
      <Card>
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            handleFile(e.dataTransfer.files?.[0]);
          }}
          className={`border-2 border-dashed rounded-card p-8 text-center transition-colors ${
            dragActive ? 'border-forest bg-forest-subtle/40' : 'border-line bg-ivory/50'
          }`}
        >
          <div className="w-12 h-12 rounded-2xl bg-forest-subtle text-forest flex items-center justify-center mx-auto mb-3">
            <Upload className="w-5 h-5" />
          </div>
          <p className="font-heading font-semibold text-base text-charcoal">
            Drag and drop your expense statement here
          </p>
          <p className="text-xs text-muted mt-1">
            Supports PDF (text-based), CSV, and XLSX up to 10 MB
          </p>
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.csv,.xlsx"
            className="hidden"
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploadMutation.isPending}
            className="btn-primary mt-4 py-2 text-xs"
          >
            {uploadMutation.isPending ? 'Processing statement...' : 'Browse Files'}
          </button>

          {uploadProgress > 0 && (
            <div className="max-w-xs mx-auto mt-4">
              <div className="h-1.5 bg-line rounded-full overflow-hidden">
                <div className="h-full bg-forest transition-all" style={{ width: `${uploadProgress}%` }} />
              </div>
              <p className="text-[11px] text-muted mt-1">Extracting and categorizing ({uploadProgress}%)</p>
            </div>
          )}
        </div>

        {/* Uploaded statements history */}
        {docs.length > 0 && (
          <div className="mt-5 pt-5 border-t border-line">
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">Uploaded Statements</p>
              {selectedDocId && (
                <button
                  type="button"
                  onClick={() => setSelectedDocId('')}
                  className="text-xs text-forest hover:underline"
                >
                  Show all transactions
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {docs.map((doc) => (
                <div
                  key={doc.id}
                  onClick={() => setSelectedDocId(selectedDocId === doc.id ? '' : doc.id)}
                  className={`inline-flex items-center gap-2.5 px-3 py-2 rounded-control border text-xs cursor-pointer transition-colors ${
                    selectedDocId === doc.id
                      ? 'bg-forest-subtle border-forest/40 text-forest'
                      : 'bg-white border-line text-charcoal hover:border-forest/30'
                  }`}
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />
                  <span className="font-medium max-w-[180px] truncate">{doc.original_filename}</span>
                  <span className="text-muted">({doc.transaction_count})</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteDocMutation.mutate(doc.id);
                    }}
                    className="text-muted hover:text-danger ml-1"
                    title="Delete document and extracted transactions"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </Card>

      {/* Summary metrics */}
      {analysis && analysis.transaction_count > 0 ? (
        <>
          <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <Card>
              <p className="text-xs text-muted uppercase tracking-wider">Total Spent</p>
              <p className="font-heading text-2xl font-bold text-charcoal tabular-nums mt-2">
                {formatCurrency(analysis.total_spent, currency)}
              </p>
            </Card>
            <Card>
              <p className="text-xs text-muted uppercase tracking-wider">Total Received</p>
              <p className="font-heading text-2xl font-bold text-success tabular-nums mt-2">
                {formatCurrency(analysis.total_received, currency)}
              </p>
            </Card>
            <Card>
              <p className="text-xs text-muted uppercase tracking-wider">Avg Expense</p>
              <p className="font-heading text-2xl font-bold text-charcoal tabular-nums mt-2">
                {formatCurrency(analysis.average_transaction_value, currency)}
              </p>
              <p className="text-xs text-muted mt-1">{analysis.transaction_count} total transactions</p>
            </Card>
            <Card>
              <p className="text-xs text-muted uppercase tracking-wider">Top Category</p>
              <p className="font-heading text-xl font-bold text-forest mt-2 truncate">
                {analysis.highest_spending_category?.category || '—'}
              </p>
              {analysis.highest_spending_category && (
                <p className="text-xs text-muted tabular-nums mt-1">
                  {formatCurrency(analysis.highest_spending_category.amount, currency)}
                </p>
              )}
            </Card>
          </div>

          {/* AI Insights + RAG Grounding */}
          <Card className="space-y-3 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-gold-dark shrink-0" />
                <h2 className="font-heading font-semibold text-base text-charcoal">AI + RAG Spending Insights</h2>
              </div>
              {llmStatus === 'ok' && <Badge variant="success">LLM + RAG</Badge>}
              {llmStatus === 'quota_exceeded' && <Badge variant="warning">Rule + RAG (LLM 429)</Badge>}
              {llmStatus === 'not_configured' && <Badge variant="gold">Rule + RAG</Badge>}
            </div>
            {analysisQuery.data && (!analysisQuery.data.ai_configured || llmStatus === 'quota_exceeded') && (
              <SetupNotice
                title={llmStatus === 'quota_exceeded' ? 'Live LLM paused (429 quota) — showing data-driven + RAG insights' : 'AI Provider Not Configured — showing data-driven + RAG insights'}
                description={
                  aiMessage ||
                  'Add OPENAI_API_KEY credits or a Gemini key in .env to enable live LLM spending commentary.'
                }
              />
            )}
            {insights.length > 0 ? (
              <div className="grid md:grid-cols-2 gap-3">
                {insights.map((ins, i) => (
                  <div key={i} className="rounded-control border border-line bg-ivory/60 p-4">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <p className="font-semibold text-sm text-charcoal">{ins.title}</p>
                      <Badge variant={ins.severity === 'warning' ? 'warning' : ins.severity === 'positive' ? 'success' : 'forest'}>
                        {ins.severity}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted leading-relaxed">{ins.detail}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted">Upload a new statement to run RAG retrieval + spending insights.</p>
            )}
            {ragSources.length > 0 && (
              <RagSourcesPanel sources={ragSources} title="Retrieved Spending Guidance (RAG)" defaultOpen={false} />
            )}
          </Card>

          {/* Charts */}
          <div className="grid lg:grid-cols-12 gap-5">
            <Card className="lg:col-span-6">
              <h2 className="font-heading font-semibold text-base text-charcoal mb-4">Category Breakdown</h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={analysis.category_breakdown} dataKey="amount" nameKey="category" innerRadius={56} outerRadius={88}>
                      {analysis.category_breakdown.map((entry, idx) => (
                        <Cell key={entry.category} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(val: number) => formatCurrency(val, currency)} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="lg:col-span-6">
              <h2 className="font-heading font-semibold text-base text-charcoal mb-4">Monthly Spending Trend</h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analysis.monthly_trend.map((m) => ({ ...m, label: formatMonthLabel(m.month) }))}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E7E4DC" vertical={false} />
                    <XAxis dataKey="label" tick={{ fill: '#777D82', fontSize: 12 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: '#777D82', fontSize: 12 }} axisLine={false} tickLine={false} />
                    <Tooltip formatter={(val: number) => formatCurrency(val, currency)} />
                    <Bar dataKey="spent" name="Spent" fill="#123C32" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>

          {/* Transactions Table */}
          <Card>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <h2 className="font-heading font-semibold text-base text-charcoal">Transactions</h2>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    className="input-field h-9 pl-8 text-xs w-48"
                    placeholder="Search description..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
                <select
                  className="input-field h-9 text-xs w-auto"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                >
                  <option value="">All categories</option>
                  {EXPENSE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-muted border-b border-line">
                    <th className="pb-2.5 font-medium">Date</th>
                    <th className="pb-2.5 font-medium">Description</th>
                    <th className="pb-2.5 font-medium">Category (editable)</th>
                    <th className="pb-2.5 font-medium text-right">Amount</th>
                    <th className="pb-2.5 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/70">
                  {transactions.map((tx) => (
                    <tr key={tx.id}>
                      <td className="py-3 text-xs text-muted whitespace-nowrap">{formatShortDate(tx.transaction_date)}</td>
                      <td className="py-3 text-charcoal font-medium max-w-[260px] truncate">{tx.description}</td>
                      <td className="py-3">
                        <select
                          className="h-8 px-2.5 rounded-lg border border-line bg-white text-xs text-charcoal"
                          value={tx.category}
                          onChange={(e) => recategorizeMutation.mutate({ id: tx.id, category: e.target.value })}
                        >
                          {EXPENSE_CATEGORIES.map((c) => (
                            <option key={c} value={c}>{c}</option>
                          ))}
                        </select>
                      </td>
                      <td
                        className={`py-3 text-right font-semibold tabular-nums whitespace-nowrap ${
                          tx.transaction_type === 'income' ? 'text-success' : 'text-charcoal'
                        }`}
                      >
                        {tx.transaction_type === 'income' ? '+' : '-'}
                        {formatCurrency(tx.amount, currency)}
                      </td>
                      <td className="py-3 text-right">
                        <button
                          type="button"
                          onClick={() => deleteTxMutation.mutate(tx.id)}
                          className="text-muted hover:text-danger p-1"
                          aria-label="Delete transaction"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      ) : (
        <EmptyState
          icon={<FileSpreadsheet className="w-6 h-6" />}
          title="No transactions analyzed yet"
          description="Upload a CSV, XLSX, or text-based PDF bank statement above—or record an expense manually—to see spending breakdowns and category insights."
        />
      )}

      {/* Manual transaction modal */}
      <Modal
        open={manualModalOpen}
        onClose={() => setManualModalOpen(false)}
        title="Add Transaction"
        subtitle="Record an expense or income entry directly into your account."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createTxMutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-charcoal mb-1">Type</label>
              <select
                className="input-field"
                value={manualForm.transaction_type}
                onChange={(e) =>
                  setManualForm({ ...manualForm, transaction_type: e.target.value as 'expense' | 'income' })
                }
              >
                <option value="expense">Expense</option>
                <option value="income">Income</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-charcoal mb-1">Date</label>
              <input
                type="date"
                required
                className="input-field"
                value={manualForm.transaction_date}
                onChange={(e) => setManualForm({ ...manualForm, transaction_date: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-charcoal mb-1">Description</label>
            <input
              type="text"
              required
              className="input-field"
              placeholder="e.g. Monthly groceries or stipend"
              value={manualForm.description}
              onChange={(e) => setManualForm({ ...manualForm, description: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-charcoal mb-1">Amount ({currency})</label>
              <input
                type="number"
                required
                min="0.01"
                step="0.01"
                className="input-field tabular-nums"
                value={manualForm.amount}
                onChange={(e) => setManualForm({ ...manualForm, amount: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-charcoal mb-1">Category</label>
              <select
                className="input-field"
                value={manualForm.category}
                onChange={(e) => setManualForm({ ...manualForm, category: e.target.value })}
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setManualModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={createTxMutation.isPending} className="btn-primary">
              {createTxMutation.isPending ? 'Saving...' : 'Save Transaction'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
