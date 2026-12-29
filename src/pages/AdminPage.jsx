import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Sun,
  Moon,
  BookOpen,
  LogOut,
  Download,
  RefreshCw,
  Sparkles,
  Clock,
  GraduationCap,
  TrendingUp,
  Users,
  BarChart3,
  ShieldCheck,
} from 'lucide-react';
import {
  getAdminDashboardData,
  updateWaitlistStatus,
  deleteWaitlistEntry,
  createInviteCode,
  updateInviteCode,
  toggleInviteCodeStatus,
  deleteInviteCode,
} from '../api/admin.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { queryKeys } from '../lib/queryClient.js';
import { sanitizeCsvCell } from '../utils/sanitize.js';
import { MihwarLogo } from '../components/ui/MihwarLogo.jsx';
import { Card } from '../components/ui/Card.jsx';
import { Badge } from '../components/ui/Badge.jsx';
import { Button } from '../components/ui/Button.jsx';
import { ConfirmModal } from '../components/ui/ConfirmModal.jsx';
import { PageSkeleton } from '../components/ui/Skeleton.jsx';
import { ErrorState } from '../components/ui/ErrorState.jsx';
import { WaitlistTab } from '../features/admin/WaitlistTab.jsx';
import { DemographicsTab } from '../features/admin/DemographicsTab.jsx';
import { ProfilesTab } from '../features/admin/ProfilesTab.jsx';
import { InviteCodesTab } from '../features/admin/InviteCodesTab.jsx';
import { cn } from '../utils/cn.js';

function exportWaitlistToCSV(items) {
  if (!items?.length) return false;
  const headers = ['رقم المقعد', 'الاسم', 'البريد الإلكتروني', 'الجامعة', 'التخصص', 'الحالة', 'تاريخ التسجيل'];
  const rows = items.map((item) => [
    sanitizeCsvCell(item.seat_number ?? ''),
    sanitizeCsvCell(item.name || ''),
    sanitizeCsvCell(item.email || ''),
    sanitizeCsvCell(item.university || ''),
    sanitizeCsvCell(item.major || ''),
    sanitizeCsvCell(item.status || 'pending'),
    sanitizeCsvCell(item.created_at || ''),
  ]);
  const csvContent = '\uFEFF' + [headers.map(sanitizeCsvCell).join(','), ...rows.map((r) => r.join(','))].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `mihwar-waitlist-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  return true;
}

export default function AdminPage() {
  const { user, signOut } = useAuth();
  const { effectiveTheme, toggleTheme } = useTheme();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const [activeTab, setActiveTab] = useState('waitlist');
  const [codeFilter, setCodeFilter] = useState('all');
  const [deletingEntry, setDeletingEntry] = useState(null);
  const [delSaving, setDelSaving] = useState(false);

  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: queryKeys.admin(),
    queryFn: getAdminDashboardData,
  });

  const userEmail = user?.email || 'Admin';
  const initial = userEmail.trim().charAt(0).toUpperCase();

  async function handleCopy(text, label) {
    try {
      await navigator.clipboard.writeText(text);
      showToast(`تم نسخ ${label} بنجاح`, 'success');
    } catch {
      showToast('تعذر النسخ التلقائي', 'error');
    }
  }

  async function handleWaitlistStatus(id, nextStatus) {
    try {
      await updateWaitlistStatus(id, nextStatus);
      showToast('تم تحديث حالة الطلب بنجاح', 'success');
      qc.invalidateQueries({ queryKey: queryKeys.admin() });
    } catch (err) {
      showToast(err.message || 'فشل تحديث الحالة', 'error');
    }
  }

  async function handleDeleteWaitlist() {
    if (!deletingEntry) return;
    setDelSaving(true);
    try {
      await deleteWaitlistEntry(deletingEntry.id);
      showToast(`تم حذف سجل المقعد #${deletingEntry.seat_number}`, 'info');
      setDeletingEntry(null);
      qc.invalidateQueries({ queryKey: queryKeys.admin() });
    } catch (err) {
      showToast(err.message || 'فشل حذف السجل', 'error');
    } finally {
      setDelSaving(false);
    }
  }

  async function handleToggleCode(id, isActive, code) {
    try {
      await toggleInviteCodeStatus(id, isActive);
      showToast(`تم ${isActive ? 'تفعيل' : 'إيقاف'} كود ${code}`, 'success');
      qc.invalidateQueries({ queryKey: queryKeys.admin() });
    } catch (err) {
      showToast(err.message || 'فشل تحديث حالة الكود', 'error');
    }
  }

  async function handleSaveCode(id, payload) {
    try {
      if (id) await updateInviteCode(id, payload);
      else await createInviteCode(payload);
      showToast(id ? 'تم تحديث الكود بنجاح' : 'تم إنشاء الكود بنجاح', 'success');
      qc.invalidateQueries({ queryKey: queryKeys.admin() });
      return null;
    } catch (err) {
      return err;
    }
  }

  async function handleDeleteCode(id, code) {
    try {
      await deleteInviteCode(id);
      showToast(`تم حذف كود ${code}`, 'info');
      qc.invalidateQueries({ queryKey: queryKeys.admin() });
    } catch (err) {
      showToast(err.message || 'فشل حذف الكود', 'error');
    }
  }

  const waitlist = data?.waitlist || [];
  const profiles = data?.profiles || [];
  const inviteCodes = data?.inviteCodes || [];
  const metrics = data?.metrics || {
    totalWaitlist: 0,
    totalProfiles: 0,
    studentsCount: 0,
    statusCounts: { pending: 0, approved: 0, activated: 0, contacted: 0, archived: 0 },
    conversionRate: '0.0',
    uniMap: {},
    majorMap: {},
    codeUsageMap: {},
    totalCodes: 0,
    activeCodes: 0,
    totalStudentsWithCodes: 0,
  };

  return (
    <div className="min-h-screen bg-canvas text-fg">
      <header className="sticky top-0 z-30 border-b border-line bg-[var(--glass-bg)] backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <MihwarLogo size={26} />
            <Badge variant="amber" className="hidden sm:inline-flex">
              لوحة الإدارة المركزية
            </Badge>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              variant="icon"
              onClick={toggleTheme}
              aria-label="تبديل المظهر"
              className="border border-line bg-surface"
            >
              {effectiveTheme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </Button>

            <Button variant="secondary" size="sm" onClick={() => navigate('/dashboard')}>
              <BookOpen size={14} />
              <span className="hidden sm:inline">منصة الطالب</span>
            </Button>

            <div className="hidden items-center gap-2 rounded-full border border-line bg-surface px-2.5 py-1 lg:flex">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-soft text-xs font-bold text-amber">
                {initial}
              </span>
              <span className="max-w-40 truncate text-xs text-fg-secondary bidi-plaintext" dir="ltr">
                {userEmail}
              </span>
            </div>

            <Button
              variant="secondary"
              size="sm"
              onClick={async () => {
                await signOut();
                navigate('/', { replace: true });
              }}
            >
              <LogOut size={14} />
              <span className="hidden sm:inline">خروج</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        <section className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-fg">لوحة الإدارة والتحكم</h1>
            <p className="mt-1 text-sm text-fg-secondary">
              مراقبة قائمة الانتظار، حسابات الطلاب، توزيع الجامعات وأكواد الشراكات.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                if (!exportWaitlistToCSV(waitlist)) showToast('لا توجد بيانات للتصدير', 'warning');
              }}
            >
              <Download size={15} />
              <span>تصدير CSV</span>
            </Button>
            <Button size="sm" onClick={() => refetch()} loading={isFetching}>
              <RefreshCw size={15} className={isFetching ? 'animate-spin' : ''} />
              <span>تحديث</span>
            </Button>
          </div>
        </section>

        {isLoading ? (
          <PageSkeleton cards={4} />
        ) : error ? (
          <ErrorState title="تعذر تحميل بيانات الإدارة" message={error.message} onRetry={refetch} />
        ) : (
          <>
            <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card className="p-5 space-y-2 border-line-amber/50">
                <div className="flex items-center justify-between text-xs text-fg-secondary">
                  <span>إجمالي قائمة الانتظار</span>
                  <Sparkles size={17} className="text-amber" />
                </div>
                <div className="text-3xl font-extrabold text-fg tabular-nums">{metrics.totalWaitlist}</div>
                <div className="text-[11px] text-fg-tertiary">المقاعد المسجلة في طابور الإطلاق</div>
              </Card>

              <Card className="p-5 space-y-2">
                <div className="flex items-center justify-between text-xs text-fg-secondary">
                  <span>طلبات قيد الانتظار</span>
                  <Clock size={17} className="text-coral" />
                </div>
                <div className="text-3xl font-extrabold text-fg tabular-nums">{metrics.statusCounts.pending || 0}</div>
                <div className="text-[11px] text-fg-tertiary">تحتاج للمراجعة وتأكيد المقاعد</div>
              </Card>

              <Card className="p-5 space-y-2">
                <div className="flex items-center justify-between text-xs text-fg-secondary">
                  <span>الطلاب الفعليين</span>
                  <GraduationCap size={17} className="text-info" />
                </div>
                <div className="text-3xl font-extrabold text-fg tabular-nums">{metrics.studentsCount}</div>
                <div className="text-[11px] text-fg-tertiary">حسابات نشطة في قاعدة البيانات</div>
              </Card>

              <Card className="p-5 space-y-2">
                <div className="flex items-center justify-between text-xs text-fg-secondary">
                  <span>نسبة القبول والتحويل</span>
                  <TrendingUp size={17} className="text-emerald" />
                </div>
                <div className="text-3xl font-extrabold text-emerald tabular-nums">{metrics.conversionRate}%</div>
                <div className="text-[11px] text-fg-tertiary">
                  {(metrics.statusCounts.approved || 0) + (metrics.statusCounts.activated || 0)} مقبول/مفعّل (
                  {metrics.statusCounts.activated || 0} مفعّل)
                </div>
              </Card>
            </section>

            <nav className="flex flex-wrap gap-1 border-b border-line" aria-label="أقسام الإدارة">
              {[
                { key: 'waitlist', label: 'قائمة الانتظار', icon: Users, count: metrics.totalWaitlist },
                { key: 'demographics', label: 'الجامعات والتخصصات', icon: BarChart3 },
                { key: 'profiles', label: 'الحسابات المسجلة', icon: ShieldCheck, count: metrics.totalProfiles },
                { key: 'invite-codes', label: 'أكواد الدعوة', icon: Sparkles, count: metrics.activeCodes },
              ].map(({ key, label, icon: Icon, count }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActiveTab(key)}
                  className={cn(
                    'inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors cursor-pointer',
                    activeTab === key
                      ? 'border-amber text-amber'
                      : 'border-transparent text-fg-secondary hover:text-fg'
                  )}
                >
                  <Icon size={16} />
                  <span>{label}</span>
                  {count !== undefined && (
                    <Badge variant={activeTab === key ? 'amber' : 'neutral'} className="tabular-nums text-[11px] px-1.5 py-0">
                      {count}
                    </Badge>
                  )}
                </button>
              ))}
            </nav>

            {activeTab === 'waitlist' && (
              <WaitlistTab
                waitlist={waitlist}
                inviteCodes={inviteCodes}
                metrics={metrics}
                codeFilter={codeFilter}
                onCodeFilterChange={setCodeFilter}
                onStatusChange={handleWaitlistStatus}
                onDeleteRequest={setDeletingEntry}
                onCopyEmail={(email) => handleCopy(email, 'البريد')}
              />
            )}

            {activeTab === 'demographics' && <DemographicsTab metrics={metrics} />}

            {activeTab === 'profiles' && <ProfilesTab profiles={profiles} />}

            {activeTab === 'invite-codes' && (
              <InviteCodesTab
                inviteCodes={inviteCodes}
                metrics={metrics}
                onCopyCode={(code) => handleCopy(code, `الكود (${code})`)}
                onViewCodeUsers={(codeId) => {
                  setCodeFilter(String(codeId));
                  setActiveTab('waitlist');
                }}
                onToggleStatus={handleToggleCode}
                onSaveCode={handleSaveCode}
                onDeleteCode={handleDeleteCode}
              />
            )}
          </>
        )}
      </main>

      <ConfirmModal
        open={Boolean(deletingEntry)}
        onOpenChange={(open) => !open && setDeletingEntry(null)}
        title="تأكيد حذف السجل نهائياً"
        description={
          deletingEntry ? (
            <span>
              هل أنت متأكد من حذف سجل <strong>{deletingEntry.name}</strong> (المقعد #{deletingEntry.seat_number})؟
            </span>
          ) : null
        }
        warning="سيتم إزالة بيانات الطالب من قائمة الانتظار نهائياً ولا يمكن التراجع."
        confirmLabel="تأكيد الحذف نهائياً"
        loading={delSaving}
        onConfirm={handleDeleteWaitlist}
      />
    </div>
  );
}
