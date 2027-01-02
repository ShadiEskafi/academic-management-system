import { describe, it, expect, vi } from 'vitest';

vi.mock('../../api/supabaseClient.js', () => ({ supabase: {} }));

const {
  formatLocalDateYMD,
  isAutoPlannedSession,
  generateWeeklyPlanAlgorithm,
  calculateCoursePriorityScore,
} = await import('../studyPlanner.js');

describe('studyPlanner utilities', () => {
  it('formats local dates without UTC day shift', () => {
    expect(formatLocalDateYMD(new Date(2026, 8, 20, 0, 0, 0))).toBe('2026-09-20');
    expect(formatLocalDateYMD(new Date(2026, 0, 5, 23, 59, 0))).toBe('2026-01-05');
  });

  it('distinguishes auto-planned sessions from manual, live, and completed sessions', () => {
    expect(isAutoPlannedSession({ status: 'planned', notes: JSON.stringify({ is_auto: true }) })).toBe(true);
    expect(isAutoPlannedSession({ status: 'planned', notes: null })).toBe(true);
    expect(isAutoPlannedSession({ status: 'planned', notes: JSON.stringify({ is_manual: true }) })).toBe(false);
    expect(isAutoPlannedSession({ status: 'planned', notes: JSON.stringify({ is_live: true }) })).toBe(false);
    expect(isAutoPlannedSession({ status: 'completed', notes: JSON.stringify({ is_auto: true }) })).toBe(false);
  });

  it('regenerates auto slots cleanly while preserving completed and manual conflicts', () => {
    const weekStart = new Date(2026, 8, 20, 0, 0, 0);
    const slots = [
      { day_of_week: 'sunday', start_time: '16:00:00', end_time: '18:00:00' },
      { day_of_week: 'monday', start_time: '16:00:00', end_time: '18:00:00' },
    ];
    const courses = [
      { id: 'c1', title: 'DS', difficulty: 'hard', credit_hours: 4, totalTopics: 10, completedTopics: 2 },
      { id: 'c2', title: 'OS', difficulty: 'medium', credit_hours: 3, totalTopics: 10, completedTopics: 5 },
    ];

    const run1 = generateWeeklyPlanAlgorithm({
      weekStartDate: weekStart,
      availabilitySlots: slots,
      courses,
      existingSessions: [],
      today: weekStart,
    });
    expect(run1.plannedSessions.length).toBe(4);

    const sunStart = new Date(2026, 8, 20, 16, 0, 0).toISOString();
    const sunEnd = new Date(2026, 8, 20, 16, 50, 0).toISOString();
    const monStart = new Date(2026, 8, 21, 16, 0, 0).toISOString();
    const monEnd = new Date(2026, 8, 21, 16, 50, 0).toISOString();

    const existingSessions = [
      ...run1.plannedSessions.map((s, i) => ({
        ...s,
        id: `auto-${i}`,
        status: 'planned',
        notes: JSON.stringify({ is_auto: true }),
      })),
      { id: 'done-1', status: 'completed', scheduled_start: sunStart, scheduled_end: sunEnd, notes: '{}' },
      {
        id: 'manual-1',
        status: 'planned',
        scheduled_start: monStart,
        scheduled_end: monEnd,
        notes: JSON.stringify({ is_manual: true }),
      },
    ];

    const run2 = generateWeeklyPlanAlgorithm({
      weekStartDate: weekStart,
      availabilitySlots: slots,
      courses,
      existingSessions,
      today: weekStart,
    });

    expect(run2.plannedSessions.length).toBe(2);
    expect(run2.plannedSessions.every((s) => !(s.scheduled_start === sunStart && s.scheduled_end === sunEnd))).toBe(true);
    expect(run2.plannedSessions.every((s) => !(s.scheduled_start === monStart && s.scheduled_end === monEnd))).toBe(true);
  });

  it('weights exam score by exam.weight and type fallback', () => {
    const today = new Date(2026, 8, 20);
    const heavyFinal = calculateCoursePriorityScore(
      { id: 'c1', difficulty: 'medium', credit_hours: 3, totalTopics: 10, completedTopics: 5 },
      { today, exams: [{ course_id: 'c1', exam_date: '2026-09-24', exam_type: 'final', weight: 50 }] }
    );
    const lightQuiz = calculateCoursePriorityScore(
      { id: 'c2', difficulty: 'medium', credit_hours: 3, totalTopics: 10, completedTopics: 5 },
      { today, exams: [{ course_id: 'c2', exam_date: '2026-09-24', exam_type: 'quiz', weight: 5 }] }
    );

    expect(heavyFinal.breakdown.examScore).toBeGreaterThan(lightQuiz.breakdown.examScore);
    expect(heavyFinal.score).toBeGreaterThan(lightQuiz.score);
    expect(heavyFinal.reasonBadgeText).toBe('امتحان قريب');
  });

  it('factors credit hours, difficulty, and missed sessions into course priority', () => {
    const today = new Date(2026, 8, 20);
    const heavyCourse = calculateCoursePriorityScore(
      { id: 'c1', difficulty: 'hard', credit_hours: 4, priority: 'high', totalTopics: 10, completedTopics: 2 },
      { today, missedSessionsCount: 2 }
    );
    const lightCourse = calculateCoursePriorityScore(
      { id: 'c2', difficulty: 'easy', credit_hours: 2, priority: 'low', totalTopics: 10, completedTopics: 2 },
      { today, missedSessionsCount: 0 }
    );

    expect(heavyCourse.breakdown.loadScore).toBeGreaterThan(lightCourse.breakdown.loadScore);
    expect(heavyCourse.breakdown.missedScore).toBe(70);
    expect(heavyCourse.score).toBeGreaterThan(lightCourse.score);
  });

  it('allocates more sessions to high-priority courses and avoids fixed class schedules', () => {
    const weekStart = new Date(2026, 8, 20, 0, 0, 0);
    const slots = [
      { day_of_week: 'sunday', start_time: '09:00:00', end_time: '12:00:00' },
      { day_of_week: 'monday', start_time: '09:00:00', end_time: '12:00:00' },
      { day_of_week: 'tuesday', start_time: '09:00:00', end_time: '12:00:00' },
    ];
    // Sunday 09:00-10:00 fixed lecture blocks the first Sunday chunk
    const classSchedules = [
      { day_of_week: 'sunday', start_time: '09:00:00', end_time: '10:00:00' },
    ];
    const courses = [
      { id: 'high', title: 'Algorithms', difficulty: 'hard', credit_hours: 4, totalTopics: 10, completedTopics: 1 },
      { id: 'low', title: 'Elective', difficulty: 'easy', credit_hours: 2, totalTopics: 10, completedTopics: 8 },
    ];
    const exams = [{ course_id: 'high', exam_date: '2026-09-22', exam_type: 'midterm', weight: 40 }];

    const result = generateWeeklyPlanAlgorithm({
      weekStartDate: weekStart,
      availabilitySlots: slots,
      classSchedules,
      courses,
      exams,
      missedCountsByCourse: { high: 2 },
      today: weekStart,
    });

    const highCount = result.plannedSessions.filter((s) => s.course_id === 'high').length;
    const lowCount = result.plannedSessions.filter((s) => s.course_id === 'low').length;
    expect(highCount).toBeGreaterThan(lowCount);

    // Ensure no session overlaps Sunday 09:00-10:00
    const sundayOverlap = result.plannedSessions.some((s) => {
      if (s.dayOfWeek !== 'sunday') return false;
      const start = new Date(s.scheduled_start);
      const end = new Date(s.scheduled_end);
      const sMin = start.getHours() * 60 + start.getMinutes();
      const eMin = end.getHours() * 60 + end.getMinutes();
      return sMin < 600 && eMin > 540;
    });
    expect(sundayOverlap).toBe(false);
    expect(result.courseSummary.find((c) => c.courseId === 'high')?.missedSessionsCount).toBe(2);
  });

  it('respects custom sessionMinutes, breakMinutes, and dailyCap preferences', () => {
    const weekStart = new Date(2026, 8, 20, 0, 0, 0);
    // 100 minutes with 25m session + 5m break => [09:00-09:25, 09:30-09:55, 10:00-10:25, 10:30-10:40?] -> 90m gives 3 exact 25m sessions
    const slots = [{ day_of_week: 'sunday', start_time: '09:00:00', end_time: '10:30:00' }];
    const courses = [{ id: 'c1', title: 'Math', difficulty: 'hard', credit_hours: 3, totalTopics: 5, completedTopics: 0 }];

    const resCap3 = generateWeeklyPlanAlgorithm({
      weekStartDate: weekStart,
      availabilitySlots: slots,
      courses,
      sessionMinutes: 25,
      breakMinutes: 5,
      dailyCap: 3,
      today: weekStart,
    });
    expect(resCap3.plannedSessions).toHaveLength(3);
    expect(resCap3.plannedSessions[0].durationMinutes).toBe(25);

    const resCap1 = generateWeeklyPlanAlgorithm({
      weekStartDate: weekStart,
      availabilitySlots: slots,
      courses,
      sessionMinutes: 25,
      breakMinutes: 5,
      dailyCap: 1,
      today: weekStart,
    });
    expect(resCap1.plannedSessions).toHaveLength(1);
  });
});
