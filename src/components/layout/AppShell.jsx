import { NavLink, Link, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Calendar,
  BookOpen,
  Clock,
  Calculator,
  Settings,
  Sun,
  Moon,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useTheme } from '../../context/ThemeContext.jsx';
import { MihwarLogo } from '../ui/MihwarLogo.jsx';
import { Button } from '../ui/Button.jsx';
import {
  FloatingSessionBar,
  StaleSessionModal,
  QuickUpdateModal,
} from './SessionOverlays.jsx';
import { PwaBanners } from './PwaBanners.jsx';
import { NotificationBell } from '../../features/notifications/NotificationBell.jsx';
import { cn } from '../../utils/cn.js';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'لوحة التحكم', shortLabel: 'الرئيسية', icon: LayoutDashboard },
  { to: '/planner', label: 'جدول المذاكرة', shortLabel: 'الجدول', icon: Calendar },
  { to: '/semesters', label: 'الفصول الدراسية', shortLabel: 'الفصول', icon: BookOpen },
  { to: '/availability', label: 'أوقات التفرغ', shortLabel: 'التفرغ', icon: Clock },
  { to: '/gpa', label: 'محاكي المعدل', shortLabel: 'المعدل', icon: Calculator },
];

export default function AppShell() {
  const { user, isAdmin, signOut } = useAuth();
  const { effectiveTheme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const userEmail = user?.email || '';
  const initial = userEmail.trim().charAt(0).toUpperCase() || 'U';

  async function handleSignOut() {
    await signOut();
    navigate('/', { replace: true });
  }

  return (
    <div className="min-h-screen bg-canvas text-fg flex flex-col">
      {/* Top Desktop/Mobile Header */}
      <header className="sticky top-0 z-30 border-b border-line bg-[var(--glass-bg)] backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-6 min-w-0">
            <Link to="/dashboard" aria-label="مِحْوَر" className="shrink-0">
              <MihwarLogo size={26} />
            </Link>

            <nav className="hidden items-center gap-1 md:flex" aria-label="التنقل الرئيسي">
              {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  className={({ isActive }) =>
                    cn(
                      'inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition-colors',
                      isActive
                        ? 'bg-amber-soft text-amber font-semibold'
                        : 'text-fg-secondary hover:bg-elevated hover:text-fg'
                    )
                  }
                >
                  <Icon size={16} />
                  <span>{label}</span>
                </NavLink>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <NotificationBell />

            <Button
              variant="icon"
              onClick={toggleTheme}
              title={effectiveTheme === 'dark' ? 'التبديل إلى الوضع الفاتح' : 'التبديل إلى الوضع الداكن'}
              aria-label={effectiveTheme === 'dark' ? 'التبديل إلى الوضع الفاتح' : 'التبديل إلى الوضع الداكن'}
              className="border border-line bg-surface"
            >
              {effectiveTheme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </Button>

            {isAdmin && (
              <Link to="/admin" className="hidden sm:inline-flex">
                <Button variant="secondary" size="sm">
                  <ShieldCheck size={14} className="text-amber" />
                  <span>الإدارة</span>
                </Button>
              </Link>
            )}

            <Link
              to="/settings"
              aria-label="الإعدادات والملف الشخصي"
              title="الإعدادات والملف الشخصي"
              className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-surface text-fg-secondary hover:bg-elevated hover:text-fg transition-colors"
            >
              <Settings size={16} />
            </Link>

            <Link
              to="/settings"
              className="hidden items-center gap-2 rounded-full border border-line bg-surface px-2.5 py-1 hover:border-amber transition-colors lg:flex"
              title="الملف الشخصي والإعدادات"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-soft text-xs font-bold text-amber">
                {initial}
              </span>
              <span className="max-w-44 truncate text-xs text-fg-secondary bidi-plaintext" dir="ltr" title={userEmail}>
                {userEmail}
              </span>
            </Link>

            <Button
              variant="secondary"
              size="sm"
              onClick={handleSignOut}
              aria-label="تسجيل الخروج"
            >
              <LogOut size={14} />
              <span className="hidden sm:inline">خروج</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Offline / Update / Install PWA Banners */}
      <PwaBanners />

      {/* Main Content */}
      <main className="flex-1 pb-24 md:pb-10">
        <Outlet />
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="التنقل السفلي"
        className="fixed bottom-0 inset-x-0 z-30 flex h-16 items-center justify-around border-t border-line bg-[var(--glass-bg)] backdrop-blur-md md:hidden"
      >
        {NAV_ITEMS.map(({ to, shortLabel, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              cn(
                'flex flex-1 flex-col items-center justify-center gap-1 py-1.5 text-[11px] font-medium transition-colors',
                isActive ? 'text-amber font-bold' : 'text-fg-tertiary hover:text-fg'
              )
            }
          >
            <Icon size={19} />
            <span>{shortLabel}</span>
          </NavLink>
        ))}
      </nav>

      {/* Live Study Session Global Overlays */}
      <FloatingSessionBar />
      <StaleSessionModal />
      <QuickUpdateModal />
    </div>
  );
}
