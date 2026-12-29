import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Lock, AlertTriangle, CheckCircle2, Clock } from 'lucide-react';
import { updateUserPassword } from '../api/auth.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useForcedDarkTheme } from '../context/ThemeContext.jsx';
import { MihwarLogo } from '../components/ui/MihwarLogo.jsx';
import { Button } from '../components/ui/Button.jsx';

export default function ResetPasswordPage() {
  useForcedDarkTheme();
  const { user, isLoading, clearRecoveryMode } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [done, setDone] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    if (isSubmitting) return;

    if (password.length < 8) {
      setErrorMessage('كلمة المرور يجب أن تتكون من 8 خانات على الأقل.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage('كلمتا المرور غير متطابقتين.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage('');

    try {
      const { error } = await updateUserPassword(password);
      if (error) {
        setErrorMessage(error.message || 'تعذر تحديث كلمة المرور. يرجى طلب رابط جديد.');
        setPassword('');
        setConfirmPassword('');
        return;
      }

      clearRecoveryMode();
      setDone(true);
      showToast('تم تحديث كلمة المرور بنجاح', 'success');
      setTimeout(() => navigate('/dashboard', { replace: true }), 1200);
    } catch {
      setErrorMessage('حدث خطأ غير متوقع أثناء تحديث كلمة المرور.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-canvas px-4 py-12">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_80%_15%,rgba(245,166,34,0.08),transparent_45%)]" />

      <main className="relative w-full max-w-md rounded-3xl border border-line bg-surface p-7 shadow-[var(--shadow-elevated)] sm:p-8">
        <div className="mb-6 flex flex-col items-center text-center">
          <Link to="/" className="mb-4" aria-label="مِحْوَر">
            <MihwarLogo size={30} />
          </Link>
          <h1 className="text-2xl font-extrabold text-fg">تعيين كلمة مرور جديدة</h1>
          <p className="mt-1.5 text-sm text-fg-secondary">
            اختر كلمة مرور قوية جديدة لحسابك في مِحْوَر.
          </p>
        </div>

        {done ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-emerald/30 bg-emerald-soft p-6 text-center text-emerald">
            <CheckCircle2 size={32} />
            <p className="text-sm font-semibold">تم تحديث كلمة المرور بنجاح! جاري تحويلك...</p>
          </div>
        ) : !isLoading && !user ? (
          <div className="space-y-4 text-center">
            <div className="rounded-xl border border-coral/35 bg-coral-soft p-4 text-xs text-coral leading-relaxed">
              رابط إعادة التعيين غير صالح أو انتهت صلاحيته. يرجى طلب رابط جديد.
            </div>
            <Link to="/forgot-password" className="block">
              <Button variant="primary" size="lg" className="w-full">
                طلب رابط جديد
              </Button>
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {errorMessage && (
              <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-coral/35 bg-coral-soft p-3 text-xs text-coral">
                <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="rp-password" className="block text-xs font-semibold text-fg">
                كلمة المرور الجديدة *
              </label>
              <input
                id="rp-password"
                type="password"
                dir="ltr"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                minLength={8}
                required
                autoComplete="new-password"
                className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-left text-sm text-fg placeholder:text-fg-tertiary focus:border-amber focus:outline-none bidi-plaintext"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="rp-confirm" className="block text-xs font-semibold text-fg">
                تأكيد كلمة المرور *
              </label>
              <input
                id="rp-confirm"
                type="password"
                dir="ltr"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                minLength={8}
                required
                autoComplete="new-password"
                className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-left text-sm text-fg placeholder:text-fg-tertiary focus:border-amber focus:outline-none bidi-plaintext"
              />
            </div>

            <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
              {isSubmitting ? <Clock size={18} /> : <Lock size={18} />}
              <span>{isSubmitting ? 'جاري التحديث...' : 'حفظ كلمة المرور الجديدة'}</span>
            </Button>
          </form>
        )}
      </main>
    </div>
  );
}
