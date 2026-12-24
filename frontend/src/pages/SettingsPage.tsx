import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, LogOut, Trash2 } from 'lucide-react';
import { Card, Modal, SectionHeader } from '@/components/ui';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { api, getApiErrorMessage } from '@/services/api';
import type { User } from '@/types';

const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD'];

export function SettingsPage() {
  const { user, setUser, logout } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [profileForm, setProfileForm] = useState({
    full_name: user?.full_name || '',
    display_name: user?.profile?.display_name || '',
    occupation: user?.profile?.occupation || '',
    primary_goal: user?.profile?.primary_goal || '',
    preferred_currency: user?.profile?.preferred_currency || 'INR',
  });
  const [notifPrefs, setNotifPrefs] = useState<Record<string, boolean>>(
    user?.profile?.notification_preferences || {
      budget_alerts: true,
      savings_reminders: true,
      learning_tips: true,
      weekly_summary: false,
    }
  );
  const [privacyPrefs, setPrivacyPrefs] = useState<Record<string, boolean>>(
    user?.profile?.privacy_settings || {
      share_anonymized_summary_with_ai: true,
      auto_redact_identifiers: true,
    }
  );
  const [pwForm, setPwForm] = useState({ current_password: '', new_password: '', confirm_password: '' });
  const [saving, setSaving] = useState(false);
  const [deleteModal, setDeleteModal] = useState(false);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.put<User>('/auth/settings', {
        ...profileForm,
        notification_preferences: notifPrefs,
        privacy_settings: privacyPrefs,
      });
      setUser(data);
      toast('Settings saved successfully.', 'success');
    } catch (err) {
      toast(getApiErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pwForm.new_password !== pwForm.confirm_password) {
      toast('New passwords do not match.', 'error');
      return;
    }
    try {
      await api.post('/auth/change-password', pwForm);
      setPwForm({ current_password: '', new_password: '', confirm_password: '' });
      toast('Password updated.', 'success');
    } catch (err) {
      toast(getApiErrorMessage(err), 'error');
    }
  };

  const downloadPersonalData = async () => {
    try {
      const { data } = await api.get('/auth/export-data');
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `fingenie-personal-data-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast('Personal data exported.', 'success');
    } catch (err) {
      toast(getApiErrorMessage(err), 'error');
    }
  };

  const handleDeleteAccount = async () => {
    try {
      await api.delete('/auth/account');
      await logout();
      toast('Your account and data have been permanently deleted.', 'success');
      navigate('/');
    } catch (err) {
      toast(getApiErrorMessage(err), 'error');
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <SectionHeader
        title="Settings"
        subtitle="Manage your profile, currency preferences, privacy controls, and personal data."
      />

      {/* Profile & Preferences */}
      <form onSubmit={saveProfile} className="space-y-5">
        <Card className="space-y-4">
          <h2 className="font-heading font-semibold text-base text-charcoal">Profile &amp; Currency</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-charcoal mb-1">Full name</label>
              <input
                type="text"
                required
                className="input-field"
                value={profileForm.full_name}
                onChange={(e) => setProfileForm({ ...profileForm, full_name: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-charcoal mb-1">Greeting name</label>
              <input
                type="text"
                className="input-field"
                value={profileForm.display_name}
                onChange={(e) => setProfileForm({ ...profileForm, display_name: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-charcoal mb-1">Occupation</label>
              <input
                type="text"
                className="input-field"
                value={profileForm.occupation}
                onChange={(e) => setProfileForm({ ...profileForm, occupation: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-charcoal mb-1">Preferred currency</label>
              <select
                className="input-field"
                value={profileForm.preferred_currency}
                onChange={(e) => setProfileForm({ ...profileForm, preferred_currency: e.target.value })}
              >
                {CURRENCIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-charcoal mb-1">Primary financial goal</label>
            <input
              type="text"
              className="input-field"
              value={profileForm.primary_goal}
              onChange={(e) => setProfileForm({ ...profileForm, primary_goal: e.target.value })}
            />
          </div>
        </Card>

        <div className="grid md:grid-cols-2 gap-5">
          <Card className="space-y-3">
            <h2 className="font-heading font-semibold text-base text-charcoal">Notifications</h2>
            {[
              ['budget_alerts', 'Budget utilization alerts'],
              ['savings_reminders', 'Savings goal check-ins'],
              ['learning_tips', 'Financial literacy tips'],
              ['weekly_summary', 'Weekly digest summary'],
            ].map(([key, label]) => (
              <label key={key} className="flex items-center justify-between text-sm text-charcoal cursor-pointer py-1">
                <span>{label}</span>
                <input
                  type="checkbox"
                  checked={Boolean(notifPrefs[key])}
                  onChange={(e) => setNotifPrefs({ ...notifPrefs, [key]: e.target.checked })}
                  className="w-4 h-4 accent-forest rounded"
                />
              </label>
            ))}
          </Card>

          <Card className="space-y-3">
            <h2 className="font-heading font-semibold text-base text-charcoal">Privacy Controls</h2>
            <label className="flex items-start justify-between gap-3 text-sm text-charcoal cursor-pointer py-1">
              <span>
                Share anonymized summary with AI
                <span className="block text-xs text-muted">Allows tailored budgeting &amp; coaching notes.</span>
              </span>
              <input
                type="checkbox"
                checked={Boolean(privacyPrefs.share_anonymized_summary_with_ai)}
                onChange={(e) =>
                  setPrivacyPrefs({ ...privacyPrefs, share_anonymized_summary_with_ai: e.target.checked })
                }
                className="w-4 h-4 accent-forest rounded mt-1"
              />
            </label>
            <label className="flex items-start justify-between gap-3 text-sm text-charcoal cursor-pointer py-1">
              <span>
                Auto-redact account identifiers
                <span className="block text-xs text-muted">Strips long numbers, PAN, IFSC &amp; emails before AI calls.</span>
              </span>
              <input
                type="checkbox"
                checked={Boolean(privacyPrefs.auto_redact_identifiers)}
                onChange={(e) =>
                  setPrivacyPrefs({ ...privacyPrefs, auto_redact_identifiers: e.target.checked })
                }
                className="w-4 h-4 accent-forest rounded mt-1"
              />
            </label>
          </Card>
        </div>

        <div className="flex justify-end">
          <button type="submit" disabled={saving} className="btn-primary">
            {saving ? 'Saving...' : 'Save Preferences'}
          </button>
        </div>
      </form>

      {/* Change password */}
      <Card>
        <h2 className="font-heading font-semibold text-base text-charcoal mb-4">Change Password</h2>
        <form onSubmit={changePassword} className="grid sm:grid-cols-3 gap-3">
          <input
            type="password"
            required
            placeholder="Current password"
            className="input-field"
            value={pwForm.current_password}
            onChange={(e) => setPwForm({ ...pwForm, current_password: e.target.value })}
          />
          <input
            type="password"
            required
            minLength={8}
            placeholder="New password"
            className="input-field"
            value={pwForm.new_password}
            onChange={(e) => setPwForm({ ...pwForm, new_password: e.target.value })}
          />
          <input
            type="password"
            required
            minLength={8}
            placeholder="Confirm new password"
            className="input-field"
            value={pwForm.confirm_password}
            onChange={(e) => setPwForm({ ...pwForm, confirm_password: e.target.value })}
          />
          <div className="sm:col-span-3 flex justify-end pt-1">
            <button type="submit" className="btn-secondary">Update Password</button>
          </div>
        </form>
      </Card>

      {/* Data & Danger Zone */}
      <Card className="space-y-4">
        <h2 className="font-heading font-semibold text-base text-charcoal">Data &amp; Account</h2>
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={downloadPersonalData} className="btn-secondary">
            <Download className="w-4 h-4" />
            Download Personal Data (JSON)
          </button>
          <button
            type="button"
            onClick={async () => {
              await logout();
              navigate('/login');
            }}
            className="btn-secondary"
          >
            <LogOut className="w-4 h-4" />
            Log Out
          </button>
          <button
            type="button"
            onClick={() => setDeleteModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-control border border-danger/30 bg-danger-subtle text-danger text-sm font-medium hover:bg-danger hover:text-white transition-colors"
          >
            <Trash2 className="w-4 h-4" />
            Delete Account
          </button>
        </div>
      </Card>

      <Modal
        open={deleteModal}
        onClose={() => setDeleteModal(false)}
        title="Delete your account?"
        subtitle="This permanently erases your profile, transactions, budgets, goals, chats, and quiz history."
      >
        <div className="flex justify-end gap-2.5 pt-2">
          <button type="button" onClick={() => setDeleteModal(false)} className="btn-secondary">
            Cancel
          </button>
          <button
            type="button"
            onClick={handleDeleteAccount}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-control bg-danger text-white text-sm font-medium hover:opacity-90"
          >
            Yes, Delete Permanently
          </button>
        </div>
      </Modal>
    </div>
  );
}
