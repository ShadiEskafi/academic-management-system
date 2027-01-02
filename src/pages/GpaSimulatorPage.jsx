import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Calculator,
  Plus,
  Trash2,
  Save,
  TrendingUp,
  TrendingDown,
  GraduationCap,
  SlidersHorizontal,
} from 'lucide-react';
import { fetchGpaSimulatorData } from '../api/gpa.js';
import { batchUpdateCourseGrades } from '../api/courses.js';
import { updateStudyPreferences } from '../api/profile.js';
import {
  GRADING_SCALES,
  percentageToLetter,
  percentageToScalePoints,
  calculateSemesterGpa,
  calculateCumulativeGpa,
} from '../utils/gpa.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { queryKeys } from '../lib/queryClient.js';
import { Card } from '../components/ui/Card.jsx';
import { Badge } from '../components/ui/Badge.jsx';
import { Button } from '../components/ui/Button.jsx';
import { PageSkeleton } from '../components/ui/Skeleton.jsx';
import { EmptyState } from '../components/ui/EmptyState.jsx';
import { ErrorState } from '../components/ui/ErrorState.jsx';
import { FinalScoreCalculator } from '../features/gpa/FinalScoreCalculator.jsx';
import { cn } from '../utils/cn.js';

function GpaSimulatorWorkspace({
  semesters,
  selectedSemester,
  onSelectSemester,
  initialCourses,
  exams,
  profile,
  userId,
  refreshAuthProfile,
}) {
  const { showToast } = useToast();
  const qc = useQueryClient();

  const [scale, setScale] = useState(
    GRADING_SCALES[profile?.grading_scale] ? profile.grading_scale : 'percentage'
  );
  const [priorGpa, setPriorGpa] = useState(
    profile?.prior_gpa !== null && profile?.prior_gpa !== undefined ? String(profile.prior_gpa) : ''
  );
  const [priorCredits, setPriorCredits] = useState(String(profile?.prior_credits ?? 0));

  const [rows, setRows] = useState(() =>
    initialCourses.map((c) => {
      const targetNum =
        c.target_grade !== null && c.target_grade !== undefined && Number.isFinite(Number(c.target_grade))
          ? Number(c.target_grade)
          : 85;
      const expectedNum =
        c.expected_grade !== null && c.expected_grade !== undefined && Number.isFinite(Number(c.expected_grade))
          ? Number(c.expected_grade)
          : targetNum;
      return {
        id: c.id,
        isVirtual: false,
        title: c.title,
        credit_hours: Number(c.credit_hours) || 3,
        percentage: expectedNum,
        target_grade: targetNum,
        included: true,
      };
    })
  );

  const [calcRow, setCalcRow] = useState(null);

  const scaleMeta = GRADING_SCALES[scale] || GRADING_SCALES.percentage;

  const semStats = useMemo(() => calculateSemesterGpa(rows, scale), [rows, scale]);
  const cumStats = useMemo(
    () =>
      calculateCumulativeGpa({
        priorGpa: priorGpa === '' ? null : Number(priorGpa),
        priorCredits: Number(priorCredits) || 0,
        semesterGpa: semStats.semesterGpa,
        semesterCredits: semStats.totalCredits,
        scale,
      }),
    [priorGpa, priorCredits, semStats.semesterGpa, semStats.totalCredits, scale]
  );

  const savePrefsMut = useMutation({
    mutationFn: () =>
      updateStudyPreferences(userId, {
        grading_scale: scale,
        prior_gpa: priorGpa === '' ? null : Math.min(scaleMeta.max, Math.max(0, Number(priorGpa))),
        prior_credits: Math.max(0, Math.min(400, Number(priorCredits) || 0)),
      }),
    onSuccess: async (res) => {
      if (res.error) {
        showToast(res.error.message || 'تعذر حفظ إعدادات المعدل', 'error');
        return;
      }
      await refreshAuthProfile?.();
      showToast('تم حفظ نظام التقييم والمعدل السابق كإعداد افتراضي', 'success');
    },
  });

  const saveGradesMut = useMutation({
    mutationFn: () => {
      const realUpdates = rows
        .filter((r) => !r.isVirtual)
        .map((r) => ({
          courseId: r.id,
          expectedGrade: Math.min(100, Math.max(0, Number(r.percentage) || 0)),
          targetGrade: String(Math.min(100, Math.max(0, Number(r.target_grade) || 0))),
        }));
      return batchUpdateCourseGrades(realUpdates);
    },
    onSuccess: (res) => {
      if (res.error) {
        showToast(res.error.message || 'حدث خطأ أثناء حفظ الدرجات المتوقعة', 'error');
        return;
      }
      qc.invalidateQueries({ queryKey: queryKeys.gpaData(userId, selectedSemester.id) });
      qc.invalidateQueries({ queryKey: queryKeys.courses(selectedSemester.id) });
      showToast(`تم حفظ الدرجات المتوقعة لـ ${res.updatedCount} مساق`, 'success');
    },
  });

  function updateRow(id, patch) {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  }

  function addVirtualCourse() {
    const id = `virtual-${Date.now()}`;
    setRows((prev) => [
      ...prev,
      {
        id,
        isVirtual: true,
        title: `مساق افتراضي ${prev.filter((r) => r.isVirtual).length + 1}`,
        credit_hours: 3,
        percentage: 85,
        target_grade: 90,
        included: true,
      },
    ]);
  }

  function removeVirtualCourse(id) {
    setRows((prev) => prev.filter((r) => r.id !== id));
  }

  const realCount = rows.filter((r) => !r.isVirtual).length;
  const formatVal = (val) => (val === null || val === undefined ? '—' : Number(val).toFixed(2));

  return (
    <div className="space-y-6">
      {/* Controls Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-line bg-surface p-1">
          {Object.values(GRADING_SCALES).map((s) => (
            <button
              key={s.key}
              type="button"
              onClick={() => setScale(s.key)}
              className={cn(
                'rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer tabular-nums',
                scale === s.key
                  ? 'bg-amber text-canvas'
                  : 'text-fg-secondary hover:text-fg'
              )}
            >
              {s.label} ({s.shortLabel})
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="اختيار الفصل الدراسي"
            value={selectedSemester.id}
            onChange={(e) => onSelectSemester(e.target.value)}
            className="rounded-xl border border-line bg-surface px-3 py-2 text-xs font-semibold text-fg focus:border-amber focus:outline-none"
          >
            {semesters.map((sem) => (
              <option key={sem.id} value={sem.id}>
                {sem.title} {sem.is_current ? '(الحالي)' : ''}
              </option>
            ))}
          </select>

          <Button variant="secondary" size="sm" onClick={addVirtualCourse}>
            <Plus size={14} />
            <span>مساق افتراضي</span>
          </Button>

          <Button
            size="sm"
            loading={saveGradesMut.isPending}
            disabled={realCount === 0}
            onClick={() => saveGradesMut.mutate()}
          >
            <Save size={14} />
            <span>حفظ الدرجات المتوقعة</span>
          </Button>
        </div>
      </div>

      {/* 3 KPI Summary Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="p-5 space-y-2 border-line-amber bg-amber-soft/20">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-fg-secondary">المعدل الفصلي المتوقع</span>
            <Badge variant={semStats.standing.variant}>{semStats.standing.label}</Badge>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-fg tabular-nums bidi-plaintext" dir="ltr">
              {formatVal(semStats.semesterGpa)}
            </span>
            <span className="text-xs font-semibold text-fg-tertiary bidi-plaintext" dir="ltr">
              {scaleMeta.suffix}
            </span>
          </div>
          <p className="text-[11px] text-fg-tertiary tabular-nums">
            محسوب من {semStats.gradedCount} مساق مفعّل
          </p>
        </Card>

        <Card className="p-5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-fg-secondary">المعدل التراكمي المتوقع</span>
            {cumStats.delta !== null ? (
              <Badge
                variant={cumStats.delta >= 0 ? 'emerald' : 'coral'}
                className="gap-1 tabular-nums bidi-plaintext"
              >
                {cumStats.delta >= 0 ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                <span dir="ltr">
                  {cumStats.delta >= 0 ? `+${cumStats.delta.toFixed(2)}` : cumStats.delta.toFixed(2)}
                </span>
              </Badge>
            ) : (
              <Badge variant={cumStats.standing.variant}>{cumStats.standing.label}</Badge>
            )}
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-fg tabular-nums bidi-plaintext" dir="ltr">
              {formatVal(cumStats.cumulativeGpa)}
            </span>
            <span className="text-xs font-semibold text-fg-tertiary bidi-plaintext" dir="ltr">
              {scaleMeta.suffix}
            </span>
          </div>
          <p className="text-[11px] text-fg-tertiary">{cumStats.standing.label}</p>
        </Card>

        <Card className="p-5 space-y-2">
          <span className="block text-xs font-semibold text-fg-secondary">إجمالي الساعات المحتسبة</span>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-fg tabular-nums bidi-plaintext" dir="ltr">
              {cumStats.totalCredits}
            </span>
            <span className="text-xs font-semibold text-fg-tertiary">ساعة معتمدة</span>
          </div>
          <p className="text-[11px] text-fg-tertiary tabular-nums">
            سابقة: {Number(priorCredits) || 0} س • الفصل الحالي: {semStats.totalCredits} س
          </p>
        </Card>
      </div>

      {/* Prior GPA Baseline */}
      <Card className="p-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="grid flex-1 gap-3 sm:grid-cols-2 max-w-xl">
            <div className="space-y-1.5">
              <label htmlFor="prior-gpa" className="block text-xs font-semibold text-fg">
                المعدل التراكمي السابق ({scaleMeta.shortLabel})
              </label>
              <input
                id="prior-gpa"
                type="number"
                min={0}
                max={scaleMeta.max}
                step={0.01}
                dir="ltr"
                value={priorGpa}
                onChange={(e) => setPriorGpa(e.target.value)}
                placeholder={scale === 'percentage' ? 'مثال: 86.50' : scale === 'gpa_4' ? 'مثال: 3.40' : 'مثال: 4.20'}
                className="w-full rounded-xl border border-line bg-canvas px-3 py-2 text-sm text-fg tabular-nums bidi-plaintext focus:border-amber focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="prior-credits" className="block text-xs font-semibold text-fg">
                الساعات المنجزة سابقاً
              </label>
              <input
                id="prior-credits"
                type="number"
                min={0}
                max={400}
                step={1}
                dir="ltr"
                value={priorCredits}
                onChange={(e) => setPriorCredits(e.target.value)}
                className="w-full rounded-xl border border-line bg-canvas px-3 py-2 text-sm text-fg tabular-nums bidi-plaintext focus:border-amber focus:outline-none"
              />
            </div>
          </div>

          <Button
            variant="secondary"
            size="sm"
            loading={savePrefsMut.isPending}
            onClick={() => savePrefsMut.mutate()}
          >
            <Save size={14} />
            <span>حفظ كإعدادات افتراضية</span>
          </Button>
        </div>
      </Card>

      {/* Course Simulator List */}
      <Card className="p-0 overflow-hidden">
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5 bg-elevated/40">
          <div className="flex items-center gap-2 text-sm font-bold text-fg">
            <SlidersHorizontal size={16} className="text-amber" />
            <span>محاكاة درجات المساقات</span>
          </div>
          <span className="text-xs text-fg-tertiary tabular-nums">
            {rows.length} مساق ({rows.filter((r) => r.included).length} مفعّل)
          </span>
        </div>

        {rows.length === 0 ? (
          <div className="p-8 text-center space-y-3">
            <p className="text-sm text-fg-secondary">لا توجد مساقات في هذا الفصل بعد.</p>
            <Button size="sm" variant="secondary" onClick={addVirtualCourse}>
              <Plus size={14} />
              <span>أضف مساقاً افتراضياً للمحاكاة</span>
            </Button>
          </div>
        ) : (
          <div className="divide-y divide-line-subtle">
            {rows.map((row) => {
              const points = percentageToScalePoints(row.percentage, scale);
              const letter = percentageToLetter(row.percentage);
              const courseExams = row.isVirtual ? [] : exams.filter((e) => e.course_id === row.id);

              return (
                <div
                  key={row.id}
                  className={cn(
                    'flex flex-col gap-3 px-5 py-4 lg:flex-row lg:items-center lg:justify-between transition-opacity',
                    !row.included && 'opacity-50'
                  )}
                >
                  <div className="flex items-center gap-3 min-w-0 lg:w-64">
                    <input
                      type="checkbox"
                      checked={row.included}
                      onChange={(e) => updateRow(row.id, { included: e.target.checked })}
                      aria-label={`تضمين ${row.title}`}
                      className="h-4 w-4 shrink-0 accent-[var(--brand-amber)] cursor-pointer"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      {row.isVirtual ? (
                        <input
                          type="text"
                          value={row.title}
                          onChange={(e) => updateRow(row.id, { title: e.target.value })}
                          className="w-full rounded-lg border border-line bg-canvas px-2 py-1 text-xs font-bold text-fg focus:border-amber focus:outline-none"
                        />
                      ) : (
                        <div className="truncate text-sm font-bold text-fg" title={row.title}>
                          {row.title}
                        </div>
                      )}
                      <div className="flex items-center gap-2">
                        {row.isVirtual ? (
                          <div className="inline-flex items-center gap-1 text-[11px] text-fg-secondary">
                            <input
                              type="number"
                              min={1}
                              max={6}
                              dir="ltr"
                              value={row.credit_hours}
                              onChange={(e) =>
                                updateRow(row.id, { credit_hours: Math.max(1, Math.min(6, Number(e.target.value) || 1)) })
                              }
                              className="w-12 rounded border border-line bg-canvas px-1.5 py-0.5 text-center text-[11px] text-fg tabular-nums bidi-plaintext"
                            />
                            <span>ساعات</span>
                          </div>
                        ) : (
                          <Badge variant="neutral" className="text-[10px] px-1.5 py-0 tabular-nums bidi-plaintext" dir="ltr">
                            {row.credit_hours} CH
                          </Badge>
                        )}
                        {row.isVirtual && (
                          <Badge variant="info" className="text-[10px] px-1.5 py-0">
                            افتراضي
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Slider + Numeric Grade */}
                  <div className="flex flex-1 flex-wrap items-center gap-3 lg:px-4">
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={0.5}
                      value={row.percentage}
                      onChange={(e) => updateRow(row.id, { percentage: Number(e.target.value) })}
                      aria-label={`الدرجة المتوقعة لمساق ${row.title}`}
                      className="flex-1 min-w-32 accent-[var(--brand-amber)] cursor-pointer"
                    />
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step={0.5}
                      dir="ltr"
                      value={row.percentage}
                      onChange={(e) =>
                        updateRow(row.id, {
                          percentage: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                        })
                      }
                      className="w-20 rounded-xl border border-line bg-canvas px-2.5 py-1.5 text-center text-sm font-bold text-fg tabular-nums bidi-plaintext focus:border-amber focus:outline-none"
                    />
                    <Badge
                      variant={row.percentage >= 85 ? 'emerald' : row.percentage >= 70 ? 'amber' : 'coral'}
                      className="min-w-20 justify-center tabular-nums bidi-plaintext"
                      dir="ltr"
                    >
                      {letter} • {scale === 'percentage' ? `${points}%` : points.toFixed(2)}
                    </Badge>
                  </div>

                  {/* Target & Final Calc Actions */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <div className="inline-flex items-center gap-1 text-[11px] text-fg-tertiary">
                      <span>الهدف:</span>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step={1}
                        dir="ltr"
                        value={row.target_grade}
                        onChange={(e) =>
                          updateRow(row.id, {
                            target_grade: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                          })
                        }
                        aria-label={`الهدف لمساق ${row.title}`}
                        className="w-14 rounded-lg border border-line bg-canvas px-1.5 py-1 text-center text-xs text-fg tabular-nums bidi-plaintext focus:border-amber focus:outline-none"
                      />
                    </div>

                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setCalcRow({ row, exams: courseExams })}
                    >
                      <Calculator size={13} className="text-amber" />
                      <span>حاسبة النهائي</span>
                    </Button>

                    {row.isVirtual && (
                      <Button
                        variant="icon"
                        className="text-danger hover:bg-danger-soft"
                        aria-label="حذف المساق الافتراضي"
                        onClick={() => removeVirtualCourse(row.id)}
                      >
                        <Trash2 size={14} />
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <FinalScoreCalculator
        open={Boolean(calcRow)}
        onOpenChange={(open) => !open && setCalcRow(null)}
        course={calcRow?.row || null}
        exams={calcRow?.exams || []}
        onApplyTarget={(target) => {
          if (calcRow?.row) updateRow(calcRow.row.id, { target_grade: target });
        }}
      />
    </div>
  );
}

export default function GpaSimulatorPage() {
  const { user, profile, refreshAuthProfile } = useAuth();
  const navigate = useNavigate();
  const [selectedSemesterId, setSelectedSemesterId] = useState(null);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.gpaData(user?.id, selectedSemesterId || 'current'),
    queryFn: async () => {
      const res = await fetchGpaSimulatorData(user?.id, selectedSemesterId);
      if (res.error) throw res.error;
      return res;
    },
    enabled: Boolean(user?.id),
  });

  if (isLoading) return <PageSkeleton cards={3} />;
  if (error) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <ErrorState title="تعذر تحميل محاكي المعدل" message={error.message} onRetry={refetch} />
      </div>
    );
  }

  const { semesters = [], selectedSemester, courses = [], exams = [] } = data || {};

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2.5 text-2xl font-extrabold text-fg">
            <Calculator size={25} className="text-amber" />
            <span>محاكي المعدل الفصلي والتراكمي</span>
          </h1>
          <p className="mt-1 text-sm text-fg-secondary">
            جرّب سيناريوهات درجاتك بالنظام المئوي أو 4.0 أو 5.0 واحسب الدرجة المطلوبة في النهائي بدقة.
          </p>
        </div>
      </header>

      {!selectedSemester ? (
        <EmptyState
          icon={<GraduationCap size={30} />}
          title="لا يوجد فصل دراسي بعد"
          description="أنشئ فصلاً دراسياً وأضف مساقاتك لتبدأ محاكاة معدلك الفصلي والتراكمي."
          action={<Button onClick={() => navigate('/semesters')}>إدارة الفصول الدراسية</Button>}
        />
      ) : (
        <GpaSimulatorWorkspace
          key={`${selectedSemester.id}-${courses.length}-${profile?.grading_scale || 'percentage'}`}
          semesters={semesters}
          selectedSemester={selectedSemester}
          onSelectSemester={(id) => setSelectedSemesterId(id)}
          initialCourses={courses}
          exams={exams}
          profile={profile}
          userId={user?.id}
          refreshAuthProfile={refreshAuthProfile}
        />
      )}
    </div>
  );
}
