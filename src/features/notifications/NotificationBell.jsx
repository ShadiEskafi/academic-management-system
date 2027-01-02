import { useState, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  CheckCheck,
  Trash2,
  CalendarClock,
  AlertTriangle,
  ClipboardList,
  Info,
  Settings,
} from 'lucide-react';
import {
  syncAndFetchNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  deleteNotification,
} from '../../api/notifications.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { queryKeys } from '../../lib/queryClient.js';
import { cn } from '../../utils/cn.js';

function getKindMeta(kind) {
  switch (kind) {
    case 'exam_soon':
      return { icon: AlertTriangle, cls: 'bg-coral-soft text-coral' };
    case 'assignment_due':
      return { icon: ClipboardList, cls: 'bg-amber-soft text-amber' };
    case 'session_reminder':
      return { icon: CalendarClock, cls: 'bg-emerald-soft text-emerald' };
    default:
      return { icon: Info, cls: 'bg-elevated text-fg-secondary' };
  }
}

function formatRelativeAr(iso) {
  if (!iso) return '';
  const diffMin = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
  if (diffMin < 1) return 'الآن';
  if (diffMin < 60) return `منذ ${diffMin} د`;
  const diffHrs = Math.floor(diffMin / 60);
  if (diffHrs < 24) return `منذ ${diffHrs} س`;
  const diffDays = Math.floor(diffHrs / 24);
  return `منذ ${diffDays} ي`;
}

function isSafeInternalPath(path) {
  return typeof path === 'string' && path.startsWith('/') && !path.startsWith('//');
}

export function NotificationBell() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  const { data: notifications = [], isFetching } = useQuery({
    queryKey: queryKeys.notifications(user?.id),
    queryFn: async () => {
      const res = await syncAndFetchNotifications();
      if (res.error) throw res.error;
      return res.notifications;
    },
    enabled: Boolean(user?.id),
    staleTime: 60_000,
    refetchInterval: 5 * 60_000,
  });

  useEffect(() => {
    if (!open) return;
    const onOutside = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const onEsc = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, [open]);

  const invalidate = () => qc.invalidateQueries({ queryKey: queryKeys.notifications(user?.id) });

  const markOneMut = useMutation({
    mutationFn: (id) => markNotificationRead(id),
    onSuccess: invalidate,
  });

  const markAllMut = useMutation({
    mutationFn: () => markAllNotificationsRead(user?.id),
    onSuccess: invalidate,
  });

  const deleteMut = useMutation({
    mutationFn: (id) => deleteNotification(id),
    onSuccess: invalidate,
  });

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  function handleItemClick(item) {
    if (!item.is_read) {
      markOneMut.mutate(item.id);
    }
    setOpen(false);
    if (isSafeInternalPath(item.action_url)) {
      navigate(item.action_url);
    }
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="مركز الإشعارات"
        aria-expanded={open}
        title="الإشعارات"
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-surface text-fg-secondary hover:bg-elevated hover:text-fg transition-colors cursor-pointer"
      >
        <Bell size={16} />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -end-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-coral px-1 text-[10px] font-bold text-white tabular-nums">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="الإشعارات"
          className="fixed inset-x-3 top-[4.25rem] z-50 rounded-2xl border border-line bg-surface shadow-[var(--shadow-elevated)] sm:absolute sm:inset-x-auto sm:end-0 sm:top-11 sm:w-96 overflow-hidden"
        >
          <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3 bg-elevated/40">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-fg">الإشعارات</span>
              {unreadCount > 0 && (
                <span className="rounded-full bg-coral-soft px-2 py-0.5 text-[10px] font-bold text-coral tabular-nums">
                  {unreadCount} غير مقروء
                </span>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => markAllMut.mutate()}
                disabled={markAllMut.isPending}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber hover:underline cursor-pointer"
              >
                <CheckCheck size={13} />
                <span>قراءة الكل</span>
              </button>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-line-subtle">
            {notifications.length === 0 ? (
              <div className="p-8 text-center space-y-1.5">
                <Bell size={24} className="mx-auto text-fg-tertiary opacity-60" />
                <p className="text-xs font-semibold text-fg-secondary">
                  {isFetching ? 'جاري فحص المواعيد القادمة...' : 'لا توجد إشعارات جديدة حالياً'}
                </p>
                <p className="text-[11px] text-fg-tertiary">
                  ستظهر هنا تذكيرات الامتحانات والتسليمات وجلسات المذاكرة.
                </p>
              </div>
            ) : (
              notifications.map((item) => {
                const { icon: Icon, cls } = getKindMeta(item.kind);
                return (
                  <div
                    key={item.id}
                    className={cn(
                      'flex items-start gap-2.5 px-4 py-3 transition-colors hover:bg-elevated/40',
                      !item.is_read && 'bg-amber-soft/20'
                    )}
                  >
                    <div className={cn('mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl', cls)}>
                      <Icon size={15} />
                    </div>

                    <button
                      type="button"
                      onClick={() => handleItemClick(item)}
                      className="min-w-0 flex-1 text-start cursor-pointer"
                    >
                      <div className="flex items-center gap-1.5">
                        {!item.is_read && (
                          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber" />
                        )}
                        <span className="truncate text-xs font-bold text-fg">{item.title}</span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-fg-secondary leading-relaxed">
                        {item.body}
                      </p>
                      <span className="mt-1 block text-[10px] text-fg-tertiary tabular-nums">
                        {formatRelativeAr(item.created_at)}
                      </span>
                    </button>

                    <button
                      type="button"
                      aria-label="حذف الإشعار"
                      onClick={() => deleteMut.mutate(item.id)}
                      className="rounded-lg p-1 text-fg-tertiary hover:bg-danger-soft hover:text-danger transition-colors cursor-pointer"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                );
              })
            )}
          </div>

          <div className="border-t border-line px-4 py-2.5 bg-elevated/30 flex justify-between items-center">
            <Link
              to="/settings"
              onClick={() => setOpen(false)}
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-fg-secondary hover:text-amber transition-colors"
            >
              <Settings size={13} />
              <span>إعدادات الإشعارات والتطبيق</span>
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
