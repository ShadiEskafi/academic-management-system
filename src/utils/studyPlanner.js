// src/utils/studyPlanner.js
// محرك خوارزمية التخطيط والجدولة الذكية الموزونة (Weighted Academic Scheduling Engine)

import { timeToMinutes } from '../api/availability.js';

export const DAYS_INDEX = {
  sunday: 0,
  monday: 1,
  tuesday: 2,
  wednesday: 3,
  thursday: 4,
  friday: 5,
  saturday: 6,
};

export const INDEX_TO_DAY = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

const EXAM_FALLBACK_WEIGHTS = {
  final: 40,
  midterm: 25,
  practical: 15,
  quiz: 10,
};

function clamp(val, min, max) {
  return Math.min(max, Math.max(min, val));
}

/**
 * حساب درجة الأولوية الخماسية الموزونة لكل مادة (Weighted Priority Score)
 * يراعي: وزن الامتحان، قرب التسليم وأولويته، الصعوبة والساعات المعتمدة، المحتوى المتبقي، وتعويض الجلسات الفائتة.
 */
export function calculateCoursePriorityScore(
  course,
  { today = new Date(), exams = [], assignments = [], missedSessionsCount = 0 } = {}
) {
  const courseExams = exams.filter((e) => e.course_id === course.id);
  const courseAssignments = assignments.filter((a) => a.course_id === course.id && a.status !== 'completed');

  // 1. الامتحانات القادمة مع احتساب الوزن النسبي للامتحان (35%)
  let examScore = 0;
  courseExams.forEach((e) => {
    if (!e.exam_date) return;
    const examDate = new Date(e.exam_date);
    const diffDays = Math.ceil((examDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays < 0 || diffDays > 21) return;

    let baseUrgency;
    if (diffDays <= 2) baseUrgency = 100;
    else if (diffDays <= 7) baseUrgency = Math.max(45, 90 - diffDays * 6);
    else if (diffDays <= 14) baseUrgency = 45;
    else baseUrgency = 25;

    const rawWeight = Number(e.weight);
    const effectiveWeight = rawWeight > 0 ? rawWeight : (EXAM_FALLBACK_WEIGHTS[e.exam_type] ?? 20);
    const multiplier = clamp(0.6 + (effectiveWeight / 50) * 0.6, 0.6, 1.25);
    const candidateScore = Math.min(100, Math.round(baseUrgency * multiplier));
    if (candidateScore > examScore) examScore = candidateScore;
  });

  // 2. قرب الواجبات والمشاريع مع تفضيل الأولوية العالية والمشاريع (15%)
  let assignScore = 0;
  courseAssignments.forEach((a) => {
    if (!a.due_date) return;
    const dueDate = new Date(a.due_date);
    const diffDays = Math.ceil((dueDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays < 0 || diffDays > 14) return;

    let baseAssign;
    if (diffDays <= 2) baseAssign = 100;
    else if (diffDays <= 7) baseAssign = Math.max(40, 80 - diffDays * 5);
    else baseAssign = 35;

    const boosted = a.priority === 'high' || a.type === 'project'
      ? Math.min(100, Math.round(baseAssign * 1.15))
      : baseAssign;
    if (boosted > assignScore) assignScore = boosted;
  });

  // 3. عبء المساق: الصعوبة + الساعات المعتمدة + الأولوية الشخصية (20%)
  let diffBase = 60;
  if (course.difficulty === 'hard') diffBase = 100;
  else if (course.difficulty === 'easy') diffBase = 25;

  const creditHours = Number(course.credit_hours) > 0 ? Number(course.credit_hours) : 3;
  const creditScore = clamp((creditHours / 4) * 100, 25, 100);
  const priorityBonus = course.priority === 'high' ? 15 : course.priority === 'low' ? -15 : 0;
  const loadScore = clamp(Math.round(diffBase * 0.55 + creditScore * 0.45 + priorityBonus), 15, 100);

  // 4. المحتوى المتبقي (15%)
  const totalTopics = Number(course.totalTopics) || 0;
  const completedTopics = Number(course.completedTopics) || 0;
  let remScore = 50;
  if (totalTopics > 0) {
    remScore = Math.round((1 - completedTopics / totalTopics) * 100);
  }

  // 5. تعويض الجلسات الفائتة (15%)
  const missedScore = Math.min(100, (Number(missedSessionsCount) || 0) * 35);

  const weightedExam = 0.35 * examScore;
  const weightedAssign = 0.15 * assignScore;
  const weightedDiff = 0.2 * loadScore;
  const weightedRem = 0.15 * remScore;
  const weightedMissed = 0.15 * missedScore;

  const totalScore = Math.round(weightedExam + weightedAssign + weightedDiff + weightedRem + weightedMissed);

  const factors = [
    { key: 'exam', val: weightedExam, badgeText: 'امتحان قريب', priority: 1 },
    { key: 'assign', val: weightedAssign, badgeText: 'تسليم عاجل', priority: 2 },
    { key: 'diff', val: weightedDiff, badgeText: 'عبء مرتفع', priority: 3 },
    { key: 'rem', val: weightedRem, badgeText: 'محتوى متبقي', priority: 4 },
    { key: 'missed', val: weightedMissed, badgeText: 'تدارك تفويت', priority: 5 },
  ];

  factors.sort((a, b) => b.val - a.val || a.priority - b.priority);
  const dominant = factors[0];

  return {
    score: totalScore,
    dominantFactor: dominant.key,
    reasonBadgeText: dominant.badgeText,
    breakdown: {
      examScore,
      assignScore,
      diffScore: loadScore,
      loadScore,
      remScore,
      missedScore,
    },
  };
}

/**
 * تجزئة فترات التفرغ الطويلة إلى فترات قياسية قابلة للتخصيص (الافتراضي: 50 دقيقة دراسة + 15 دقيقة راحة)
 */
export function chunkAvailabilitySlots(slots = [], { sessionMinutes = 50, breakMinutes = 15 } = {}) {
  const chunks = [];
  const targetDur = clamp(Number(sessionMinutes) || 50, 20, 120);
  const restDur = clamp(Number(breakMinutes) >= 0 ? Number(breakMinutes) : 15, 0, 45);
  const minChunk = Math.min(45, targetDur);

  slots.forEach((slot) => {
    const dayKey = slot.day_of_week;
    const startMin = timeToMinutes(slot.start_time);
    const endMin = timeToMinutes(slot.end_time);
    const totalMins = endMin - startMin;

    if (totalMins <= 0) return;

    if (totalMins <= targetDur + 10) {
      chunks.push({
        dayOfWeek: dayKey,
        startMinutes: startMin,
        endMinutes: endMin,
        durationMinutes: totalMins,
      });
    } else {
      let currStart = startMin;
      while (currStart + minChunk <= endMin) {
        const currEnd = Math.min(currStart + targetDur, endMin);
        chunks.push({
          dayOfWeek: dayKey,
          startMinutes: currStart,
          endMinutes: currEnd,
          durationMinutes: currEnd - currStart,
        });
        currStart = currEnd + restDur;
      }
    }
  });

  return chunks.sort((a, b) => {
    const dayDiff = (DAYS_INDEX[a.dayOfWeek] ?? 99) - (DAYS_INDEX[b.dayOfWeek] ?? 99);
    if (dayDiff !== 0) return dayDiff;
    return a.startMinutes - b.startMinutes;
  });
}

/**
 * تحويل دقيقة من بداية اليوم إلى نص وقت HH:MM (مثلاً 540 -> "09:00")
 */
export function minutesToTimeStr(mins) {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/**
 * تنسيق التاريخ بصيغة YYYY-MM-DD بالتوقيت المحلي دون انزياح UTC
 */
export function formatLocalDateYMD(dateInput = new Date()) {
  const d = new Date(dateInput);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * قراءة metadata المخزنة داخل حقل notes بشكل آمن
 */
export function parseSessionNotes(notes) {
  if (!notes) return {};
  if (typeof notes === 'object') return notes;
  try {
    const parsed = JSON.parse(notes);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

/**
 * تمييز الجلسات المولّدة تلقائياً من محرك التخطيط (لاستبدالها عند إعادة التوليد)
 * مع حماية الجلسات المكتملة واليدوية والحية
 */
export function isAutoPlannedSession(session) {
  if (!session || session.status !== 'planned') return false;
  const parsed = parseSessionNotes(session.notes);
  if (parsed.is_live === true || parsed.is_manual === true) return false;
  return true;
}

/**
 * حساب تاريخ بداية الأسبوع (الأحد) بالتوقيت المحلي الصريح
 */
export function getLocalWeekStartDate(dateInput = new Date()) {
  const d = new Date(dateInput);
  const dayIdx = d.getDay();
  d.setDate(d.getDate() - dayIdx);
  d.setHours(0, 0, 0, 0);
  return d;
}

/**
 * دمج تاريخ بداية الأسبوع مع يوم الأسبوع ودقائق البداية والنهاية بـ Local Timezone
 */
export function buildLocalDateTime(weekStartDate, dayOfWeekKey, minutesFromMidnight) {
  const targetDate = new Date(weekStartDate);
  const dayIdx = DAYS_INDEX[dayOfWeekKey] ?? 0;
  targetDate.setDate(targetDate.getDate() + dayIdx);

  const hours = Math.floor(minutesFromMidnight / 60);
  const mins = minutesFromMidnight % 60;
  targetDate.setHours(hours, mins, 0, 0);

  return targetDate;
}

function hasIntervalConflict(candidate, occupiedList) {
  return occupiedList.some((existing) => {
    if (candidate.dayOfWeek !== existing.dayOfWeek) return false;
    return candidate.startMinutes < existing.endMinutes && candidate.endMinutes > existing.startMinutes;
  });
}

/**
 * خوارزمية الجدولة التلقائية الموزونة (True Weighted Deficit Allocation)
 * تحترم المحاضرات الثابتة، الساعات المعتمدة، أوزان الامتحانات، الجلسات الفائتة، والسقف اليومي.
 */
export function generateWeeklyPlanAlgorithm({
  weekStartDate,
  availabilitySlots = [],
  classSchedules = [],
  courses = [],
  exams = [],
  assignments = [],
  existingSessions = [],
  missedCountsByCourse = {},
  dailyCap = 2,
  sessionMinutes = 50,
  breakMinutes = 15,
  today = new Date(),
}) {
  const baseWeekStart = getLocalWeekStartDate(weekStartDate || today);

  // 1. تقييم أولويات جميع المساقات مع احتساب الجلسات الفائتة
  const allEvaluated = courses.map((course) => {
    const missedCount = Number(missedCountsByCourse?.[course.id]) || 0;
    const evalResult = calculateCoursePriorityScore(course, {
      today,
      exams,
      assignments,
      missedSessionsCount: missedCount,
    });
    return {
      ...course,
      missedSessionsCount: missedCount,
      priorityScore: evalResult.score,
      dominantFactor: evalResult.dominantFactor,
      reasonBadgeText: evalResult.reasonBadgeText,
      breakdown: evalResult.breakdown,
    };
  });

  // استبعاد المساقات المكتملة 100% والتي ليس لها امتحانات أو واجبات قريبة
  const filteredActive = allEvaluated.filter((c) => {
    const total = Number(c.totalTopics) || 0;
    const completed = Number(c.completedTopics) || 0;
    const isFinished = total > 0 && completed >= total;
    const hasUrgent = c.breakdown.examScore > 0 || c.breakdown.assignScore > 0;
    return !(isFinished && !hasUrgent);
  });

  const evaluatedCourses = (filteredActive.length > 0 ? filteredActive : allEvaluated).sort(
    (a, b) => b.priorityScore - a.priorityScore
  );

  // 2. الحفاظ على الجلسات المكتملة أو الجزئية السابقة
  const preservedSessions = (existingSessions || []).filter(
    (s) => s.status === 'completed' || s.status === 'partially_completed'
  );

  // 3. بناء الفترات المشغولة: الجلسات غير التلقائية + جدول المحاضرات الثابت
  const occupiedIntervals = [
    ...(existingSessions || [])
      .filter((s) => !isAutoPlannedSession(s))
      .map((s) => {
        const sStart = new Date(s.scheduled_start);
        const sEnd = s.scheduled_end
          ? new Date(s.scheduled_end)
          : new Date(sStart.getTime() + 45 * 60 * 1000);
        const dayKey = INDEX_TO_DAY[sStart.getDay()];
        const startMins = sStart.getHours() * 60 + sStart.getMinutes();
        let endMins = sEnd.getHours() * 60 + sEnd.getMinutes();
        if (endMins <= startMins) endMins = startMins + 45;
        return { dayOfWeek: dayKey, startMinutes: startMins, endMinutes: endMins };
      }),
    ...(classSchedules || [])
      .map((cls) => ({
        dayOfWeek: cls.day_of_week,
        startMinutes: timeToMinutes(cls.start_time),
        endMinutes: timeToMinutes(cls.end_time),
      }))
      .filter((c) => c.endMinutes > c.startMinutes),
  ];

  // 4. تجزئة فترات التفرغ وإزالة أي شريحة تتعارض مع محاضرة أو جلسة ثابتة
  const allChunks = chunkAvailabilitySlots(availabilitySlots, { sessionMinutes, breakMinutes });
  const freeChunks = allChunks.filter((chunk) => !hasIntervalConflict(chunk, occupiedIntervals));

  if (evaluatedCourses.length === 0 || freeChunks.length === 0) {
    return {
      plannedSessions: [],
      preservedSessions,
      underScheduledCourses: evaluatedCourses
        .filter((c) => c.priorityScore >= 60)
        .map((c) => ({
          courseId: c.id,
          title: c.title,
          scheduledMinutes: 0,
          priorityScore: c.priorityScore,
        })),
      courseSummary: evaluatedCourses.map((c) => ({
        courseId: c.id,
        title: c.title,
        priorityScore: c.priorityScore,
        reasonBadgeText: c.reasonBadgeText,
        missedSessionsCount: c.missedSessionsCount,
        assignedSessions: 0,
        scheduledMinutes: 0,
      })),
      totalPlannedSessions: 0,
    };
  }

  // 5. حساب الحصة النسبية المثالية (Ideal Quota) لكل مساق
  const weights = evaluatedCourses.map((c) => {
    const ch = Math.min(5, Math.max(1, Number(c.credit_hours) || 3));
    return Math.max(10, c.priorityScore) * (0.75 + 0.25 * (ch / 3));
  });
  const totalWeight = weights.reduce((sum, w) => sum + w, 0) || 1;
  const targetQuotas = {};
  const assignedCounts = {};
  evaluatedCourses.forEach((c, i) => {
    targetQuotas[c.id] = (weights[i] / totalWeight) * freeChunks.length;
    assignedCounts[c.id] = 0;
  });

  const dailyCourseCounts = {};
  const lastCourseByDay = {};
  const generatedPlannedSessions = [];
  const underScheduledMap = {};

  freeChunks.forEach((chunk) => {
    const dayKey = chunk.dayOfWeek;
    if (hasIntervalConflict(chunk, occupiedIntervals)) return;

    const eligible = evaluatedCourses.filter(
      (c) => (dailyCourseCounts[`${dayKey}_${c.id}`] || 0) < dailyCap
    );
    if (eligible.length === 0) return;

    const prevCourseId = lastCourseByDay[dayKey];
    const hasAltWithDeficit = eligible.some(
      (c) => c.id !== prevCourseId && targetQuotas[c.id] - assignedCounts[c.id] > 0
    );
    const pool = hasAltWithDeficit
      ? eligible.filter((c) => c.id !== prevCourseId)
      : eligible;

    pool.sort((a, b) => {
      const defA = targetQuotas[a.id] - assignedCounts[a.id];
      const defB = targetQuotas[b.id] - assignedCounts[b.id];
      if (Math.abs(defB - defA) > 1e-9) return defB - defA;
      return b.priorityScore - a.priorityScore;
    });

    const selectedCourse = pool[0];
    if (!selectedCourse) return;

    assignedCounts[selectedCourse.id] += 1;
    dailyCourseCounts[`${dayKey}_${selectedCourse.id}`] =
      (dailyCourseCounts[`${dayKey}_${selectedCourse.id}`] || 0) + 1;
    lastCourseByDay[dayKey] = selectedCourse.id;

    occupiedIntervals.push({
      dayOfWeek: dayKey,
      startMinutes: chunk.startMinutes,
      endMinutes: chunk.endMinutes,
    });

    const scheduledStart = buildLocalDateTime(baseWeekStart, dayKey, chunk.startMinutes);
    const scheduledEnd = buildLocalDateTime(baseWeekStart, dayKey, chunk.endMinutes);

    const targetTopic = selectedCourse.current_topic || {
      id: selectedCourse.current_position_topic_id || null,
      title: selectedCourse.current_position_topic_title || 'مذاكرة وتغطية المادة',
    };

    generatedPlannedSessions.push({
      course_id: selectedCourse.id,
      courseTitle: selectedCourse.title,
      courseColor: selectedCourse.color || '#F5A622',
      topic_id: targetTopic.id,
      topicTitle: targetTopic.title || 'مذاكرة وتغطية المادة',
      scheduled_start: scheduledStart.toISOString(),
      scheduled_end: scheduledEnd.toISOString(),
      status: 'planned',
      reasonBadgeText: selectedCourse.reasonBadgeText,
      durationMinutes: chunk.durationMinutes,
      dayOfWeek: dayKey,
      formattedTimeRange: `${minutesToTimeStr(chunk.startMinutes)} - ${minutesToTimeStr(chunk.endMinutes)}`,
    });

    underScheduledMap[selectedCourse.id] =
      (underScheduledMap[selectedCourse.id] || 0) + chunk.durationMinutes;
  });

  const underScheduledCourses = evaluatedCourses
    .filter((c) => c.priorityScore >= 60 && (underScheduledMap[c.id] || 0) < 90)
    .map((c) => ({
      courseId: c.id,
      title: c.title,
      scheduledMinutes: underScheduledMap[c.id] || 0,
      priorityScore: c.priorityScore,
    }));

  const courseSummary = evaluatedCourses.map((c) => ({
    courseId: c.id,
    title: c.title,
    priorityScore: c.priorityScore,
    reasonBadgeText: c.reasonBadgeText,
    missedSessionsCount: c.missedSessionsCount,
    assignedSessions: assignedCounts[c.id] || 0,
    scheduledMinutes: underScheduledMap[c.id] || 0,
  }));

  return {
    plannedSessions: generatedPlannedSessions,
    preservedSessions,
    underScheduledCourses,
    courseSummary,
    totalPlannedSessions: generatedPlannedSessions.length,
  };
}
