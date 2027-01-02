// src/utils/gpa.js
// محرك محاكاة المعدل الفصلي والتراكمي وحاسبة درجة النهائي (Pure JS — قابلة للاختبار)

export const GRADING_SCALES = {
  percentage: { key: 'percentage', label: 'النظام المئوي', shortLabel: '100%', max: 100, decimals: 2, suffix: '%' },
  gpa_4: { key: 'gpa_4', label: 'نظام 4.0', shortLabel: '4.0', max: 4, decimals: 2, suffix: '/ 4.0' },
  gpa_5: { key: 'gpa_5', label: 'نظام 5.0', shortLabel: '5.0', max: 5, decimals: 2, suffix: '/ 5.0' },
};

function clamp(val, min, max) {
  return Math.min(max, Math.max(min, val));
}

function roundTo(val, decimals = 2) {
  const f = 10 ** decimals;
  return Math.round(val * f) / f;
}

export function percentageToLetter(pct) {
  const p = clamp(Number(pct) || 0, 0, 100);
  if (p >= 95) return 'A+';
  if (p >= 90) return 'A';
  if (p >= 85) return 'B+';
  if (p >= 80) return 'B';
  if (p >= 75) return 'C+';
  if (p >= 70) return 'C';
  if (p >= 65) return 'D+';
  if (p >= 60) return 'D';
  return 'F';
}

export function percentageToScalePoints(pct, scale = 'percentage') {
  const p = clamp(Number(pct) || 0, 0, 100);
  if (scale === 'gpa_4') {
    if (p >= 95) return 4.0;
    if (p >= 90) return 3.75;
    if (p >= 85) return 3.5;
    if (p >= 80) return 3.0;
    if (p >= 75) return 2.5;
    if (p >= 70) return 2.0;
    if (p >= 65) return 1.5;
    if (p >= 60) return 1.0;
    return 0.0;
  }
  if (scale === 'gpa_5') {
    if (p >= 95) return 5.0;
    if (p >= 90) return 4.75;
    if (p >= 85) return 4.5;
    if (p >= 80) return 4.0;
    if (p >= 75) return 3.5;
    if (p >= 70) return 3.0;
    if (p >= 65) return 2.5;
    if (p >= 60) return 2.0;
    return 1.0;
  }
  return roundTo(p, 2);
}

function normalizeToPercentageBand(value, scale = 'percentage') {
  const v = Number(value);
  if (!Number.isFinite(v) || v < 0) return 0;
  if (scale === 'gpa_4') {
    if (v >= 3.75) return 95;
    if (v >= 3.5) return 90;
    if (v >= 3.0) return 85;
    if (v >= 2.5) return 80;
    if (v >= 2.0) return 75;
    if (v >= 1.5) return 70;
    if (v >= 1.0) return 60;
    return 50;
  }
  if (scale === 'gpa_5') {
    if (v >= 4.75) return 95;
    if (v >= 4.5) return 90;
    if (v >= 4.0) return 85;
    if (v >= 3.5) return 80;
    if (v >= 3.0) return 75;
    if (v >= 2.5) return 70;
    if (v >= 2.0) return 60;
    return 50;
  }
  return clamp(v, 0, 100);
}

export function getAcademicStanding(value, scale = 'percentage') {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) {
    return { label: 'غير محسوب', variant: 'neutral' };
  }
  const band = normalizeToPercentageBand(value, scale);
  if (band >= 95) return { label: 'امتياز مع مرتبة الشرف', variant: 'emerald' };
  if (band >= 90) return { label: 'امتياز', variant: 'emerald' };
  if (band >= 80) return { label: 'جيد جداً', variant: 'info' };
  if (band >= 70) return { label: 'جيد', variant: 'amber' };
  if (band >= 60) return { label: 'مقبول', variant: 'amber' };
  return { label: 'إنذار أكاديمي', variant: 'coral' };
}

export function calculateSemesterGpa(rows = [], scale = 'percentage') {
  let weightedSum = 0;
  let totalCredits = 0;
  let gradedCount = 0;

  for (const row of rows) {
    if (row?.included === false) continue;
    const credits = Number(row?.credit_hours);
    const pct = row?.percentage;
    if (!Number.isFinite(credits) || credits <= 0) continue;
    if (pct === null || pct === undefined || pct === '' || !Number.isFinite(Number(pct))) continue;

    const points = percentageToScalePoints(Number(pct), scale);
    weightedSum += points * credits;
    totalCredits += credits;
    gradedCount += 1;
  }

  if (totalCredits === 0) {
    return {
      semesterGpa: null,
      totalCredits: 0,
      gradedCount: 0,
      standing: getAcademicStanding(null, scale),
    };
  }

  const semesterGpa = roundTo(weightedSum / totalCredits, 2);
  return {
    semesterGpa,
    totalCredits,
    gradedCount,
    standing: getAcademicStanding(semesterGpa, scale),
  };
}

export function calculateCumulativeGpa({
  priorGpa,
  priorCredits = 0,
  semesterGpa,
  semesterCredits = 0,
  scale = 'percentage',
}) {
  const max = GRADING_SCALES[scale]?.max ?? 100;
  const pCredits = Math.max(0, Number(priorCredits) || 0);
  const sCredits = Math.max(0, Number(semesterCredits) || 0);
  const hasPrior =
    pCredits > 0 && priorGpa !== null && priorGpa !== undefined && priorGpa !== '' && Number.isFinite(Number(priorGpa));
  const safePriorGpa = hasPrior ? clamp(Number(priorGpa), 0, max) : 0;
  const hasSem =
    sCredits > 0 && semesterGpa !== null && semesterGpa !== undefined && Number.isFinite(Number(semesterGpa));

  if (!hasPrior && !hasSem) {
    return {
      cumulativeGpa: null,
      totalCredits: 0,
      delta: null,
      standing: getAcademicStanding(null, scale),
    };
  }

  const totalCredits = (hasPrior ? pCredits : 0) + (hasSem ? sCredits : 0);
  const weightedTotal =
    (hasPrior ? safePriorGpa * pCredits : 0) + (hasSem ? Number(semesterGpa) * sCredits : 0);
  const cumulativeGpa = roundTo(weightedTotal / totalCredits, 2);
  const delta = hasPrior && hasSem ? roundTo(cumulativeGpa - safePriorGpa, 2) : null;

  return {
    cumulativeGpa,
    totalCredits,
    delta,
    standing: getAcademicStanding(cumulativeGpa, scale),
  };
}

export function computeCourseExamsSummary(exams = []) {
  let earnedWeightedPoints = 0;
  let gradedWeight = 0;
  let totalDefinedWeight = 0;
  let gradedExamsCount = 0;

  for (const exam of exams) {
    const weight = Number(exam?.weight);
    if (!Number.isFinite(weight) || weight <= 0) continue;
    totalDefinedWeight += weight;

    const score = exam?.obtained_score;
    if (score !== null && score !== undefined && score !== '' && Number.isFinite(Number(score))) {
      earnedWeightedPoints += (clamp(Number(score), 0, 100) * weight) / 100;
      gradedWeight += weight;
      gradedExamsCount += 1;
    }
  }

  return {
    earnedWeightedPoints: roundTo(earnedWeightedPoints, 2),
    gradedWeight: roundTo(gradedWeight, 2),
    totalDefinedWeight: roundTo(totalDefinedWeight, 2),
    gradedExamsCount,
  };
}

export function calculateNeededFinalScore({
  earnedWeightedPoints = 0,
  completedWeight = 0,
  remainingWeight = undefined,
  targetPercentage = 90,
}) {
  const earned = Math.max(0, Number(earnedWeightedPoints) || 0);
  const completed = clamp(Number(completedWeight) || 0, 0, 100);
  const remaining =
    remainingWeight === undefined || remainingWeight === null || remainingWeight === ''
      ? Math.max(0, 100 - completed)
      : clamp(Number(remainingWeight) || 0, 0, 100);
  const target = clamp(Number(targetPercentage) || 0, 0, 100);
  const maxPossiblePercentage = roundTo(Math.min(100, earned + remaining), 2);

  if (earned >= target) {
    return { neededPercent: 0, maxPossiblePercentage, status: 'achieved' };
  }

  if (remaining <= 0) {
    return { neededPercent: null, maxPossiblePercentage, status: 'impossible' };
  }

  const neededPercent = roundTo(((target - earned) / remaining) * 100, 2);

  let status = 'realistic';
  if (neededPercent > 100) status = 'impossible';
  else if (neededPercent > 85) status = 'challenging';
  else if (neededPercent <= 0) status = 'achieved';

  return {
    neededPercent,
    maxPossiblePercentage,
    status,
  };
}
