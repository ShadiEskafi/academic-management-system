import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ShieldCheck, AlertTriangle, Clock, ArrowRight } from 'lucide-react';
import { signIn } from '../api/auth.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useForcedDarkTheme } from '../context/ThemeContext.jsx';
import { MihwarLogo } from '../components/ui/MihwarLogo.jsx';
import { Button } from '../components/ui/Button.jsx';
import { sanitizeInput } from '../utils/sanitize.js';
import { WaitlistModal } from '../features/waitlist/WaitlistModal.jsx';
import { ActivationModal } from '../features/waitlist/ActivationModal.jsx';

export default function LoginPage() {
  useForcedDarkTheme();
  const { user, isLoading, isAdmin, isOnboarded } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [waitlistOpen, setWaitlistOpen] = useState(false);
  const [activationOpen, setActivationOpen] = useState(false);
  const [modalEmail, setModalEmail] = useState('');

  if (!isLoading && user) {
    if (isAdmin) return <Navigate to="/admin" replace />;
    return <Navigate to={isOnboarded ? '/dashboard' : '/onboarding'} replace />;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (isSubmitting) return;

    const cleanEmail = sanitizeInput(email).toLowerCase();
    if (!cleanEmail || !password) {
      setErrorMessage('يرجى إدخال البريد الإلكتروني وكلمة المرور.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage('');

    try {
      const { error } = await signIn(cleanEmail, password);
      if (error) {
        setErrorMessage('البريد الإلكتروني أو كلمة المرور غير صحيحة. تأكد من صحة بياناتك.');
        setPassword('');
        return;
      }
      navigate('/dashboard', { replace: true });
    } catch {
      setErrorMessage('البريد الإلكتروني أو كلمة المرور غير صحيحة. تأكد من صحة بياناتك.');
      setPassword('');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-canvas px-4 py-12">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_80%_15%,rgba(245,166,34,0.08),transparent_45%),radial-gradient(circle_at_20%_85%,rgba(16,185,129,0.05),transparent_45%)]" />

      <main className="relative w-full max-w-md rounded-3xl border border-line bg-surface p-7 shadow-[var(--shadow-elevated)] sm:p-8">
        <div className="mb-6 flex flex-col items-center text-center">
          <Link to="/" className="mb-4" aria-label="العودة لصفحة مِحْوَر الرئيسية">
            <MihwarLogo size={30} />
          </Link>

          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-line-amber bg-amber-soft px-3 py-1 text-[11px] font-bold tracking-wider text-amber bidi-plaintext" dir="ltr">
            <span className="h-1.5 w-1.5 rounded-full bg-amber mihwar-live-dot" />
            <span>CLOSED BETA • EARLY ACCESS</span>
          </div>

          <h1 className="text-2xl font-extrabold text-fg">تسجيل الدخول</h1>
          <p className="mt-1.5 text-sm text-fg-secondary">
            الوصول مقتصر حالياً على طلبة الجامعات المسجلين في الدفعة الأولى.
          </p>
        </div>

        {errorMessage && (
          <div role="alert" className="mb-4 flex items-start gap-2.5 rounded-xl border border-coral/35 bg-coral-soft p-3 text-xs text-coral leading-relaxed">
            <AlertTriangle size={16} className="mt-0.5 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <label htmlFor="login-email" className="block text-xs font-semibold text-fg">
              البريد الإلكتروني *
            </label>
            <input
              id="login-email"
              type="email"
              dir="ltr"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@university.edu"
              maxLength={254}
              required
              autoComplete="email"
              className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-left text-sm text-fg placeholder:text-fg-tertiary focus:border-amber focus:outline-none bidi-plaintext"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="login-password" className="block text-xs font-semibold text-fg">
                كلمة المرور *
              </label>
              <Link to="/forgot-password" className="text-xs font-medium text-amber hover:underline">
                نسيت كلمة المرور؟
              </Link>
            </div>
            <input
              id="login-password"
              type="password"
              dir="ltr"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
              autoComplete="current-password"
              className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-left text-sm text-fg placeholder:text-fg-tertiary focus:border-amber focus:outline-none bidi-plaintext"
            />
          </div>

          <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
            {isSubmitting ? <Clock size={18} /> : <ShieldCheck size={18} />}
            <span>{isSubmitting ? 'جاري التحقق والدخول...' : 'تسجيل الدخول للنظام'}</span>
          </Button>
        </form>

        <div className="mt-6 space-y-2 border-t border-line-subtle pt-5 text-center text-xs text-fg-secondary">
          <div>
            تم اعتماد تذكرتك بالدفعة الأولى؟{' '}
            <button
              type="button"
              onClick={() => {
                setModalEmail(email);
                setActivationOpen(true);
              }}
              className="font-semibold text-amber hover:underline cursor-pointer"
            >
              فعّل مقعدك الآن
            </button>
          </div>
          <div>
            لم تسجل في قائمة الانتظار بعد؟{' '}
            <button
              type="button"
              onClick={() => {
                setModalEmail(email);
                setWaitlistOpen(true);
              }}
              className="font-semibold text-amber hover:underline cursor-pointer"
            >
              احجز مقعدك
            </button>
          </div>
          <Link
            to="/"
            className="mt-3 inline-flex items-center gap-1.5 text-fg-tertiary hover:text-fg transition-colors"
          >
            <ArrowRight size={14} />
            <span>العودة لصفحة الهبوط</span>
          </Link>
        </div>
      </main>

      <WaitlistModal
        open={waitlistOpen}
        onOpenChange={setWaitlistOpen}
        initialEmail={modalEmail}
        onSwitchToActivation={(eVal) => {
          setModalEmail(eVal);
          setActivationOpen(true);
        }}
        onSwitchToLogin={() => setWaitlistOpen(false)}
      />

      <ActivationModal
        open={activationOpen}
        onOpenChange={setActivationOpen}
        initialEmail={modalEmail}
        onSwitchToWaitlist={(eVal) => {
          setModalEmail(eVal);
          setWaitlistOpen(true);
        }}
        onSwitchToLogin={(dest) => {
          if (dest === '/dashboard') navigate('/dashboard', { replace: true });
        }}
      />
    </div>
  );
}
