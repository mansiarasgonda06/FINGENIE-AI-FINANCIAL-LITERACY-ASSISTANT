import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit2, Plus, Sparkles, Target, Trash2 } from 'lucide-react';
import { Badge, Card, EmptyState, Modal, ProgressBar, SectionHeader } from '@/components/ui';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { api, getApiErrorMessage } from '@/services/api';
import type { SavingsGoal } from '@/types';
import { formatCurrency, formatShortDate } from '@/utils/format';

const PRESET_GOALS = ['Emergency Fund', 'New Laptop', 'College Fees', 'Travel Fund', 'Personal Savings'];

export function SavingsGoalsPage() {
  const { currency } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SavingsGoal | null>(null);
  const [form, setForm] = useState({
    name: '',
    target_amount: '',
    current_saved: '0',
    target_date: '',
    monthly_contribution: '0',
  });

  const goalsQuery = useQuery({
    queryKey: ['savings-goals'],
    queryFn: async () => (await api.get<SavingsGoal[]>('/savings/goals')).data,
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        name: form.name.trim(),
        target_amount: parseFloat(form.target_amount),
        current_saved: parseFloat(form.current_saved || '0'),
        target_date: form.target_date,
        monthly_contribution: parseFloat(form.monthly_contribution || '0'),
      };
      if (editing) {
        return (await api.put<SavingsGoal>(`/savings/goals/${editing.id}`, payload)).data;
      }
      return (await api.post<SavingsGoal>('/savings/goals', payload)).data;
    },
    onSuccess: () => {
      closeModal();
      queryClient.invalidateQueries({ queryKey: ['savings-goals'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-analytics'] });
      toast(editing ? 'Savings goal updated.' : 'Savings goal created.', 'success');
    },
    onError: (err) => toast(getApiErrorMessage(err), 'error'),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => api.delete(`/savings/goals/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['savings-goals'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-analytics'] });
      toast('Goal deleted.', 'success');
    },
    onError: (err) => toast(getApiErrorMessage(err), 'error'),
  });

  const openCreate = (presetName = '') => {
    const defaultDate = new Date();
    defaultDate.setMonth(defaultDate.getMonth() + 6);
    setEditing(null);
    setForm({
      name: presetName,
      target_amount: '',
      current_saved: '0',
      target_date: defaultDate.toISOString().slice(0, 10),
      monthly_contribution: '0',
    });
    setModalOpen(true);
  };

  const openEdit = (goal: SavingsGoal) => {
    setEditing(goal);
    setForm({
      name: goal.name,
      target_amount: String(goal.target_amount),
      current_saved: String(goal.current_saved),
      target_date: goal.target_date,
      monthly_contribution: String(goal.monthly_contribution),
    });
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditing(null);
  };

  const goals = goalsQuery.data || [];
  const totalSaved = goals.reduce((acc, g) => acc + g.current_saved, 0);
  const totalTarget = goals.reduce((acc, g) => acc + g.target_amount, 0);

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Savings Goals"
        subtitle="Set clear milestones and track the monthly saving pace needed to reach each goal on time."
        action={
          <button type="button" onClick={() => openCreate()} className="btn-primary">
            <Plus className="w-4 h-4" />
            New Goal
          </button>
        }
      />

      {goals.length > 0 && (
        <div className="grid sm:grid-cols-3 gap-4">
          <Card>
            <p className="text-xs text-muted uppercase tracking-wider">Active Goals</p>
            <p className="font-heading text-2xl font-bold text-charcoal tabular-nums mt-2">{goals.length}</p>
          </Card>
          <Card>
            <p className="text-xs text-muted uppercase tracking-wider">Total Saved</p>
            <p className="font-heading text-2xl font-bold text-forest tabular-nums mt-2">
              {formatCurrency(totalSaved, currency)}
            </p>
          </Card>
          <Card>
            <p className="text-xs text-muted uppercase tracking-wider">Combined Target</p>
            <p className="font-heading text-2xl font-bold text-charcoal tabular-nums mt-2">
              {formatCurrency(totalTarget, currency)}
            </p>
          </Card>
        </div>
      )}

      {goals.length === 0 ? (
        <EmptyState
          icon={<Target className="w-6 h-6" />}
          title="Give your savings a clear destination"
          description="Pick a common starter goal below or create a custom milestone. FinGenie calculates your exact monthly pace automatically."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              {PRESET_GOALS.map((name) => (
                <button key={name} type="button" onClick={() => openCreate(name)} className="btn-secondary text-xs py-2">
                  + {name}
                </button>
              ))}
            </div>
          }
        />
      ) : (
        <div className="grid md:grid-cols-2 gap-5">
          {goals.map((g) => (
            <Card key={g.id} className="flex flex-col justify-between space-y-4">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-heading font-semibold text-lg text-charcoal">{g.name}</h2>
                    <p className="text-xs text-muted mt-0.5">
                      Target date: {formatShortDate(g.target_date)} ({g.months_remaining} mo left)
                    </p>
                  </div>
                  <Badge
                    variant={
                      g.status === 'completed' ? 'success' : g.status === 'on_track' ? 'forest' : 'warning'
                    }
                  >
                    {g.status === 'completed' ? 'Completed' : g.status === 'on_track' ? 'On track' : 'Needs attention'}
                  </Badge>
                </div>

                <div className="mt-4 space-y-1.5">
                  <div className="flex justify-between text-xs font-medium">
                    <span className="text-charcoal tabular-nums">
                      {formatCurrency(g.current_saved, currency)} saved
                    </span>
                    <span className="text-forest tabular-nums">{g.completion_percentage}%</span>
                  </div>
                  <ProgressBar
                    value={g.completion_percentage}
                    barClassName={g.status === 'completed' ? 'bg-success' : 'bg-forest'}
                  />
                </div>

                <div className="grid grid-cols-3 gap-2.5 mt-4 text-xs">
                  <div className="rounded-control bg-ivory p-2.5">
                    <p className="text-muted text-[10px] uppercase">Target</p>
                    <p className="font-semibold text-charcoal tabular-nums mt-0.5">
                      {formatCurrency(g.target_amount, currency)}
                    </p>
                  </div>
                  <div className="rounded-control bg-ivory p-2.5">
                    <p className="text-muted text-[10px] uppercase">Remaining</p>
                    <p className="font-semibold text-charcoal tabular-nums mt-0.5">
                      {formatCurrency(g.remaining_amount, currency)}
                    </p>
                  </div>
                  <div className="rounded-control bg-gold-subtle/70 border border-gold/25 p-2.5">
                    <p className="text-gold-dark text-[10px] uppercase">Needed / mo</p>
                    <p className="font-semibold text-charcoal tabular-nums mt-0.5">
                      {formatCurrency(g.required_monthly_contribution, currency)}
                    </p>
                  </div>
                </div>

                {g.ai_suggestion && (
                  <div className="mt-4 rounded-control bg-ivory/80 border border-line px-3.5 py-2.5 text-xs text-charcoal flex items-start gap-2">
                    <Sparkles className="w-3.5 h-3.5 text-gold-dark mt-0.5 shrink-0" />
                    <span className="leading-relaxed">{g.ai_suggestion}</span>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-line text-xs">
                <span className="text-muted">
                  Planned: <strong className="text-charcoal tabular-nums">{formatCurrency(g.monthly_contribution, currency)}/mo</strong>
                </span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => openEdit(g)}
                    className="inline-flex items-center gap-1 text-forest font-medium hover:underline"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteMutation.mutate(g.id)}
                    className="inline-flex items-center gap-1 text-muted hover:text-danger"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={closeModal}
        title={editing ? 'Edit Savings Goal' : 'Create Savings Goal'}
        subtitle="FinGenie computes your required monthly contribution from the remaining time."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMutation.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-medium text-charcoal mb-1">Goal name</label>
            <input
              type="text"
              required
              className="input-field"
              placeholder="e.g. New Laptop"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-charcoal mb-1">Target amount ({currency})</label>
              <input
                type="number"
                required
                min="1"
                step="0.01"
                className="input-field tabular-nums"
                value={form.target_amount}
                onChange={(e) => setForm({ ...form, target_amount: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-charcoal mb-1">Already saved ({currency})</label>
              <input
                type="number"
                min="0"
                step="0.01"
                className="input-field tabular-nums"
                value={form.current_saved}
                onChange={(e) => setForm({ ...form, current_saved: e.target.value })}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-charcoal mb-1">Target date</label>
              <input
                type="date"
                required
                className="input-field"
                value={form.target_date}
                onChange={(e) => setForm({ ...form, target_date: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-charcoal mb-1">Monthly contribution ({currency})</label>
              <input
                type="number"
                min="0"
                step="0.01"
                className="input-field tabular-nums"
                value={form.monthly_contribution}
                onChange={(e) => setForm({ ...form, monthly_contribution: e.target.value })}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={closeModal} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={saveMutation.isPending} className="btn-primary">
              {saveMutation.isPending ? 'Saving...' : editing ? 'Update Goal' : 'Create Goal'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
