import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import {
  Settings,
  User,
  Sliders,
  Lock,
  Sun,
  Moon,
  Save,
  CheckCircle2,
  ShieldCheck,
} from 'lucide-react';
import { updateProfileInfo, updateStudyPreferences, changeAccountPassword } from '../api/profile.js';
import { GRADING_SCALES } from '../utils/gpa.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { Card } from '../components/ui/Card.jsx';
import { Badge } from '../components/ui/Badge.jsx';
import { Button } from '../components/ui/Button.jsx';
import { NotificationsPwaCard } from '../features/settings/NotificationsPwaCard.jsx';
import { cn } from '../utils/cn.js';

function ProfileInfoForm({ profile, user, refreshAuthProfile }) {
  const { showToast } = useToast();
  const [fullName, setFullName] = useState(profile?.full_name || '');
  const [university, setUniversity] = useState(profile?.university || '');
  const [major, setMajor] = useState(profile?.major || '');
  const [errorMsg, setErrorMsg] = useState('');

  const saveMut = useMutation({
    mutationFn: () => updateProfileInfo(user.id, { fullName, major, university }),
    onSuccess: async (res) => {
      if (res.error) {
        setErrorMsg(res.error.message || 'تعذر تحديث البيانات الشخصية.');
        return;
      }
      setErrorMsg('');
      await refreshAuthProfile?.();
      showToast('تم حفظ بيانات ملفك الشخصي بنجاح', 'success');
    },
  });

  const roleLabel =
    profile?.role === 'admin' ? 'مدير النظام' : profile?.role === 'moderator' ? 'مشرف' : 'طالب';

  return (
    <Card className="p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-subtle pb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-soft text-amber">
            <User size={20} />
          </div>
          <div>
            <h2 className="text-base font-bold text-fg">المعلومات الشخصية والأكاديمية</h2>
            <p className="text-xs text-fg-secondary">تُستخدم لتخصيص تجربتك الأكاديمية داخل مِحْوَر.</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {profile?.seat_number && (
            <Badge variant="amber" className="tabular-nums bidi-plaintext" dir="ltr">
              #{String(profile.seat_number).padStart(3, '0')}
            </Badge>
          )}
          <Badge variant={profile?.role === 'admin' ? 'emerald' : 'neutral'}>{roleLabel}</Badge>
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          saveMut.mutate();
        }}
        className="space-y-4"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="set-name" className="block text-xs font-semibold text-fg">
              الاسم الكامل *
            </label>
            <input
              id="set-name"
              type="text"
              maxLength={80}
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-sm text-fg focus:border-amber focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="set-email" className="block text-xs font-semibold text-fg">
              البريد الإلكتروني (للقراءة فقط)
            </label>
            <input
              id="set-email"
              type="email"
              dir="ltr"
              disabled
              value={user?.email || ''}
              className="w-full rounded-xl border border-line bg-elevated/60 px-3.5 py-2.5 text-left text-sm text-fg-tertiary bidi-plaintext cursor-not-allowed"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="set-uni" className="block text-xs font-semibold text-fg">
              الجامعة
            </label>
            <input
              id="set-uni"
              type="text"
              maxLength={100}
              value={university}
              onChange={(e) => setUniversity(e.target.value)}
              placeholder="مثال: الجامعة الإسلامية"
              className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-sm text-fg placeholder:text-fg-tertiary focus:border-amber focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="set-major" className="block text-xs font-semibold text-fg">
              التخصص الجامعي
            </label>
            <input
              id="set-major"
              type="text"
              maxLength={100}
              value={major}
              onChange={(e) => setMajor(e.target.value)}
              placeholder="مثال: هندسة برمجيات"
              className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-sm text-fg placeholder:text-fg-tertiary focus:border-amber focus:outline-none"
            />
          </div>
        </div>

        {errorMsg && <p className="text-xs text-danger">{errorMsg}</p>}

        <div className="flex justify-end">
          <Button type="submit" loading={saveMut.isPending}>
            <Save size={15} />
            <span>حفظ المعلومات</span>
          </Button>
        </div>
      </form>
    </Card>
  );
}

function StudyPreferencesForm({ profile, user, refreshAuthProfile }) {
  const { showToast } = useToast();
  const { effectiveTheme, setTheme } = useTheme();

  const [sessionMins, setSessionMins] = useState(profile?.default_session_minutes || 45);
  const [breakMins, setBreakMins] = useState(profile?.break_minutes || 15);
  const [dailyCap, setDailyCap] = useState(profile?.daily_course_cap || 2);
  const [gradingScale, setGradingScale] = useState(
    GRADING_SCALES[profile?.grading_scale] ? profile.grading_scale : 'percentage'
  );
  const [priorGpa, setPriorGpa] = useState(
    profile?.prior_gpa !== null && profile?.prior_gpa !== undefined ? String(profile.prior_gpa) : ''
  );
  const [priorCredits, setPriorCredits] = useState(String(profile?.prior_credits ?? 0));
  const [errorMsg, setErrorMsg] = useState('');

  const scaleMax = GRADING_SCALES[gradingScale]?.max ?? 100;

  const saveMut = useMutation({
    mutationFn: () =>
      updateStudyPreferences(user.id, {
        default_session_minutes: Number(sessionMins),
        break_minutes: Number(breakMins),
        daily_course_cap: Number(dailyCap),
        grading_scale: gradingScale,
        prior_gpa: priorGpa === '' ? null : Number(priorGpa),
        prior_credits: Number(priorCredits) || 0,
      }),
    onSuccess: async (res) => {
      if (res.error) {
        setErrorMsg(res.error.message || 'تعذر حفظ التفضيلات.');
        return;
      }
      setErrorMsg('');
      await refreshAuthProfile?.();
      showToast('تم حفظ تفضيلات المذاكرة والجدولة', 'success');
    },
  });

  return (
    <Card className="p-5 sm:p-6 space-y-5">
      <div className="flex items-center gap-2.5 border-b border-line-subtle pb-4">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-soft text-amber">
          <Sliders size={20} />
        </div>
        <div>
          <h2 className="text-base font-bold text-fg">تفضيلات المذاكرة والجدولة والمظهر</h2>
          <p className="text-xs text-fg-secondary">
            تُطبَّق تلقائياً على مؤقت التركيز ومحرك الجدولة الأسبوعي ومحاكي المعدل.
          </p>
        </div>
      </div>

      {/* Theme Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-elevated/40 p-3.5">
        <span className="text-xs font-bold text-fg">مظهر الواجهة</span>
        <div className="inline-flex rounded-xl border border-line bg-canvas p-1">
          <button
            type="button"
            onClick={() => setTheme('dark')}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
              effectiveTheme === 'dark' ? 'bg-amber text-canvas' : 'text-fg-secondary hover:text-fg'
            )}
          >
            <Moon size={14} />
            <span>داكن</span>
          </button>
          <button
            type="button"
            onClick={() => setTheme('light')}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
              effectiveTheme === 'light' ? 'bg-amber text-canvas' : 'text-fg-secondary hover:text-fg'
            )}
          >
            <Sun size={14} />
            <span>فاتح</span>
          </button>
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          saveMut.mutate();
        }}
        className="space-y-4"
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <label htmlFor="pref-session" className="block text-xs font-semibold text-fg">
              مدة الجلسة الافتراضية
            </label>
            <select
              id="pref-session"
              value={sessionMins}
              onChange={(e) => setSessionMins(Number(e.target.value))}
              className="w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-sm text-fg focus:border-amber focus:outline-none"
            >
              <option value={25}>25 دقيقة (بومودورو)</option>
              <option value={45}>45 دقيقة (قياسية)</option>
              <option value={60}>60 دقيقة (ساعة كاملة)</option>
              <option value={90}>90 دقيقة (تركيز معمّق)</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="pref-break" className="block text-xs font-semibold text-fg">
              مدة الاستراحة بين الجلسات
            </label>
            <select
              id="pref-break"
              value={breakMins}
              onChange={(e) => setBreakMins(Number(e.target.value))}
              className="w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-sm text-fg focus:border-amber focus:outline-none"
            >
              <option value={5}>5 دقائق</option>
              <option value={10}>10 دقائق</option>
              <option value={15}>15 دقيقة</option>
              <option value={20}>20 دقيقة</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="pref-cap" className="block text-xs font-semibold text-fg">
              أقصى جلسات للمساق يومياً
            </label>
            <select
              id="pref-cap"
              value={dailyCap}
              onChange={(e) => setDailyCap(Number(e.target.value))}
              className="w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-sm text-fg focus:border-amber focus:outline-none"
            >
              <option value={1}>جلسة واحدة (1)</option>
              <option value={2}>جلستان (2)</option>
              <option value={3}>3 جلسات</option>
              <option value={4}>4 جلسات</option>
            </select>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3 border-t border-line-subtle pt-4">
          <div className="space-y-1.5">
            <label htmlFor="pref-scale" className="block text-xs font-semibold text-fg">
              نظام المعدل الافتراضي
            </label>
            <select
              id="pref-scale"
              value={gradingScale}
              onChange={(e) => setGradingScale(e.target.value)}
              className="w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-sm text-fg focus:border-amber focus:outline-none"
            >
              <option value="percentage">النظام المئوي (0-100%)</option>
              <option value="gpa_4">نظام 4.0</option>
              <option value="gpa_5">نظام 5.0</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="pref-prior-gpa" className="block text-xs font-semibold text-fg">
              المعدل التراكمي السابق
            </label>
            <input
              id="pref-prior-gpa"
              type="number"
              min={0}
              max={scaleMax}
              step={0.01}
              dir="ltr"
              value={priorGpa}
              onChange={(e) => setPriorGpa(e.target.value)}
              placeholder={`0 - ${scaleMax}`}
              className="w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-sm text-fg tabular-nums bidi-plaintext focus:border-amber focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="pref-prior-ch" className="block text-xs font-semibold text-fg">
              الساعات المنجزة سابقاً
            </label>
            <input
              id="pref-prior-ch"
              type="number"
              min={0}
              max={400}
              step={1}
              dir="ltr"
              value={priorCredits}
              onChange={(e) => setPriorCredits(e.target.value)}
              className="w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-sm text-fg tabular-nums bidi-plaintext focus:border-amber focus:outline-none"
            />
          </div>
        </div>

        {errorMsg && <p className="text-xs text-danger">{errorMsg}</p>}

        <div className="flex justify-end">
          <Button type="submit" loading={saveMut.isPending}>
            <Save size={15} />
            <span>حفظ التفضيلات</span>
          </Button>
        </div>
      </form>
    </Card>
  );
}

function ChangePasswordCard({ userEmail }) {
  const { showToast } = useToast();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [doneMsg, setDoneMsg] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setErrorMsg('');
    setDoneMsg('');

    if (!currentPassword || !newPassword || !confirmPassword) {
      setErrorMsg('يرجى تعبئة جميع الحقول المطلوبة.');
      return;
    }
    if (newPassword.length < 8) {
      setErrorMsg('كلمة المرور الجديدة يجب أن تتكون من 8 خانات على الأقل.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('كلمتا المرور الجديدتان غير متطابقتين.');
      return;
    }

    setSaving(true);
    const { error } = await changeAccountPassword({
      email: userEmail,
      currentPassword,
      newPassword,
    });
    setSaving(false);

    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');

    if (error) {
      setErrorMsg(error.message || 'تعذر تغيير كلمة المرور.');
      return;
    }
    setDoneMsg('تم تغيير كلمة المرور بنجاح.');
    showToast('تم تحديث كلمة المرور بنجاح', 'success');
  }

  return (
    <Card className="p-5 sm:p-6 space-y-5">
      <div className="flex items-center gap-2.5 border-b border-line-subtle pb-4">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-soft text-amber">
          <Lock size={20} />
        </div>
        <div>
          <h2 className="text-base font-bold text-fg">الأمان وتغيير كلمة المرور</h2>
          <p className="text-xs text-fg-secondary">نتحقق من كلمة مرورك الحالية قبل حفظ الكلمة الجديدة.</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <label htmlFor="pw-curr" className="block text-xs font-semibold text-fg">
              كلمة المرور الحالية *
            </label>
            <input
              id="pw-curr"
              type="password"
              dir="ltr"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-left text-sm text-fg bidi-plaintext focus:border-amber focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="pw-new" className="block text-xs font-semibold text-fg">
              كلمة المرور الجديدة *
            </label>
            <input
              id="pw-new"
              type="password"
              dir="ltr"
              autoComplete="new-password"
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="8 خانات على الأقل"
              className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-left text-sm text-fg bidi-plaintext focus:border-amber focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="pw-confirm" className="block text-xs font-semibold text-fg">
              تأكيد كلمة المرور الجديدة *
            </label>
            <input
              id="pw-confirm"
              type="password"
              dir="ltr"
              autoComplete="new-password"
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-left text-sm text-fg bidi-plaintext focus:border-amber focus:outline-none"
            />
          </div>
        </div>

        {errorMsg && <p className="text-xs text-danger">{errorMsg}</p>}
        {doneMsg && (
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald">
            <CheckCircle2 size={14} />
            <span>{doneMsg}</span>
          </p>
        )}

        <div className="flex justify-end">
          <Button type="submit" variant="secondary" loading={saving}>
            <ShieldCheck size={15} />
            <span>تحديث كلمة المرور</span>
          </Button>
        </div>
      </form>
    </Card>
  );
}

export default function SettingsPage() {
  const { user, profile, refreshAuthProfile } = useAuth();

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 px-4 py-6 sm:px-6">
      <header>
        <h1 className="flex items-center gap-2.5 text-2xl font-extrabold text-fg">
          <Settings size={25} className="text-amber" />
          <span>الملف الشخصي والإعدادات</span>
        </h1>
        <p className="mt-1 text-sm text-fg-secondary">
          إدارة بياناتك الجامعية، تفضيلات المذاكرة والجدولة، وأمان الحساب.
        </p>
      </header>

      <ProfileInfoForm
        key={`info-${profile?.id || user?.id}-${profile?.full_name || ''}`}
        profile={profile}
        user={user}
        refreshAuthProfile={refreshAuthProfile}
      />

      <StudyPreferencesForm
        key={`prefs-${profile?.id || user?.id}-${profile?.default_session_minutes || 45}-${profile?.grading_scale || 'percentage'}`}
        profile={profile}
        user={user}
        refreshAuthProfile={refreshAuthProfile}
      />

      <NotificationsPwaCard
        key={`notif-${profile?.id || user?.id}-${String(profile?.notify_exams)}-${String(profile?.notify_assignments)}-${String(profile?.notify_sessions)}`}
        profile={profile}
        user={user}
        refreshAuthProfile={refreshAuthProfile}
      />

      <ChangePasswordCard userEmail={user?.email || ''} />
    </div>
  );
}
