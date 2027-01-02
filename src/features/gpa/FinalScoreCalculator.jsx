import { useState, useMemo } from 'react';
import { Calculator, CheckCircle2, AlertTriangle, TrendingUp, Target } from 'lucide-react';
import { Modal } from '../../components/ui/Modal.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import {
  computeCourseExamsSummary,
  calculateNeededFinalScore,
  percentageToLetter,
} from '../../utils/gpa.js';
import { cn } from '../../utils/cn.js';

const STATUS_META = {
  achieved: {
    title: 'تحقق الهدف مسبقاً',
    desc: 'مجموعك الحالي يغطي الدرجة المستهدفة بالكامل.',
    icon: CheckCircle2,
    boxClass: 'border-emerald/35 bg-emerald-soft/60 text-emerald',
  },
  realistic: {
    title: 'هدف واقعي وقابل للتحقيق',
    desc: 'بمذاكرة مركزة ومنتظمة يمكنك الوصول إلى هذه النسبة.',
    icon: TrendingUp,
    boxClass: 'border-info/35 bg-elevated/80 text-info',
  },
  challenging: {
    title: 'يتطلب جهداً ومراجعة مكثفة',
    desc: 'الدرجة المطلوبة مرتفعة، ركّز على الموضوعات ذات الوزن الأكبر.',
    icon: AlertTriangle,
    boxClass: 'border-line-amber bg-amber-soft/60 text-amber',
  },
  impossible: {
    title: 'أعلى من السقف الممكن (100%)',
    desc: 'خفض الدرجة المستهدفة أو راجع الأوزان والدرجات المدخلة.',
    icon: AlertTriangle,
    boxClass: 'border-coral/35 bg-coral-soft/60 text-coral',
  },
};

function FinalScoreForm({ course, exams, onApplyTarget, onClose }) {
  const summary = useMemo(() => computeCourseExamsSummary(exams), [exams]);

  const initialCompleted = summary.gradedWeight > 0 ? summary.gradedWeight : 50;
  const initialRemaining = Math.max(0, 100 - initialCompleted);
  const initialEarned = summary.gradedWeight > 0 ? summary.earnedWeightedPoints : 40;
  const initialTarget =
    course?.target_grade !== null && course?.target_grade !== undefined && Number.isFinite(Number(course.target_grade))
      ? Number(course.target_grade)
      : 85;

  const [completedWeight, setCompletedWeight] = useState(String(initialCompleted));
  const [earnedPoints, setEarnedPoints] = useState(String(initialEarned));
  const [remainingWeight, setRemainingWeight] = useState(String(initialRemaining));
  const [targetPct, setTargetPct] = useState(String(initialTarget));

  const result = useMemo(
    () =>
      calculateNeededFinalScore({
        earnedWeightedPoints: Number(earnedPoints) || 0,
        completedWeight: Number(completedWeight) || 0,
        remainingWeight: Number(remainingWeight) || 0,
        targetPercentage: Number(targetPct) || 0,
      }),
    [earnedPoints, completedWeight, remainingWeight, targetPct]
  );

  const meta = STATUS_META[result.status] || STATUS_META.realistic;
  const StatusIcon = meta.icon;

  return (
    <div className="space-y-4">
      {summary.gradedExamsCount > 0 && (
        <div className="rounded-xl border border-line bg-elevated/50 p-3 text-xs text-fg-secondary flex flex-wrap items-center justify-between gap-2">
          <span>
            تم سحب بيانات <strong className="text-fg tabular-nums">{summary.gradedExamsCount}</strong>{' '}
            اختبار مرصود تلقائياً.
          </span>
          <Badge variant="emerald" className="tabular-nums">
            {summary.earnedWeightedPoints} / {summary.gradedWeight}
          </Badge>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <label htmlFor="fc-completed-w" className="block text-xs font-semibold text-fg">
            الوزن المنجز (%)
          </label>
          <input
            id="fc-completed-w"
            type="number"
            min={0}
            max={100}
            step={0.5}
            dir="ltr"
            value={completedWeight}
            onChange={(e) => {
              const v = e.target.value;
              setCompletedWeight(v);
              const num = Number(v);
              if (Number.isFinite(num) && num >= 0 && num <= 100) {
                setRemainingWeight(String(Math.round((100 - num) * 100) / 100));
              }
            }}
            className="w-full rounded-xl border border-line bg-canvas px-3 py-2 text-sm text-fg tabular-nums bidi-plaintext focus:border-amber focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="fc-earned" className="block text-xs font-semibold text-fg">
            النقاط المكتسبة (من {completedWeight || 0})
          </label>
          <input
            id="fc-earned"
            type="number"
            min={0}
            max={100}
            step={0.5}
            dir="ltr"
            value={earnedPoints}
            onChange={(e) => setEarnedPoints(e.target.value)}
            className="w-full rounded-xl border border-line bg-canvas px-3 py-2 text-sm text-fg tabular-nums bidi-plaintext focus:border-amber focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="fc-remaining" className="block text-xs font-semibold text-fg">
            وزن النهائي / المتبقي (%)
          </label>
          <input
            id="fc-remaining"
            type="number"
            min={0}
            max={100}
            step={0.5}
            dir="ltr"
            value={remainingWeight}
            onChange={(e) => setRemainingWeight(e.target.value)}
            className="w-full rounded-xl border border-line bg-canvas px-3 py-2 text-sm text-fg tabular-nums bidi-plaintext focus:border-amber focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="fc-target" className="block text-xs font-semibold text-fg">
            الدرجة المستهدفة (%)
          </label>
          <div className="relative">
            <input
              id="fc-target"
              type="number"
              min={0}
              max={100}
              step={0.5}
              dir="ltr"
              value={targetPct}
              onChange={(e) => setTargetPct(e.target.value)}
              className="w-full rounded-xl border border-line bg-canvas px-3 py-2 text-sm text-fg tabular-nums bidi-plaintext focus:border-amber focus:outline-none"
            />
            <span className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-[11px] font-bold text-amber">
              {percentageToLetter(Number(targetPct) || 0)}
            </span>
          </div>
        </div>
      </div>

      {/* Live Result Card */}
      <div className={cn('rounded-2xl border p-4 space-y-2', meta.boxClass)}>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <StatusIcon size={18} className="shrink-0" />
            <span className="text-sm font-bold">{meta.title}</span>
          </div>
          <Badge variant="neutral" className="tabular-nums bidi-plaintext" dir="ltr">
            Max: {result.maxPossiblePercentage}%
          </Badge>
        </div>

        <div className="flex items-baseline gap-2 pt-1">
          <span className="text-3xl font-extrabold tabular-nums bidi-plaintext" dir="ltr">
            {result.neededPercent !== null ? `${Math.max(0, result.neededPercent)}%` : '—'}
          </span>
          <span className="text-xs opacity-90">
            المطلوب تحصيله من وزن المتبقي ({remainingWeight || 0}%)
          </span>
        </div>

        <p className="text-xs opacity-85 leading-relaxed">{meta.desc}</p>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
        <Button variant="secondary" onClick={onClose}>
          إغلاق
        </Button>
        {onApplyTarget && (
          <Button
            onClick={() => {
              const t = Math.min(100, Math.max(0, Number(targetPct) || 0));
              onApplyTarget(t);
              onClose();
            }}
          >
            <Target size={15} />
            <span>اعتماد الدرجة المستهدفة ({targetPct || 0}%)</span>
          </Button>
        )}
      </div>
    </div>
  );
}

export function FinalScoreCalculator({ open, onOpenChange, course, exams = [], onApplyTarget }) {
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      maxWidth="max-w-lg"
      title="ماذا أحتاج في الامتحان النهائي؟"
      description={course ? `المساق: ${course.title}` : undefined}
    >
      {open && course && (
        <FinalScoreForm
          key={`${course.id}-${exams.length}`}
          course={course}
          exams={exams}
          onApplyTarget={onApplyTarget}
          onClose={() => onOpenChange(false)}
        />
      )}
      {!course && (
        <div className="py-6 text-center text-xs text-fg-tertiary">
          <Calculator size={24} className="mx-auto mb-2 opacity-60" />
          اختر مساقاً لبدء الحساب.
        </div>
      )}
    </Modal>
  );
}
