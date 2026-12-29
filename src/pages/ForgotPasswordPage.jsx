import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, ArrowRight, CheckCircle2, AlertTriangle, Clock } from 'lucide-react';
import { requestPasswordReset } from '../api/auth.js';
import { useForcedDarkTheme } from '../context/ThemeContext.jsx';
import { MihwarLogo } from '../components/ui/MihwarLogo.jsx';
import { Button } from '../components/ui/Button.jsx';
import { sanitizeInput, isValidEmail } from '../utils/sanitize.js';

export default function ForgotPasswordPage() {
  useForcedDarkTheme();
  const [email, setEmail] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    if (isSubmitting) return;

    const cleanEmail = sanitizeInput(email).toLowerCase();
    if (!isValidEmail(cleanEmail)) {
      setErrorMessage('يرجى إدخال عنوان بريد إلكتروني صحيح.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage('');

    try {
      const { error } = await requestPasswordReset(cleanEmail);
      if (error) {
        setErrorMessage('تعذر إرسال رابط الاستعادة حالياً. يرجى المحاولة بعد قليل.');
        return;
      }
      setSent(true);
    } catch {
      setErrorMessage('تعذر الاتصال بالخادم. يرجى المحاولة لاحقاً.');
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
          <h1 className="text-2xl font-extrabold text-fg">استعادة كلمة المرور</h1>
          <p className="mt-1.5 text-sm text-fg-secondary">
            أدخل بريدك الإلكتروني المسجّل وسنرسل لك رابطاً آمناً لإعادة تعيين كلمة المرور.
          </p>
        </div>

        {sent ? (
          <div className="space-y-5 text-center">
            <div className="flex flex-col items-center gap-2 rounded-2xl border border-emerald/30 bg-emerald-soft p-5 text-emerald">
              <CheckCircle2 size={30} />
              <p className="text-sm font-semibold leading-relaxed">
                إذا كان البريد الإلكتروني مسجلاً لدينا، فقد تم إرسال رابط إعادة تعيين كلمة المرور. تحقق من صندوق الوارد أو الرسائل غير المرغوبة.
              </p>
            </div>
            <Link to="/login" className="block">
              <Button variant="primary" size="lg" className="w-full">
                العودة لتسجيل الدخول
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
              <label htmlFor="fp-email" className="block text-xs font-semibold text-fg">
                البريد الإلكتروني *
              </label>
              <input
                id="fp-email"
                type="email"
                dir="ltr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@university.edu"
                required
                autoComplete="email"
                className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-left text-sm text-fg placeholder:text-fg-tertiary focus:border-amber focus:outline-none bidi-plaintext"
              />
            </div>

            <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
              {isSubmitting ? <Clock size={18} /> : <Mail size={18} />}
              <span>{isSubmitting ? 'جاري إرسال الرابط...' : 'إرسال رابط إعادة التعيين'}</span>
            </Button>

            <div className="pt-2 text-center">
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 text-xs text-fg-tertiary hover:text-fg transition-colors"
              >
                <ArrowRight size={14} />
                <span>العودة لتسجيل الدخول</span>
              </Link>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}
