import { describe, it, expect } from 'vitest';
import {
  escapeIcsText,
  formatIcsDateUtc,
  formatIcsDateOnly,
  buildClassSchedulesIcs,
  buildAssessmentsIcs,
  buildWeeklyStudySessionsIcs,
  buildGoogleCalendarUrl,
} from '../calendarExport.js';

describe('calendarExport utilities', () => {
  it('escapes RFC 5545 special characters properly', () => {
    expect(escapeIcsText('A; B, C\\D\nLine 2')).toBe('A\\; B\\, C\\\\D\\nLine 2');
    expect(escapeIcsText(null)).toBe('');
  });

  it('formats UTC timestamps and all-day dates cleanly', () => {
    expect(formatIcsDateUtc(new Date('2026-09-20T14:30:05.000Z'))).toBe('20260920T143005Z');
    expect(formatIcsDateOnly('2026-09-20')).toBe('20260920');
  });

  it('builds a valid CRLF RFC 5545 calendar with weekly recurring classes', () => {
    const ics = buildClassSchedulesIcs(
      [
        {
          id: 'cls-1',
          day_of_week: 'monday',
          start_time: '09:00:00',
          end_time: '10:30:00',
          session_type: 'lecture',
          location: 'K302',
          courses: { title: 'Algorithms' },
        },
      ],
      { title: 'Fall 2026', start_date: '2026-09-01', end_date: '2026-12-20' }
    );

    expect(ics).toContain('BEGIN:VCALENDAR\r\n');
    expect(ics).toContain('RRULE:FREQ=WEEKLY;BYDAY=MO;UNTIL=20261220T235959Z');
    expect(ics).toContain('LOCATION:K302');
    expect(ics).toContain('SUMMARY:محاضرة: Algorithms');
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
  });

  it('exports dated assessments and skips undated ones', () => {
    const ics = buildAssessmentsIcs(
      [
        { id: 'e1', category: 'exam', title: 'Midterm', date: '2026-10-15', weight: 30 },
        { id: 'a1', category: 'assignment', title: 'Undated Task', date: null },
      ],
      'Operating Systems'
    );

    expect(ics).toContain('DTSTART;VALUE=DATE:20261015');
    expect(ics).toContain('DTEND;VALUE=DATE:20261016');
    expect(ics).toContain('SUMMARY:اختبار: Midterm (Operating Systems)');
    expect(ics).not.toContain('Undated Task');
  });

  it('builds weekly study sessions ICS excluding skipped/missed sessions', () => {
    const ics = buildWeeklyStudySessionsIcs(
      [
        {
          id: 's1',
          course_id: 'c1',
          status: 'planned',
          scheduled_start: '2026-09-20T13:00:00.000Z',
          scheduled_end: '2026-09-20T13:45:00.000Z',
          notes: JSON.stringify({ courseTitle: 'DB', topicTitle: 'SQL Joins' }),
        },
        {
          id: 's2',
          course_id: 'c1',
          status: 'missed',
          scheduled_start: '2026-09-21T13:00:00.000Z',
          scheduled_end: '2026-09-21T13:45:00.000Z',
        },
      ],
      [{ id: 'c1', title: 'DB' }]
    );

    expect(ics).toContain('mihwar-session-s1@mih-war.tech');
    expect(ics).not.toContain('mihwar-session-s2@mih-war.tech');
    expect(ics).toContain('SQL Joins');
  });

  it('generates safe Google Calendar template URLs for timed and all-day events', () => {
    const timed = buildGoogleCalendarUrl({
      title: 'Study Session',
      startDate: '2026-09-20T13:00:00.000Z',
      endDate: '2026-09-20T13:50:00.000Z',
      details: 'Focus',
    });
    expect(timed.startsWith('https://calendar.google.com/calendar/render?')).toBe(true);
    expect(timed).toContain('dates=20260920T130000Z%2F20260920T135000Z');

    const allDay = buildGoogleCalendarUrl({
      title: 'Final Exam',
      startDate: '2026-12-10',
      allDay: true,
    });
    expect(allDay).toContain('dates=20261210%2F20261211');
  });
});
