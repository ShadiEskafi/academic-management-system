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
      { id: 'c1', title: 'DS', difficulty: 'hard', totalTopics: 10, completedTopics: 2 },
      { id: 'c2', title: 'OS', difficulty: 'medium', totalTopics: 10, completedTopics: 5 },
    ];

    const run1 = generateWeeklyPlanAlgorithm({
      weekStartDate: weekStart,
      availabilitySlots: slots,
      courses,
      existingSessions: [],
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
    });

    expect(run2.plannedSessions.length).toBe(2);
    expect(run2.plannedSessions.every((s) => !(s.scheduled_start === sunStart && s.scheduled_end === sunEnd))).toBe(true);
    expect(run2.plannedSessions.every((s) => !(s.scheduled_start === monStart && s.scheduled_end === monEnd))).toBe(true);
  });

  it('gives higher priority score to courses with imminent exams', () => {
    const today = new Date(2026, 8, 20);
    const urgent = calculateCoursePriorityScore(
      { id: 'c1', difficulty: 'hard', totalTopics: 10, completedTopics: 0 },
      { today, exams: [{ course_id: 'c1', exam_date: '2026-09-21' }], assignments: [] }
    );
    const relaxed = calculateCoursePriorityScore(
      { id: 'c2', difficulty: 'easy', totalTopics: 10, completedTopics: 8 },
      { today, exams: [], assignments: [] }
    );
    expect(urgent.score).toBeGreaterThan(relaxed.score);
    expect(urgent.reasonBadgeText).toBe('امتحان قريب');
  });
});
