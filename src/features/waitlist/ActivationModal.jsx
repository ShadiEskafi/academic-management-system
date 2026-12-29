import { useState } from 'react';
import { ShieldCheck, AlertTriangle, CheckCircle2, Clock } from 'lucide-react';
import { Modal } from '../../components/ui/Modal.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { signUp } from '../../api/auth.js';
import { sanitizeInput, isValidEmail } from '../../utils/sanitize.js';

export function ActivationModal({
  open,
  onOpenChange,
  initialEmail = '',
  onSwitchToWaitlist,
  onSwitchToLogin,
}) {
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [banner, setBanner] = useState(null); // { type: 'error' | 'already' | 'confirm', text: string }
  const [prevOpen, setPrevOpen] = useState(open);

  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      setBanner(null);
      setPassword('');
      setConfirmPassword('');
      if (initialEmail) setEmail(initialEmail);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (isSubmitting) return;

    const cleanEmail = sanitizeInput(email).toLowerCase();

    if (!cleanEmail || !password || !confirmPassword) {
      setBanner({ type: 'error', text: 'يرجى إكمال جميع الحقول المطلوبة للمتابعة.' });
      return;
    }
    if (!isValidEmail(cleanEmail)) {
      setBanner({ type: 'error', text: 'يرجى إدخال عنوان بريد إلكتروني صحيح.' });
      return;
    }
    if (password.length < 8) {
      setBanner({ type: 'error', text: 'كلمة المرور يجب أن تتكون من 8 خانات على الأقل.' });
      return;
    }
    if (password !== confirmPassword) {
      setBanner({ type: 'error', text: 'كلمتا المرور غير متطابقتين. يرجى إعادة التأكد.' });
      return;
    }

    setIsSubmitting(true);
    setBanner(null);

    try {
      const { session, error } = await signUp(cleanEmail, password);

      if (error) {
        const msg = (error.message || '').toLowerCase();
        if (
          msg.includes('already registered') ||
          msg.includes('user_already_exists') ||
          msg.includes('already exists') ||
          msg.includes('user already')
        ) {
          setBanner({
            type: 'already',
            text: 'هذا الحساب مفعّل مسبقاً. يمكنك تسجيل الدخول مباشرة إلى حسابك.',
          });
        } else if (msg.includes('password') && msg.includes('short')) {
          setBanner({ type: 'error', text: 'كلمة المرور يجب أن تتكون من 8 أحرف على الأقل.' });
        } else {
          setBanner({
            type: 'error',
            text: 'عذراً، هذا البريد غير مدرج ضمن مقاعد الدفعة الأولى المعتمدة. تأكد من إدخال نفس البريد الذي حجزت به التذكرة.',
          });
        }
        setPassword('');
        setConfirmPassword('');
        return;
      }

      if (!session) {
        setBanner({
          type: 'confirm',
          text: 'تم تفعيل حسابك بنجاح! يرجى التحقق من بريدك الإلكتروني لتأكيد الحساب ثم تسجيل الدخول.',
        });
        setPassword('');
        setConfirmPassword('');
        return;
      }

      onOpenChange(false);
      onSwitchToLogin?.('/dashboard');
    } catch {
      setBanner({
        type: 'error',
        text: 'تعذر تفعيل الحساب حالياً. تأكد من إدخال نفس البريد المعتمد وحاول مرة أخرى.',
      });
      setPassword('');
      setConfirmPassword('');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      maxWidth="max-w-lg"
      title="تفعيل مقعدك في التجربة الأولى"
      description="إذا كان مقعدك معتمداً، عيّن كلمة المرور الخاصة بحسابك للدخول إلى النظام الأكاديمي مباشرة."
    >
      <div className="space-y-4">
        <div className="inline-flex items-center gap-2 rounded-full border border-line-amber bg-amber-soft px-3 py-1 text-[11px] font-bold tracking-wider text-amber bidi-plaintext" dir="ltr">
          <span className="h-1.5 w-1.5 rounded-full bg-amber mihwar-live-dot" />
          <span>MIHWAR • ACCOUNT ACTIVATION</span>
        </div>

        {banner && (
          <div
            role="alert"
            className={
              banner.type === 'confirm'
                ? 'flex items-start gap-2.5 rounded-xl border border-emerald/35 bg-emerald-soft p-3 text-xs text-emerald leading-relaxed'
                : 'flex items-start gap-2.5 rounded-xl border border-coral/35 bg-coral-soft p-3 text-xs text-coral leading-relaxed'
            }
          >
            {banner.type === 'confirm' ? (
              <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
            ) : (
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />
            )}
            <div className="space-y-1.5">
              <div>{banner.text}</div>
              {(banner.type === 'already' || banner.type === 'confirm') && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenChange(false);
                    onSwitchToLogin?.('/login');
                  }}
                  className="font-bold underline cursor-pointer"
                >
                  تسجيل الدخول إلى حسابك الآن
                </button>
              )}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <label htmlFor="act-email" className="block text-xs font-semibold text-fg">
              البريد الإلكتروني المعتمد *
            </label>
            <input
              id="act-email"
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
            <label htmlFor="act-password" className="block text-xs font-semibold text-fg">
              كلمة المرور الجديدة *
            </label>
            <input
              id="act-password"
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
            <p className="text-[11px] text-fg-tertiary">الحد الأدنى 8 خانات تتضمن حروفاً وأرقاماً.</p>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="act-confirm" className="block text-xs font-semibold text-fg">
              تأكيد كلمة المرور *
            </label>
            <input
              id="act-confirm"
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
            {isSubmitting ? <Clock size={18} /> : <ShieldCheck size={18} />}
            <span>{isSubmitting ? 'جاري التحقق وتفعيل الحساب...' : 'تأكيد كلمة المرور وتفعيل الحساب'}</span>
          </Button>

          <div className="space-y-1.5 pt-2 text-center text-xs text-fg-secondary">
            <div>
              لديك حساب مفعّل بالفعل؟{' '}
              <button
                type="button"
                onClick={() => {
                  onOpenChange(false);
                  onSwitchToLogin?.('/login');
                }}
                className="font-semibold text-amber hover:underline cursor-pointer"
              >
                تسجيل الدخول
              </button>
            </div>
            <div>
              لم تحجز مقعدك بعد؟{' '}
              <button
                type="button"
                onClick={() => {
                  const eVal = sanitizeInput(email);
                  onOpenChange(false);
                  onSwitchToWaitlist?.(eVal);
                }}
                className="font-semibold text-amber hover:underline cursor-pointer"
              >
                احجز مقعدك في التجربة الأولى
              </button>
            </div>
          </div>
        </form>
      </div>
    </Modal>
  );
}
