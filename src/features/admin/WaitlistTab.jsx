import { useState, useMemo } from 'react';
import {
  Search,
  X,
  Copy,
  Trash2,
  Sparkles,
  Check,
  ShieldCheck,
  Mail,
  Clock,
  Users,
} from 'lucide-react';
import { Card } from '../../components/ui/Card.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { EmptyState } from '../../components/ui/EmptyState.jsx';
import { cn } from '../../utils/cn.js';

function formatDate(dateString) {
  if (!dateString) return '—';
  try {
    return new Intl.DateTimeFormat('ar-EG', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(dateString));
  } catch {
    return dateString;
  }
}

function StatusBadge({ status }) {
  const s = String(status || 'pending').toLowerCase();
  switch (s) {
    case 'activated':
      return (
        <Badge variant="emerald">
          <ShieldCheck size={12} /> تم التفعيل
        </Badge>
      );
    case 'approved':
      return (
        <Badge variant="emerald">
          <Check size={12} /> تم القبول
        </Badge>
      );
    case 'contacted':
      return (
        <Badge variant="info">
          <Mail size={12} /> تم التواصل
        </Badge>
      );
    case 'archived':
      return (
        <Badge variant="neutral">
          <X size={12} /> مؤرشف
        </Badge>
      );
    default:
      return (
        <Badge variant="amber">
          <Clock size={12} /> قيد الانتظار
        </Badge>
      );
  }
}

export function WaitlistTab({
  waitlist,
  inviteCodes,
  metrics,
  codeFilter,
  onCodeFilterChange,
  onStatusChange,
  onDeleteRequest,
  onCopyEmail,
}) {
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [updatingId, setUpdatingId] = useState(null);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return waitlist.filter((item) => {
      const s = (item.status || 'pending').toLowerCase();
      if (statusFilter !== 'all' && s !== statusFilter) return false;

      if (codeFilter === 'none' && item.invite_code_id) return false;
      if (codeFilter === 'has_code' && !item.invite_code_id) return false;
      if (
        codeFilter !== 'all' &&
        codeFilter !== 'none' &&
        codeFilter !== 'has_code' &&
        String(item.invite_code_id) !== String(codeFilter)
      ) {
        return false;
      }

      if (!q) return true;
      return (
        (item.name || '').toLowerCase().includes(q) ||
        (item.email || '').toLowerCase().includes(q) ||
        (item.major || '').toLowerCase().includes(q) ||
        (item.university || '').toLowerCase().includes(q) ||
        String(item.seat_number || '').includes(q) ||
        (item.invite_codes?.name || '').toLowerCase().includes(q) ||
        (item.invite_codes?.code || '').toLowerCase().includes(q)
      );
    });
  }, [waitlist, statusFilter, codeFilter, searchQuery]);

  async function handleStatus(id, nextStatus) {
    setUpdatingId(id);
    await onStatusChange(id, nextStatus);
    setUpdatingId(null);
  }

  return (
    <div className="space-y-4">
      <Card className="p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-60">
            <Search size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-fg-tertiary" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="البحث بالاسم، الإيميل، رقم المقعد، الجامعة، التخصص أو كود الدعوة..."
              className="w-full rounded-xl border border-line bg-canvas py-2.5 pe-9 ps-9 text-sm text-fg placeholder:text-fg-tertiary focus:border-amber focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="مسح البحث"
                onClick={() => setSearchQuery('')}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 rounded-md p-0.5 text-fg-tertiary hover:bg-elevated hover:text-fg cursor-pointer"
              >
                <X size={15} />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 text-xs text-fg-secondary whitespace-nowrap">
              <Sparkles size={13} className="text-amber" /> مصدر التسجيل:
            </span>
            <select
              value={codeFilter}
              onChange={(e) => onCodeFilterChange(e.target.value)}
              aria-label="تصفية حسب مصدر التسجيل"
              className="rounded-xl border border-line bg-canvas px-3 py-2 text-xs text-fg focus:border-amber focus:outline-none cursor-pointer"
            >
              <option value="all">جميع مصادر التسجيل</option>
              <option value="none">تسجيل عادي (بدون كود)</option>
              <option value="has_code">المسجلون عبر الشركاء ({metrics.totalStudentsWithCodes || 0})</option>
              {inviteCodes.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.name} [{c.code}] ({metrics.codeUsageMap?.[c.id] || 0})
                </option>
              ))}
            </select>
            {codeFilter !== 'all' && (
              <Button variant="icon" aria-label="إلغاء تصفية الكود" onClick={() => onCodeFilterChange('all')}>
                <X size={14} />
              </Button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="تصفية حسب الحالة">
          {[
            { key: 'all', label: 'الكل', count: waitlist.length },
            { key: 'pending', label: 'قيد الانتظار', count: metrics.statusCounts.pending || 0 },
            { key: 'approved', label: 'تم القبول', count: metrics.statusCounts.approved || 0 },
            { key: 'activated', label: 'تم التفعيل', count: metrics.statusCounts.activated || 0 },
            { key: 'contacted', label: 'تم التواصل', count: metrics.statusCounts.contacted || 0 },
            { key: 'archived', label: 'مؤرشف', count: metrics.statusCounts.archived || 0 },
          ].map((pill) => (
            <button
              key={pill.key}
              type="button"
              onClick={() => setStatusFilter(pill.key)}
              className={cn(
                'rounded-full border px-3 py-1 text-xs font-semibold transition-colors cursor-pointer',
                statusFilter === pill.key
                  ? 'border-line-amber bg-amber-soft text-amber'
                  : 'border-line bg-elevated/40 text-fg-secondary hover:text-fg'
              )}
            >
              {pill.label} (<span className="tabular-nums">{pill.count}</span>)
            </button>
          ))}
        </div>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Users size={28} />}
          title="لا توجد سجلات مطابقة"
          description="لم يتم العثور على أي نتائج تطابق معايير البحث أو التصفية المحددة."
        />
      ) : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[900px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-line bg-elevated/50 text-xs font-semibold text-fg-secondary">
                <th className="w-20 px-4 py-3 text-right">المقعد</th>
                <th className="px-4 py-3 text-right">الطالب</th>
                <th className="px-4 py-3 text-right">البريد الإلكتروني</th>
                <th className="px-4 py-3 text-right">الجامعة والتخصص</th>
                <th className="px-4 py-3 text-right">كود الدعوة</th>
                <th className="px-4 py-3 text-right">التاريخ</th>
                <th className="px-4 py-3 text-right">الحالة</th>
                <th className="w-44 px-4 py-3 text-center">الإجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-subtle">
              {filtered.map((item) => {
                const currentStatus = (item.status || 'pending').toLowerCase();
                const isActivated = currentStatus === 'activated';

                return (
                  <tr key={item.id} className="hover:bg-elevated/30">
                    <td className="px-4 py-3">
                      <Badge variant="amber" className="font-mono tabular-nums bidi-plaintext" dir="ltr">
                        #{item.seat_number ?? '—'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 font-semibold text-fg">{item.name || 'بدون اسم'}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <span className="max-w-48 truncate text-xs text-fg-secondary bidi-plaintext" dir="ltr" title={item.email}>
                          {item.email}
                        </span>
                        <Button
                          variant="icon"
                          className="h-6 w-6"
                          aria-label="نسخ البريد"
                          onClick={() => onCopyEmail(item.email)}
                        >
                          <Copy size={13} />
                        </Button>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-xs font-semibold text-fg">{item.university || 'غير محدد'}</div>
                      <div className="text-[11px] text-fg-tertiary">{item.major || 'غير محدد'}</div>
                    </td>
                    <td className="px-4 py-3">
                      {item.invite_codes?.code ? (
                        <Badge variant="amber" className="font-mono bidi-plaintext" dir="ltr" title={item.invite_codes.name}>
                          <Sparkles size={11} />
                          {item.invite_codes.code}
                        </Badge>
                      ) : (
                        <span className="text-xs text-fg-tertiary">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-fg-tertiary whitespace-nowrap">
                      {formatDate(item.created_at)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={currentStatus} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-center gap-1.5">
                        {isActivated ? (
                          <select
                            disabled
                            value="activated"
                            aria-label="حساب مفعّل"
                            className="rounded-lg border border-line bg-elevated px-2 py-1 text-xs text-emerald opacity-80"
                          >
                            <option value="activated">تم التفعيل</option>
                          </select>
                        ) : (
                          <select
                            value={currentStatus}
                            disabled={updatingId === item.id}
                            onChange={(e) => handleStatus(item.id, e.target.value)}
                            aria-label="تغيير الحالة"
                            className="rounded-lg border border-line bg-canvas px-2 py-1 text-xs text-fg focus:border-amber focus:outline-none cursor-pointer"
                          >
                            <option value="pending">قيد الانتظار</option>
                            <option value="approved">قبول رسمي</option>
                            <option value="contacted">تم التواصل</option>
                            <option value="archived">أرشفة</option>
                          </select>
                        )}
                        <Button
                          variant="icon"
                          className="h-7 w-7 text-danger hover:bg-danger-soft"
                          aria-label="حذف السجل"
                          onClick={() => onDeleteRequest(item)}
                        >
                          <Trash2 size={14} />
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
