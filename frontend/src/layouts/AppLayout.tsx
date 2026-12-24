import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  Database,
  FileBarChart2,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  PieChart,
  Settings,
  Target,
  TrendingUp,
  X,
} from 'lucide-react';
import { Logo } from '@/components/brand/Logo';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/utils/format';

const NAV_ITEMS = [
  { to: '/app', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/app/assistant', label: 'AI Financial Assistant', icon: MessageSquare },
  { to: '/app/budget', label: 'Smart Budget Planner', icon: PieChart },
  { to: '/app/expenses', label: 'Expense Analyzer', icon: FileSpreadsheet },
  { to: '/app/savings', label: 'Savings Goals', icon: Target },
  { to: '/app/learning', label: 'Learn Finance', icon: BookOpen },
  { to: '/app/knowledge', label: 'Knowledge Base (RAG)', icon: Database },
  { to: '/app/investments', label: 'Investment Basics', icon: TrendingUp },
  { to: '/app/reports', label: 'Financial Reports', icon: FileBarChart2 },
  { to: '/app/settings', label: 'Settings', icon: Settings },
];

export function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const displayName = user?.profile?.display_name || user?.full_name || 'Member';
  const initials = displayName
    .split(' ')
    .map((p) => p[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  const sidebarContent = (
    <div className="h-full flex flex-col bg-obsidian text-white">
      <div className="h-16 px-5 flex items-center justify-between border-b border-white/10">
        <NavLink to="/app" onClick={() => setDrawerOpen(false)}>
          <Logo dark />
        </NavLink>
        <button
          type="button"
          className="lg:hidden text-white/70 hover:text-white"
          onClick={() => setDrawerOpen(false)}
          aria-label="Close sidebar"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-1">
        {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={() => setDrawerOpen(false)}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 px-3.5 py-2.5 rounded-control text-sm font-medium transition-colors',
                isActive
                  ? 'bg-forest text-white shadow-sm'
                  : 'text-white/70 hover:text-white hover:bg-white/5'
              )
            }
          >
            <Icon className="w-4 h-4 shrink-0" />
            <span className="truncate">{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="p-4 border-t border-white/10 space-y-3">
        <div className="flex items-center gap-3 px-1">
          <div className="w-9 h-9 rounded-full bg-gold/20 text-gold border border-gold/30 flex items-center justify-center text-xs font-bold shrink-0">
            {initials}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium text-white truncate">{user?.full_name}</p>
            <p className="text-[11px] text-white/50 truncate">{user?.email}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-control text-xs font-medium text-white/75 hover:text-white hover:bg-white/5 border border-white/10 transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-ivory flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 fixed inset-y-0 left-0 z-30">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="w-64 shrink-0">{sidebarContent}</div>
          <div className="flex-1 bg-obsidian/50 backdrop-blur-[1px]" onClick={() => setDrawerOpen(false)} />
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 min-w-0 flex flex-col">
        <header className="lg:hidden sticky top-0 z-20 h-14 bg-white border-b border-line px-4 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="p-1.5 text-charcoal rounded-lg hover:bg-ivory"
            aria-label="Open menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <Logo />
          <div className="w-8" />
        </header>

        <main className="flex-1 p-5 sm:p-7 lg:p-9 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
