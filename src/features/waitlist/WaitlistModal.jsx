import { useState, useEffect, useRef } from 'react';
import { Sparkles, ShieldCheck, AlertTriangle, Download, Clock, Zap } from 'lucide-react';
import { Modal } from '../../components/ui/Modal.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { joinOrGetWaitlist } from '../../api/waitlist.js';
import { sanitizeInput, isValidEmail } from '../../utils/sanitize.js';
import { drawTicketCanvas } from '../../utils/ticketCanvas.js';

const COOLDOWN_MS = 60_000;

const containsEmailPattern = (str) =>
  Boolean(str) && (/@/.test(str) || /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(str));

export function WaitlistModal({
  open,
  onOpenChange,
  initialEmail = '',
  onSwitchToActivation,
  onSwitchToLogin,
}) {
  const [step, setStep] = useState('input'); // 'input' | 'ticket'
  const [name, setName] = useState('');
  const [major, setMajor] = useState('');
  const [university, setUniversity] = useState('');
  const [email, setEmail] = useState(initialEmail);
  const [inviteCode, setInviteCode] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [ticketData, setTicketData] = useState(null);

  const canvasRef = useRef(null);
  const [prevOpen, setPrevOpen] = useState(open);

  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      setStep('input');
      setErrorMessage('');
      setTicketData(null);
      if (initialEmail) setEmail(initialEmail);
    }
  }

  const seatPadded = String(ticketData?.seat_number || 1).padStart(3, '0');

  useEffect(() => {
    if (step !== 'ticket' || !ticketData || !canvasRef.current) return;
    drawTicketCanvas(canvasRef.current, {
      seatNumber: seatPadded,
      name: ticketData.name || name,
      major: ticketData.major || major,
      university: ticketData.university || university,
    });
  }, [step, ticketData, seatPadded, name, major, university]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (isSubmitting) return;

    if (honeypot.trim() !== '') return;

    const lastAttempt = parseInt(localStorage.getItem('last_waitlist_attempt') || '0', 10);
    if (lastAttempt && Date.now() - lastAttempt < COOLDOWN_MS) {
      setErrorMessage('يرجى الانتظار دقيقة واحدة قبل المحاولة مجدداً.');
      return;
    }

    if (containsEmailPattern(name)) {
      setErrorMessage('لا يمكن إدخال بريد إلكتروني في حقل الاسم الكامل. يرجى إدخال اسمك فقط.');
      return;
    }
    if (containsEmailPattern(major)) {
      setErrorMessage('لا يمكن إدخال بريد إلكتروني في حقل التخصص الجامعي.');
      return;
    }
    if (containsEmailPattern(university)) {
      setErrorMessage('لا يمكن إدخال بريد إلكتروني في حقل الجامعة.');
      return;
    }
    if (containsEmailPattern(inviteCode)) {
      setErrorMessage('لا يمكن إدخال بريد إلكتروني في حقل كود الدعوة.');
      return;
    }

    const cleanName = sanitizeInput(name);
    const cleanMajor = sanitizeInput(major);
    const cleanUni = sanitizeInput(university);
    const cleanEmail = sanitizeInput(email);
    const cleanCode = sanitizeInput(inviteCode).toUpperCase();

    if (cleanName.length < 2 || cleanName.length > 60) {
      setErrorMessage('يرجى إدخال اسم صحيح يتراوح بين 2 و 60 حرفاً.');
      return;
    }
    if (cleanMajor.length < 2 || cleanMajor.length > 70) {
      setErrorMessage('يرجى إدخال التخصص الجامعي (بين 2 و 70 حرفاً).');
      return;
    }
    if (cleanUni.length < 2 || cleanUni.length > 70) {
      setErrorMessage('يرجى إدخال اسم الجامعة (بين 2 و 70 حرفاً).');
      return;
    }
    if (!isValidEmail(cleanEmail)) {
      setErrorMessage('يرجى إدخال بريد إلكتروني صالح.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage('');

    try {
      const res = await joinOrGetWaitlist({
        name: cleanName,
        major: cleanMajor,
        university: cleanUni,
        email: cleanEmail,
        inviteCode: cleanCode || null,
      });

      try {
        localStorage.setItem('last_waitlist_attempt', Date.now().toString());
      } catch {}

      setTicketData(res);
      setStep('ticket');
    } catch (err) {
      try {
        localStorage.removeItem('last_waitlist_attempt');
      } catch {}
      setErrorMessage(err.message || 'حدث خطأ أثناء حجز المقعد. يرجى المحاولة لاحقاً.');
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleDownloadTicket() {
    if (!canvasRef.current) return;
    const link = document.createElement('a');
    link.href = canvasRef.current.toDataURL('image/png');
    link.download = `mihwar-pass-${seatPadded}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  const isExisting = Boolean(ticketData?.is_existing);
  const isInstantApproved = Boolean(ticketData?.instant_approved);

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      maxWidth={step === 'ticket' ? 'max-w-3xl' : 'max-w-lg'}
      title={step === 'input' ? 'احجز مقعدك في التجربة الأولى' : 'تذكرة صعود مِحْوَر الرقمية'}
      description={
        step === 'input'
          ? 'انضم للدفعة الرائدة من طلبة الجامعات واحصل على تذكرة حضور رقمية برقم مقعدك التسلسلي.'
          : undefined
      }
    >
      {step === 'input' ? (
        <div className="space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-line-amber bg-amber-soft px-3 py-1 text-[11px] font-bold tracking-wider text-amber bidi-plaintext" dir="ltr">
            <span className="h-1.5 w-1.5 rounded-full bg-amber mihwar-live-dot" />
            <span>MIHWAR • EARLY ACCESS</span>
          </div>

          {errorMessage && (
            <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-coral/35 bg-coral-soft p-3 text-xs text-coral leading-relaxed">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <input
              type="text"
              name="company_website"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
              className="pointer-events-none absolute -left-[9999px] opacity-0"
            />

            <div className="space-y-1.5">
              <label htmlFor="wl-name" className="block text-xs font-semibold text-fg">
                الاسم الكامل *
              </label>
              <input
                id="wl-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="مثال: أحمد عبد الله"
                maxLength={60}
                required
                autoComplete="name"
                className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-sm text-fg placeholder:text-fg-tertiary focus:border-amber focus:outline-none"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="wl-major" className="block text-xs font-semibold text-fg">
                  التخصص الجامعي *
                </label>
                <input
                  id="wl-major"
                  type="text"
                  value={major}
                  onChange={(e) => setMajor(e.target.value)}
                  placeholder="مثال: هندسة برمجيات"
                  maxLength={70}
                  required
                  className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-sm text-fg placeholder:text-fg-tertiary focus:border-amber focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="wl-uni" className="block text-xs font-semibold text-fg">
                  الجامعة *
                </label>
                <input
                  id="wl-uni"
                  type="text"
                  value={university}
                  onChange={(e) => setUniversity(e.target.value)}
                  placeholder="مثال: الجامعة الإسلامية"
                  maxLength={70}
                  required
                  className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-sm text-fg placeholder:text-fg-tertiary focus:border-amber focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="wl-email" className="block text-xs font-semibold text-fg">
                البريد الإلكتروني *
              </label>
              <input
                id="wl-email"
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
              <p className="text-[11px] text-fg-tertiary">
                إذا كنت مسجلاً مسبقاً، سيتم استرجاع رقم تذكرتك تلقائياً دون أي تكرار.
              </p>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="wl-code" className="flex items-center gap-1.5 text-xs font-semibold text-fg">
                <span>كود الدعوة أو الشراكة</span>
                <span className="font-normal text-fg-tertiary">(اختياري)</span>
              </label>
              <input
                id="wl-code"
                type="text"
                dir="ltr"
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value)}
                placeholder="مثال: ISLAND-HEAVEN"
                maxLength={50}
                autoComplete="off"
                className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-left font-mono text-sm uppercase text-fg placeholder:text-fg-tertiary focus:border-amber focus:outline-none bidi-plaintext"
              />
              <p className="text-[11px] text-fg-tertiary">
                إذا كنت من أحد المجتمعات أو الحاضنات الشريكة، أدخل الكود للاعتماد الفوري.
              </p>
            </div>

            <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
              {isSubmitting ? <Clock size={18} /> : <Sparkles size={18} />}
              <span>{isSubmitting ? 'جاري التحقق وتأكيد المقعد...' : 'تأكيد حجز المقعد واستخراج التذكرة'}</span>
            </Button>

            <div className="space-y-1.5 pt-2 text-center text-xs text-fg-secondary">
              <div>
                هل تم اعتماد مقعدك؟{' '}
                <button
                  type="button"
                  onClick={() => {
                    onOpenChange(false);
                    onSwitchToActivation?.(email.trim());
                  }}
                  className="font-semibold text-amber hover:underline cursor-pointer"
                >
                  تفعيل المقعد والدخول
                </button>
              </div>
              <div>
                لديك حساب مفعّل بالفعل؟{' '}
                <button
                  type="button"
                  onClick={() => {
                    onOpenChange(false);
                    onSwitchToLogin?.();
                  }}
                  className="font-semibold text-amber hover:underline cursor-pointer"
                >
                  تسجيل الدخول
                </button>
              </div>
            </div>
          </form>
        </div>
      ) : (
        <div className="space-y-4">
          {isInstantApproved ? (
            <div className="flex items-start gap-3 rounded-2xl border border-line-amber bg-amber-soft p-4">
              <Sparkles size={22} className="mt-0.5 shrink-0 text-amber" />
              <div className="text-sm leading-relaxed">
                <div className="font-bold text-amber">تم اعتماد مقعدك رسمياً وفورياً</div>
                <p className="mt-0.5 text-fg-secondary text-xs">
                  {ticketData?.community_name
                    ? `أهلاً بك كعضو في ${ticketData.community_name}. تم تخطي طابور الانتظار وبإمكانك تفعيل حسابك فوراً.`
                    : 'تم اعتماد مقعدك في الدفعة الأولى. بإمكانك الآن تفعيل حسابك والبدء في استخدام مِحْوَر فوراً.'}
                </p>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2.5 rounded-xl border border-emerald/30 bg-emerald-soft px-4 py-3 text-sm font-semibold text-emerald">
              {isExisting ? <ShieldCheck size={18} /> : <Sparkles size={18} />}
              <span>
                {isExisting
                  ? 'مرحباً بعودتك! تم استرجاع تذكرتك السابقة بنجاح.'
                  : 'تم حجز مقعدك بنجاح! أهلاً بك في مِحْوَر.'}
              </span>
            </div>
          )}

          <div className="overflow-hidden rounded-2xl border border-line bg-[#0d0e16] p-2">
            <canvas ref={canvasRef} className="block w-full h-auto rounded-xl" />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5">
            {isInstantApproved && (
              <Button
                variant="primary"
                onClick={() => {
                  const eVal = email.trim();
                  onOpenChange(false);
                  onSwitchToActivation?.(eVal);
                }}
              >
                <Zap size={16} />
                <span>تفعيل الحساب والدخول الآن</span>
              </Button>
            )}
            <Button variant="secondary" onClick={handleDownloadTicket}>
              <Download size={16} />
              <span>تحميل التذكرة (PNG)</span>
            </Button>
            <Button variant="ghost" onClick={() => onOpenChange(false)}>
              إغلاق
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
