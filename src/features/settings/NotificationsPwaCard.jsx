import { useState, useEffect } from 'react';
import { useMutation } from '@tanstack/react-query';
import {
  Bell,
  BellOff,
  Smartphone,
  Send,
  Save,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { updateStudyPreferences } from '../../api/profile.js';
import {
  savePushSubscription,
  removePushSubscription,
  sendTestPushNotification,
} from '../../api/notifications.js';
import {
  isStandaloneMode,
  isPushSupported,
  subscribeBrowserPush,
  getCurrentPushSubscription,
  unsubscribeBrowserPush,
} from '../../utils/pwa.js';
import { useToast } from '../../context/ToastContext.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';

export function NotificationsPwaCard({ profile, user, refreshAuthProfile }) {
  const { showToast } = useToast();
  const vapidPublicKey = import.meta.env.VITE_VAPID_PUBLIC_KEY || '';
  const pushSupported = isPushSupported();
  const standalone = isStandaloneMode();

  const [notifyExams, setNotifyExams] = useState(profile?.notify_exams !== false);
  const [notifyAssignments, setNotifyAssignments] = useState(profile?.notify_assignments !== false);
  const [notifySessions, setNotifySessions] = useState(profile?.notify_sessions !== false);
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [testBusy, setTestBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    let active = true;
    getCurrentPushSubscription().then((sub) => {
      if (active) setIsSubscribed(Boolean(sub));
    });
    return () => {
      active = false;
    };
  }, []);

  const saveTogglesMut = useMutation({
    mutationFn: () =>
      updateStudyPreferences(user.id, {
        notify_exams: notifyExams,
        notify_assignments: notifyAssignments,
        notify_sessions: notifySessions,
      }),
    onSuccess: async (res) => {
      if (res.error) {
        showToast(res.error.message || 'تعذر حفظ تفضيلات الإشعارات', 'error');
        return;
      }
      await refreshAuthProfile?.();
      showToast('تم حفظ تفضيلات التنبيهات بنجاح', 'success');
    },
  });

  async function handleEnablePush() {
    setStatusMsg('');
    setPushBusy(true);
    try {
      const subJson = await subscribeBrowserPush(vapidPublicKey);
      const { error } = await savePushSubscription(user.id, subJson);
      if (error) throw error;
      setIsSubscribed(true);
      showToast('تم تفعيل إشعارات الدفع لهذا الجهاز بنجاح', 'success');
    } catch (err) {
      setStatusMsg(err.message || 'تعذر تفعيل إشعارات الجهاز.');
    } finally {
      setPushBusy(false);
    }
  }

  async function handleDisablePush() {
    setStatusMsg('');
    setPushBusy(true);
    try {
      const endpoint = await unsubscribeBrowserPush();
      if (endpoint) {
        await removePushSubscription(user.id, endpoint);
      }
      setIsSubscribed(false);
      showToast('تم إيقاف إشعارات الجهاز', 'info');
    } catch (err) {
      setStatusMsg(err.message || 'تعذر إلغاء الاشتراك.');
    } finally {
      setPushBusy(false);
    }
  }

  async function handleSendTest() {
    setStatusMsg('');
    setTestBusy(true);
    const { result, error } = await sendTestPushNotification();
    setTestBusy(false);
    if (error) {
      setStatusMsg(error.message || 'تعذر إرسال الإشعار التجريبي.');
      return;
    }
    if (result?.ok) {
      showToast('تم إرسال الإشعار التجريبي إلى جهازك', 'success');
    } else {
      setStatusMsg(result?.message || 'تعذر إرسال الإشعار التجريبي حالياً.');
    }
  }

  return (
    <Card className="p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-subtle pb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-soft text-amber">
            <Bell size={20} />
          </div>
          <div>
            <h2 className="text-base font-bold text-fg">الإشعارات وتطبيق الجهاز (PWA & Push)</h2>
            <p className="text-xs text-fg-secondary">
              تحكّم في تذكيرات الامتحانات والواجبات والجلسات واشترك في إشعارات المتصفح.
            </p>
          </div>
        </div>
        <Badge variant={standalone ? 'emerald' : 'neutral'} className="gap-1">
          <Smartphone size={12} />
          <span>{standalone ? 'مثبّت كتطبيق' : 'وضع المتصفح'}</span>
        </Badge>
      </div>

      {/* In-app Notification Toggles */}
      <div className="space-y-2.5">
        {[
          {
            key: 'exams',
            label: 'تذكير الامتحانات القادمة',
            desc: 'تنبيه قبل موعد الامتحان بـ 3 أيام.',
            checked: notifyExams,
            onChange: setNotifyExams,
          },
          {
            key: 'assignments',
            label: 'تذكير الواجبات والمشاريع',
            desc: 'تنبيه قبل آخر موعد تسليم بـ يومين.',
            checked: notifyAssignments,
            onChange: setNotifyAssignments,
          },
          {
            key: 'sessions',
            label: 'تذكير جلسات المذاكرة المجدولة',
            desc: 'تنبيه قبل بداية الجلسة المخططة بأقل من ساعة.',
            checked: notifySessions,
            onChange: setNotifySessions,
          },
        ].map((row) => (
          <label
            key={row.key}
            className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-line bg-elevated/40 px-4 py-3 hover:border-line-strong transition-colors"
          >
            <div>
              <div className="text-xs font-bold text-fg">{row.label}</div>
              <div className="text-[11px] text-fg-secondary">{row.desc}</div>
            </div>
            <input
              type="checkbox"
              checked={row.checked}
              onChange={(e) => row.onChange(e.target.checked)}
              className="h-4 w-4 shrink-0 accent-[var(--brand-amber)] cursor-pointer"
            />
          </label>
        ))}

        <div className="flex justify-end pt-1">
          <Button
            size="sm"
            loading={saveTogglesMut.isPending}
            onClick={() => saveTogglesMut.mutate()}
          >
            <Save size={14} />
            <span>حفظ تفضيلات التنبيهات</span>
          </Button>
        </div>
      </div>

      {/* Web Push Subscription */}
      <div className="space-y-3 border-t border-line-subtle pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold text-fg">إشعارات الدفع للخلفية (Web Push)</div>
            <div className="text-[11px] text-fg-secondary">
              تصلك التنبيهات على جهازك حتى عند إغلاق علامة التبويب.
            </div>
          </div>
          {isSubscribed && (
            <Badge variant="emerald" className="gap-1">
              <CheckCircle2 size={12} />
              <span>مفعّل على هذا الجهاز</span>
            </Badge>
          )}
        </div>

        {!pushSupported ? (
          <div className="flex items-start gap-2 rounded-xl border border-line bg-elevated/40 p-3 text-xs text-fg-secondary">
            <AlertTriangle size={15} className="mt-0.5 shrink-0 text-amber" />
            <span>هذا المتصفح لا يدعم Web Push. ثبّت التطبيق على الشاشة الرئيسية (Chrome / Edge / Safari 16.4+) لتفعيله.</span>
          </div>
        ) : !vapidPublicKey ? (
          <div className="flex items-start gap-2 rounded-xl border border-line-amber bg-amber-soft/35 p-3 text-xs text-amber leading-relaxed">
            <AlertTriangle size={15} className="mt-0.5 shrink-0" />
            <span>
              مركز الإشعارات الداخلي يعمل بالكامل الآن. لتفعيل إشعارات الخلفية (Web Push)، أضف مفتاح{' '}
              <span className="font-mono font-bold bidi-plaintext" dir="ltr">VITE_VAPID_PUBLIC_KEY</span>{' '}
              في إعدادات البيئة ومفاتيح VAPID في أسرار Supabase.
            </span>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            {isSubscribed ? (
              <>
                <Button
                  size="sm"
                  variant="secondary"
                  loading={testBusy}
                  onClick={handleSendTest}
                >
                  <Send size={14} />
                  <span>إرسال إشعار تجريبي</span>
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  loading={pushBusy}
                  onClick={handleDisablePush}
                >
                  <BellOff size={14} />
                  <span>إيقاف الإشعارات</span>
                </Button>
              </>
            ) : (
              <Button size="sm" loading={pushBusy} onClick={handleEnablePush}>
                <Bell size={14} />
                <span>تفعيل إشعارات هذا الجهاز</span>
              </Button>
            )}
          </div>
        )}

        {statusMsg && <p className="text-xs text-danger">{statusMsg}</p>}
      </div>
    </Card>
  );
}
