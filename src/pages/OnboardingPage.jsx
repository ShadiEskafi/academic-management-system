import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Sun,
  Moon,
  Zap,
  SlidersHorizontal,
  Plus,
  Trash2,
  ArrowLeft,
  ArrowRight,
  Check,
  AlertTriangle,
  Clock,
} from 'lucide-react';
import { supabase } from '../api/supabaseClient.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { MihwarLogo } from '../components/ui/MihwarLogo.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Badge } from '../components/ui/Badge.jsx';
import { Card } from '../components/ui/Card.jsx';
import { cn } from '../utils/cn.js';

const DAYS_OF_WEEK = [
  { key: 'sunday', label: 'الأحد' },
  { key: 'monday', label: 'الإثنين' },
  { key: 'tuesday', label: 'الثلاثاء' },
  { key: 'wednesday', label: 'الأربعاء' },
  { key: 'thursday', label: 'الخميس' },
  { key: 'friday', label: 'الجمعة' },
  { key: 'saturday', label: 'السبت' },
];

function toMinutes(timeStr) {
  const [h, m] = (timeStr || '00:00').split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

function buildTemplateAvailability(key) {
  const next = {};
  DAYS_OF_WEEK.forEach((d) => {
    if (key === 'morning') {
      const isWeekday = d.key !== 'friday' && d.key !== 'saturday';
      next[d.key] = { enabled: isWeekday, startTime: '16:00', endTime: '21:00' };
    } else if (key === 'evening') {
      const isWeekday = d.key !== 'friday' && d.key !== 'saturday';
      next[d.key] = { enabled: isWeekday, startTime: '09:00', endTime: '13:00' };
    } else {
      const isWeekend = d.key === 'friday' || d.key === 'saturday';
      next[d.key] = {
        enabled: true,
        startTime: isWeekend ? '09:00' : '19:00',
        endTime: isWeekend ? '18:00' : '22:00',
      };
    }
  });
  return next;
}

const DIFF_LABELS = { easy: 'سهل', medium: 'متوسط', hard: 'صعب' };
const DIFF_VARIANTS = { easy: 'emerald', medium: 'amber', hard: 'coral' };

export default function OnboardingPage() {
  const { user, markOnboarded } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [currentStep, setCurrentStep] = useState(1);
  const [activeTemplate, setActiveTemplate] = useState('morning');
  const [availability, setAvailability] = useState(() => buildTemplateAvailability('morning'));
  // Start with 2 clean blank rows instead of fake pre-filled courses
  const [courses, setCourses] = useState([
    { id: 'c-1', title: '', creditHours: 3, difficulty: 'medium', examDate: '' },
    { id: 'c-2', title: '', creditHours: 3, difficulty: 'medium', examDate: '' },
  ]);
  const [errorMsg, setErrorMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const totalAvailHours = useMemo(() => {
    let mins = 0;
    Object.values(availability).forEach((d) => {
      if (!d.enabled) return;
      const diff = toMinutes(d.endTime) - toMinutes(d.startTime);
      if (diff > 0) mins += diff;
    });
    return (mins / 60).toFixed(1);
  }, [availability]);

  const totalCredits = useMemo(
    () => courses.reduce((sum, c) => sum + (Number(c.creditHours) || 0), 0),
    [courses]
  );

  const estimatedLoad = useMemo(
    () =>
      Math.round(
        courses.reduce((sum, c) => {
          const mult = c.difficulty === 'hard' ? 1.8 : c.difficulty === 'easy' ? 1.2 : 1.5;
          return sum + (Number(c.creditHours) || 3) * mult;
        }, 0)
      ),
    [courses]
  );

  function applyTemplate(key) {
    setActiveTemplate(key);
    if (key !== 'custom') {
      setAvailability(buildTemplateAvailability(key));
    }
    setErrorMsg('');
  }

  function updateDay(dayKey, patch) {
    setActiveTemplate('custom');
    setAvailability((prev) => ({
      ...prev,
      [dayKey]: { ...prev[dayKey], ...patch },
    }));
  }

  function validateStep1() {
    const enabledDays = DAYS_OF_WEEK.filter((d) => availability[d.key].enabled);
    if (enabledDays.length === 0) {
      setErrorMsg('يرجى تفعيل يوم واحد على الأقل لتحديد أوقات تفرغك.');
      return false;
    }
    for (const d of enabledDays) {
      const slot = availability[d.key];
      if (toMinutes(slot.endTime) <= toMinutes(slot.startTime)) {
        setErrorMsg(`وقت النهاية ليوم ${d.label} يجب أن يكون بعد وقت البداية.`);
        return false;
      }
    }
    if (parseFloat(totalAvailHours) <= 0) {
      setErrorMsg('يرجى تحديد أوقات تفرغ أسبوعية صالحة (ساعة واحدة على الأقل).');
      return false;
    }
    setErrorMsg('');
    return true;
  }

  function validateStep2() {
    if (courses.length < 2) {
      setErrorMsg('يرجى إضافة مساقين دراسيين على الأقل لإكمال التهيئة.');
      return false;
    }
    if (courses.some((c) => !c.title.trim())) {
      setErrorMsg('يرجى كتابة اسم واضح لجميع المساقات قبل المتابعة.');
      return false;
    }
    setErrorMsg('');
    return true;
  }

  function addCourseRow() {
    setCourses((prev) => [
      ...prev,
      { id: `c-${Date.now()}`, title: '', creditHours: 3, difficulty: 'medium', examDate: '' },
    ]);
  }

  function removeCourseRow(id) {
    if (courses.length <= 2) {
      setErrorMsg('الحد الأدنى لمتابعة المعايرة هو مساقان دراسيان.');
      return;
    }
    setCourses((prev) => prev.filter((c) => c.id !== id));
    setErrorMsg('');
  }

  function updateCourse(id, patch) {
    setCourses((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  }

  async function handleFinish() {
    if (!validateStep1() || !validateStep2()) return;
    if (!user?.id) return;

    setIsSubmitting(true);
    setErrorMsg('');

    try {
      const userId = user.id;

      const { data: existingSemesters, error: semFetchErr } = await supabase
        .from('semesters')
        .select('id')
        .eq('user_id', userId)
        .eq('is_current', true)
        .limit(1);

      if (semFetchErr) throw semFetchErr;

      let semesterId = existingSemesters?.[0]?.id;
      if (!semesterId) {
        const { data: newSem, error: semInsertErr } = await supabase
          .from('semesters')
          .insert({
            user_id: userId,
            title: 'الفصل الدراسي الحالي',
            status: 'active',
            is_current: true,
          })
          .select('id')
          .single();

        if (semInsertErr) throw semInsertErr;
        semesterId = newSem.id;
      }

      const courseRows = courses.map((c) => {
        const diff = ['easy', 'medium', 'hard'].includes(c.difficulty) ? c.difficulty : 'medium';
        const prio = diff === 'hard' ? 'high' : diff === 'easy' ? 'low' : 'medium';
        return {
          user_id: userId,
          semester_id: semesterId,
          title: c.title.trim(),
          credit_hours: Number(c.creditHours) || 3,
          difficulty: diff,
          priority: prio,
        };
      });

      const { data: insertedCourses, error: courseInsertErr } = await supabase
        .from('courses')
        .insert(courseRows)
        .select('id, title');

      if (courseInsertErr) throw courseInsertErr;

      const examRows = [];
      (insertedCourses || []).forEach((ic, idx) => {
        const dateStr = courses[idx]?.examDate?.trim();
        if (dateStr) {
          examRows.push({
            user_id: userId,
            course_id: ic.id,
            title: `الامتحان النهائي - ${ic.title}`,
            exam_type: 'final',
            exam_date: dateStr,
          });
        }
      });

      if (examRows.length > 0) {
        const { error: examErr } = await supabase.from('exams').insert(examRows);
        if (examErr) console.warn('Exams insert warning:', examErr);
      }

      const availabilityRows = [];
      DAYS_OF_WEEK.forEach((d) => {
        const slot = availability[d.key];
        if (slot?.enabled) {
          availabilityRows.push({
            user_id: userId,
            day_of_week: d.key,
            start_time: slot.startTime.length === 5 ? `${slot.startTime}:00+00` : slot.startTime,
            end_time: slot.endTime.length === 5 ? `${slot.endTime}:00+00` : slot.endTime,
          });
        }
      });

      if (availabilityRows.length > 0) {
        const { error: availErr } = await supabase.from('availability').insert(availabilityRows);
        if (availErr) throw availErr;
      }

      await supabase
        .from('profiles')
        .upsert({ id: userId, is_onboarded: true, updated_at: new Date().toISOString() });

      await supabase.auth.updateUser({ data: { is_onboarded: true } });

      markOnboarded();
      showToast('تم اعتماد خطتك بنجاح! أهلاً بك في مِحْوَر', 'success');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      console.error('Onboarding error:', err);
      setErrorMsg(err.message || 'حدث خطأ أثناء حفظ الخطة. يرجى إعادة المحاولة.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-canvas px-4 py-8 sm:py-12">
      <div className="mx-auto w-full max-w-4xl space-y-6">
        <header className="flex items-center justify-between gap-4">
          <MihwarLogo size={28} />
          <Badge variant="amber">التهيئة الأولى للنظام</Badge>
        </header>

        {/* Progress Stepper */}
        <div className="flex items-center justify-center gap-3 sm:gap-5">
          {[
            { num: 1, label: 'التفرغ الأسبوعي' },
            { num: 2, label: 'المساقات والأوزان' },
            { num: 3, label: 'المعايرة والانطلاق' },
          ].map((step, idx) => (
            <div key={step.num} className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    'flex h-8 w-8 items-center justify-center rounded-full border text-xs font-bold bidi-plaintext',
                    currentStep === step.num && 'border-amber bg-amber text-on-amber',
                    currentStep > step.num && 'border-emerald bg-emerald-soft text-emerald',
                    currentStep < step.num && 'border-line bg-surface text-fg-tertiary'
                  )}
                >
                  {currentStep > step.num ? <Check size={14} /> : step.num}
                </span>
                <span
                  className={cn(
                    'hidden text-xs font-semibold sm:inline',
                    currentStep === step.num ? 'text-fg' : 'text-fg-tertiary'
                  )}
                >
                  {step.label}
                </span>
              </div>
              {idx < 2 && (
                <div
                  className={cn(
                    'h-0.5 w-10 rounded-full sm:w-16',
                    currentStep > step.num ? 'bg-emerald' : 'bg-line'
                  )}
                />
              )}
            </div>
          ))}
        </div>

        <Card className="p-6 sm:p-8 space-y-6">
          {errorMsg && (
            <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-coral/35 bg-coral-soft p-3 text-xs text-coral">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {currentStep === 1 && (
            <div className="space-y-6">
              <div>
                <h1 className="text-xl font-extrabold text-fg sm:text-2xl">
                  متى يناسبك التفرغ للمذاكرة الجامعية؟
                </h1>
                <p className="mt-1 text-sm text-fg-secondary">
                  اختر قالباً سريعاً لروتينك اليومي أو عدّل ساعات كل يوم لتوزيع مهامك دون تعارض.
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {[
                  { key: 'morning', icon: <Sun size={18} />, title: 'دوام جامعي صباحي', desc: 'تفرغ مسائي (16:00 - 21:00)', pill: '25 ساعة' },
                  { key: 'evening', icon: <Moon size={18} />, title: 'دوام جامعي مسائي', desc: 'تفرغ صباحي (09:00 - 13:00)', pill: '20 ساعة' },
                  { key: 'weekend', icon: <Zap size={18} />, title: 'مكثف عطلة الأسبوع', desc: 'تركيز عالٍ الجمعة والسبت + أمسيات خفيفة', pill: '33 ساعة' },
                  { key: 'custom', icon: <SlidersHorizontal size={18} />, title: 'تخصيص حر ومخصص', desc: 'تعديل ساعات كل يوم بشكل فردي', pill: 'مرن' },
                ].map((tmpl) => (
                  <button
                    key={tmpl.key}
                    type="button"
                    onClick={() => applyTemplate(tmpl.key)}
                    className={cn(
                      'flex flex-col items-start gap-2 rounded-2xl border p-4 text-right transition-colors cursor-pointer',
                      activeTemplate === tmpl.key
                        ? 'border-amber bg-amber-soft/60'
                        : 'border-line bg-elevated/40 hover:border-line-strong'
                    )}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className={activeTemplate === tmpl.key ? 'text-amber' : 'text-fg-secondary'}>
                        {tmpl.icon}
                      </span>
                      <Badge variant={activeTemplate === tmpl.key ? 'amber' : 'neutral'}>{tmpl.pill}</Badge>
                    </div>
                    <strong className="text-sm font-bold text-fg">{tmpl.title}</strong>
                    <span className="text-xs text-fg-secondary">{tmpl.desc}</span>
                  </button>
                ))}
              </div>

              <div className="divide-y divide-line-subtle overflow-hidden rounded-2xl border border-line bg-canvas/50">
                {DAYS_OF_WEEK.map((d) => {
                  const slot = availability[d.key];
                  return (
                    <div
                      key={d.key}
                      className={cn(
                        'flex flex-wrap items-center justify-between gap-3 px-4 py-3',
                        !slot.enabled && 'opacity-55'
                      )}
                    >
                      <label className="flex min-w-24 items-center gap-2.5 text-sm font-semibold text-fg cursor-pointer">
                        <input
                          type="checkbox"
                          checked={slot.enabled}
                          onChange={(e) => updateDay(d.key, { enabled: e.target.checked })}
                          className="h-4 w-4 accent-[var(--brand-amber)]"
                        />
                        <span>{d.label}</span>
                      </label>

                      <div className="flex items-center gap-2" dir="ltr">
                        <input
                          type="time"
                          value={slot.startTime}
                          disabled={!slot.enabled}
                          onChange={(e) => updateDay(d.key, { startTime: e.target.value })}
                          className="rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs text-fg disabled:cursor-not-allowed bidi-plaintext"
                        />
                        <span className="text-fg-tertiary text-xs">to</span>
                        <input
                          type="time"
                          value={slot.endTime}
                          disabled={!slot.enabled}
                          onChange={(e) => updateDay(d.key, { endTime: e.target.value })}
                          className="rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs text-fg disabled:cursor-not-allowed bidi-plaintext"
                        />
                      </div>

                      <Badge variant={slot.enabled ? 'emerald' : 'neutral'}>
                        {slot.enabled ? 'مفعل' : 'غير مفعل'}
                      </Badge>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-4">
                <div className="text-sm text-fg-secondary">
                  إجمالي التفرغ المحسوب:{' '}
                  <strong className="text-amber font-bold tabular-nums">{totalAvailHours}</strong> ساعة أسبوعياً
                </div>
                <Button onClick={() => validateStep1() && setCurrentStep(2)}>
                  <span>المتابعة للمساقات والأوزان</span>
                  <ArrowLeft size={16} />
                </Button>
              </div>
            </div>
          )}

          {currentStep === 2 && (
            <div className="space-y-6">
              <div>
                <h1 className="text-xl font-extrabold text-fg sm:text-2xl">
                  ما هي مساقاتك لهذا الفصل الدراسي؟
                </h1>
                <p className="mt-1 text-sm text-fg-secondary">
                  أدخل أسماء المواد وساعاتها المعتمدة ومستوى صعوبتها (حد أدنى مساقين).
                </p>
              </div>

              <div className="space-y-3">
                {courses.map((course, idx) => (
                  <div
                    key={course.id}
                    className="grid gap-3 rounded-2xl border border-line bg-elevated/40 p-4 md:grid-cols-[44px_1fr_92px_108px_150px_36px] md:items-end"
                  >
                    <div className="text-xs font-mono font-bold text-amber md:pb-2.5 bidi-plaintext" dir="ltr">
                      #{String(idx + 1).padStart(2, '0')}
                    </div>

                    <div className="space-y-1">
                      <label className="block text-[11px] font-semibold text-fg-secondary">
                        اسم المساق *
                      </label>
                      <input
                        type="text"
                        value={course.title}
                        onChange={(e) => updateCourse(course.id, { title: e.target.value })}
                        placeholder="مثال: خوارزميات وهياكل بيانات"
                        className="w-full rounded-xl border border-line bg-canvas px-3 py-2 text-sm text-fg placeholder:text-fg-tertiary focus:border-amber focus:outline-none"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="block text-[11px] font-semibold text-fg-secondary">الساعات</label>
                      <select
                        value={course.creditHours}
                        onChange={(e) => updateCourse(course.id, { creditHours: Number(e.target.value) })}
                        dir="ltr"
                        className="w-full rounded-xl border border-line bg-canvas px-2.5 py-2 text-sm text-fg bidi-plaintext"
                      >
                        {[1, 2, 3, 4, 5].map((ch) => (
                          <option key={ch} value={ch}>
                            {ch} CH
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="block text-[11px] font-semibold text-fg-secondary">الصعوبة</label>
                      <select
                        value={course.difficulty}
                        onChange={(e) => updateCourse(course.id, { difficulty: e.target.value })}
                        className="w-full rounded-xl border border-line bg-canvas px-2.5 py-2 text-sm text-fg"
                      >
                        <option value="easy">سهل</option>
                        <option value="medium">متوسط</option>
                        <option value="hard">صعب</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="block text-[11px] font-semibold text-fg-secondary">
                        الاختبار النهائي (اختياري)
                      </label>
                      <input
                        type="date"
                        dir="ltr"
                        value={course.examDate}
                        onChange={(e) => updateCourse(course.id, { examDate: e.target.value })}
                        className="w-full rounded-xl border border-line bg-canvas px-2.5 py-2 text-xs text-fg bidi-plaintext"
                      />
                    </div>

                    <Button
                      variant="icon"
                      onClick={() => removeCourseRow(course.id)}
                      aria-label="حذف المساق"
                      className="text-danger hover:bg-danger-soft md:mb-0.5"
                    >
                      <Trash2 size={15} />
                    </Button>
                  </div>
                ))}
              </div>

              <Button variant="secondary" onClick={addCourseRow}>
                <Plus size={16} />
                <span>إضافة مساق دراسي آخر</span>
              </Button>

              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-4">
                <Button variant="secondary" onClick={() => setCurrentStep(1)}>
                  <ArrowRight size={16} />
                  <span>السابق</span>
                </Button>

                <div className="text-xs text-fg-secondary">
                  المساقات: <strong className="text-fg tabular-nums">{courses.length}</strong> &bull; الساعات:{' '}
                  <strong className="text-amber tabular-nums bidi-plaintext" dir="ltr">
                    {totalCredits} CH
                  </strong>
                </div>

                <Button onClick={() => validateStep2() && setCurrentStep(3)}>
                  <span>المتابعة لمراجعة الخطة</span>
                  <ArrowLeft size={16} />
                </Button>
              </div>
            </div>
          )}

          {currentStep === 3 && (
            <div className="space-y-6">
              <div>
                <h1 className="text-xl font-extrabold text-fg sm:text-2xl">
                  مراجعة الخطة واعتماد الانطلاق
                </h1>
                <p className="mt-1 text-sm text-fg-secondary">
                  يقوم محرك مِحْوَر بموازنة أوقات تفرغك مع المساقات المعتمدة لتوليد جدول دراسي متوازن.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-2xl border border-line bg-elevated/50 p-4 space-y-2">
                  <span className="text-xs text-fg-secondary">ساعات التفرغ المتاحة</span>
                  <div className="text-2xl font-extrabold text-fg tabular-nums bidi-plaintext" dir="ltr">
                    {totalAvailHours} <span className="text-xs font-normal text-fg-tertiary">ساعة/أسبوع</span>
                  </div>
                  <Badge variant="amber">طاقة متوفرة</Badge>
                </div>

                <div className="rounded-2xl border border-line bg-elevated/50 p-4 space-y-2">
                  <span className="text-xs text-fg-secondary">الجهد الأسبوعي المقدر</span>
                  <div className="text-2xl font-extrabold text-fg tabular-nums bidi-plaintext" dir="ltr">
                    ~{estimatedLoad} <span className="text-xs font-normal text-fg-tertiary">ساعة/أسبوع</span>
                  </div>
                  <Badge variant="neutral">تقدير الحمل الدراسي</Badge>
                </div>

                <div className="rounded-2xl border border-line bg-elevated/50 p-4 space-y-2">
                  <span className="text-xs text-fg-secondary">ضمان منع التعارض</span>
                  <div className="text-2xl font-extrabold text-emerald tabular-nums bidi-plaintext" dir="ltr">
                    100%
                  </div>
                  <Badge variant="emerald">توزيع متوازن</Badge>
                </div>
              </div>

              <div className="rounded-2xl border border-line bg-canvas/50 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-fg">
                    المساقات المجهزة للمزامنة ({courses.length})
                  </span>
                  <Badge variant="amber">جاهز للاعتماد</Badge>
                </div>

                <div className="divide-y divide-line-subtle">
                  {courses.map((c) => (
                    <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                      <strong className="text-sm text-fg">{c.title}</strong>
                      <div className="flex items-center gap-2">
                        <Badge variant="neutral" className="bidi-plaintext" dir="ltr">
                          {c.creditHours} CH
                        </Badge>
                        <Badge variant={DIFF_VARIANTS[c.difficulty]}>{DIFF_LABELS[c.difficulty]}</Badge>
                        {c.examDate && (
                          <Badge variant="amber" className="bidi-plaintext" dir="ltr">
                            {c.examDate}
                          </Badge>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-4">
                <Button variant="secondary" onClick={() => setCurrentStep(2)} disabled={isSubmitting}>
                  <ArrowRight size={16} />
                  <span>السابق</span>
                </Button>

                <Button size="lg" onClick={handleFinish} loading={isSubmitting}>
                  {isSubmitting ? <Clock size={18} /> : <Check size={18} />}
                  <span>
                    {isSubmitting ? 'جاري معايرة الخطة وحفظ البيانات...' : 'اعتماد الخطة وتشغيل مِحْوَر'}
                  </span>
                </Button>
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
