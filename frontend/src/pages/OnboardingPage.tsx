import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import { Logo } from '@/components/brand/Logo';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { api, getApiErrorMessage } from '@/services/api';
import type { User } from '@/types';

const AGE_RANGES = ['Under 18', '18–22', '23–27', '28–35', '36+'];
const OCCUPATIONS = ['College Student', 'Intern / Trainee', 'Young Professional', 'Freelancer', 'Self-Employed', 'Other'];
const INCOME_RANGES = ['Under ₹10,000', '₹10,000–₹25,000', '₹25,000–₹50,000', '₹50,000–₹1,00,000', '₹1,00,000+', 'Prefer not to say'];
const LEVELS = ['Complete Beginner', 'Know the Basics', 'Comfortable Budgeting', 'Learning to Invest'];
const GOALS = [
  'Build an emergency fund',
  'Track and reduce monthly spending',
  'Save for a specific purchase or tuition',
  'Learn basics of SIP & investing',
  'Develop consistent saving habits',
];
const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD'];

export function OnboardingPage() {
  const { user, setUser } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    display_name: user?.profile?.display_name || user?.full_name?.split(' ')[0] || '',
    age_range: user?.profile?.age_range || '',
    occupation: user?.profile?.occupation || '',
    monthly_income_range: user?.profile?.monthly_income_range || '',
    experience_level: user?.profile?.experience_level || '',
    primary_goal: user?.profile?.primary_goal || '',
    preferred_currency: user?.profile?.preferred_currency || 'INR',
  });

  const saveOnboarding = async (skip = false) => {
    setSubmitting(true);
    try {
      const payload = skip
        ? { display_name: form.display_name || undefined, preferred_currency: form.preferred_currency, onboarding_completed: true }
        : { ...form, onboarding_completed: true };
      const { data } = await api.post<User>('/auth/onboarding', payload);
      setUser(data);
      toast('Your workspace is ready.', 'success');
      navigate('/app');
    } catch (err) {
      toast(getApiErrorMessage(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-ivory py-10 px-5 flex flex-col items-center">
      <div className="w-full max-w-2xl">
        <div className="flex items-center justify-between mb-8">
          <Logo />
          <button
            type="button"
            onClick={() => saveOnboarding(true)}
            disabled={submitting}
            className="text-sm font-medium text-muted hover:text-charcoal"
          >
            Skip optional questions
          </button>
        </div>

        <div className="surface-card p-7 sm:p-9">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold-dark">Personalize FinGenie</p>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold text-charcoal mt-1.5">
            Tell us a little about your goals
          </h1>
          <p className="text-sm text-muted mt-2">
            Every question below is optional. We use this solely to tailor explanations, currency formatting, and dashboard prompts.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveOnboarding(false);
            }}
            className="mt-7 space-y-6"
          >
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-charcoal mb-1.5">Preferred name</label>
                <input
                  type="text"
                  className="input-field"
                  value={form.display_name}
                  onChange={(e) => setForm({ ...form, display_name: e.target.value })}
                  placeholder="How should we greet you?"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-charcoal mb-1.5">Preferred currency</label>
                <select
                  className="input-field"
                  value={form.preferred_currency}
                  onChange={(e) => setForm({ ...form, preferred_currency: e.target.value })}
                >
                  {CURRENCIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-charcoal mb-1.5">Age range</label>
                <select
                  className="input-field"
                  value={form.age_range}
                  onChange={(e) => setForm({ ...form, age_range: e.target.value })}
                >
                  <option value="">Select (optional)</option>
                  {AGE_RANGES.map((a) => <option key={a} value={a}>{a}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-charcoal mb-1.5">Occupation</label>
                <select
                  className="input-field"
                  value={form.occupation}
                  onChange={(e) => setForm({ ...form, occupation: e.target.value })}
                >
                  <option value="">Select (optional)</option>
                  {OCCUPATIONS.map((o) => <option key={o} value={o}>{o}</option>)}
                </select>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-charcoal mb-1.5">Monthly income range</label>
                <select
                  className="input-field"
                  value={form.monthly_income_range}
                  onChange={(e) => setForm({ ...form, monthly_income_range: e.target.value })}
                >
                  <option value="">Select (optional)</option>
                  {INCOME_RANGES.map((i) => <option key={i} value={i}>{i}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-charcoal mb-1.5">Financial experience</label>
                <select
                  className="input-field"
                  value={form.experience_level}
                  onChange={(e) => setForm({ ...form, experience_level: e.target.value })}
                >
                  <option value="">Select (optional)</option>
                  {LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-charcoal mb-2">Primary financial goal</label>
              <div className="flex flex-wrap gap-2">
                {GOALS.map((goal) => {
                  const active = form.primary_goal === goal;
                  return (
                    <button
                      key={goal}
                      type="button"
                      onClick={() => setForm({ ...form, primary_goal: active ? '' : goal })}
                      className={`px-3.5 py-2 rounded-full text-xs font-medium border transition-colors ${
                        active
                          ? 'bg-forest text-white border-forest'
                          : 'bg-ivory text-charcoal border-line hover:border-forest/40'
                      }`}
                    >
                      {goal}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs text-muted bg-ivory/70 border border-line rounded-control px-3.5 py-2.5">
              <ShieldCheck className="w-4 h-4 text-forest shrink-0" />
              <span>FinGenie never collects banking passwords, OTPs, or card security codes.</span>
            </div>

            <div className="flex flex-col sm:flex-row justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => saveOnboarding(true)}
                disabled={submitting}
                className="btn-secondary"
              >
                Skip for now
              </button>
              <button type="submit" disabled={submitting} className="btn-primary">
                {submitting ? 'Saving...' : 'Go to Dashboard'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
