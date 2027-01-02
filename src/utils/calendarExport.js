// src/utils/calendarExport.js
// تصدير التقويم المعياري RFC 5545 (.ics) وروابط Google Calendar (Pure JS — قابلة للاختبار)

const DAY_TO_ICS = {
  sunday: 'SU',
  monday: 'MO',
  tuesday: 'TU',
  wednesday: 'WE',
  thursday: 'TH',
  friday: 'FR',
  saturday: 'SA',
};

const DAY_TO_INDEX = {
  sunday: 0,
  monday: 1,
  tuesday: 2,
  wednesday: 3,
  thursday: 4,
  friday: 5,
  saturday: 6,
};

export function escapeIcsText(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

export function formatIcsDateUtc(dateInput) {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  const ss = String(d.getUTCSeconds()).padStart(2, '0');
  return `${y}${m}${day}T${hh}${mm}${ss}Z`;
}

export function formatIcsDateLocal(dateInput) {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `${y}${m}${day}T${hh}${mm}${ss}`;
}

export function formatIcsDateOnly(ymdInput) {
  if (!ymdInput) return '';
  const clean = String(ymdInput).slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    return clean.replace(/-/g, '');
  }
  const d = new Date(ymdInput);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
}

function addDaysYmd(ymdStr, days = 1) {
  const parts = String(ymdStr).slice(0, 10).split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return '';
  const d = new Date(parts[0], parts[1] - 1, parts[2] + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function parseTimeToHM(timeStr) {
  if (!timeStr) return { h: 9, m: 0 };
  const clean = String(timeStr).split('+')[0].trim();
  const [h, m] = clean.split(':').map((n) => parseInt(n, 10) || 0);
  return { h, m };
}

export function buildIcsCalendar({ calendarName = 'مِحْوَر', events = [] }) {
  const nowStamp = formatIcsDateUtc(new Date());
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Mihwar OS//Academic Calendar//AR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(calendarName)}`,
  ];

  events.forEach((ev, idx) => {
    if (!ev || !ev.summary) return;
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${ev.uid || `mihwar-${idx}-${nowStamp}@mih-war.tech`}`);
    lines.push(`DTSTAMP:${nowStamp}`);

    if (ev.allDay && ev.startDateOnly) {
      lines.push(`DTSTART;VALUE=DATE:${formatIcsDateOnly(ev.startDateOnly)}`);
      const endOnly = ev.endDateOnly || addDaysYmd(ev.startDateOnly, 1);
      if (endOnly) {
        lines.push(`DTEND;VALUE=DATE:${formatIcsDateOnly(endOnly)}`);
      }
    } else if (ev.localFloating && ev.start && ev.end) {
      lines.push(`DTSTART:${formatIcsDateLocal(ev.start)}`);
      lines.push(`DTEND:${formatIcsDateLocal(ev.end)}`);
    } else if (ev.start && ev.end) {
      lines.push(`DTSTART:${formatIcsDateUtc(ev.start)}`);
      lines.push(`DTEND:${formatIcsDateUtc(ev.end)}`);
    } else {
      lines.pop(); // discard incomplete VEVENT
      return;
    }

    lines.push(`SUMMARY:${escapeIcsText(ev.summary)}`);
    if (ev.description) lines.push(`DESCRIPTION:${escapeIcsText(ev.description)}`);
    if (ev.location) lines.push(`LOCATION:${escapeIcsText(ev.location)}`);
    if (ev.rrule) lines.push(`RRULE:${ev.rrule}`);
    lines.push('END:VEVENT');
  });

  lines.push('END:VCALENDAR');
  return `${lines.join('\r\n')}\r\n`;
}

export function buildWeeklyStudySessionsIcs(sessions = [], courses = []) {
  const courseMap = new Map(courses.map((c) => [c.id, c.title]));
  const events = sessions
    .filter((s) => s.status !== 'skipped' && s.status !== 'missed' && s.scheduled_start)
    .map((s) => {
      let meta = {};
      if (s.notes) {
        try {
          meta = typeof s.notes === 'object' ? s.notes : JSON.parse(s.notes);
        } catch {}
      }
      const courseTitle = meta.courseTitle || courseMap.get(s.course_id) || 'مساق دراسي';
      const topicTitle = meta.topicTitle || 'مذاكرة مركزة';
      const start = new Date(s.scheduled_start);
      const end = s.scheduled_end ? new Date(s.scheduled_end) : new Date(start.getTime() + 45 * 60000);
      return {
        uid: `mihwar-session-${s.id}@mih-war.tech`,
        summary: `مذاكرة: ${courseTitle} — ${topicTitle}`,
        description: meta.userNotes || 'جلسة مجدولة عبر منصة مِحْوَر.',
        start,
        end,
      };
    });

  return buildIcsCalendar({ calendarName: 'مِحْوَر - جدول المذاكرة الأسبوعي', events });
}

export function buildClassSchedulesIcs(classSchedules = [], semester = null) {
  const baseStart = semester?.start_date ? new Date(`${semester.start_date}T00:00:00`) : new Date();
  const untilDate = semester?.end_date
    ? new Date(`${semester.end_date}T23:59:59Z`)
    : new Date(baseStart.getTime() + 120 * 24 * 60 * 60 * 1000);
  const untilUtc = formatIcsDateUtc(untilDate);

  const typeLabels = {
    lecture: 'محاضرة',
    lab: 'معمل',
    tutorial: 'تمارين / مناقشة',
  };

  const events = classSchedules.map((cls) => {
    const targetDayIdx = DAY_TO_INDEX[cls.day_of_week] ?? 0;
    const byDay = DAY_TO_ICS[cls.day_of_week] || 'SU';
    const firstDate = new Date(baseStart);
    const diff = (targetDayIdx - firstDate.getDay() + 7) % 7;
    firstDate.setDate(firstDate.getDate() + diff);

    const { h: sh, m: sm } = parseTimeToHM(cls.start_time);
    const { h: eh, m: em } = parseTimeToHM(cls.end_time);
    const start = new Date(firstDate.getFullYear(), firstDate.getMonth(), firstDate.getDate(), sh, sm, 0);
    const end = new Date(firstDate.getFullYear(), firstDate.getMonth(), firstDate.getDate(), eh, em, 0);

    const courseTitle = cls.courses?.title || 'مساق دراسي';
    const typeLabel = typeLabels[cls.session_type] || 'محاضرة';

    return {
      uid: `mihwar-class-${cls.id}@mih-war.tech`,
      summary: `${typeLabel}: ${courseTitle}`,
      description: `جدول المحاضرات الثابت${semester?.title ? ` — ${semester.title}` : ''}`,
      location: cls.location || '',
      start,
      end,
      localFloating: true,
      rrule: `FREQ=WEEKLY;BYDAY=${byDay};UNTIL=${untilUtc}`,
    };
  });

  return buildIcsCalendar({
    calendarName: `مِحْوَر - جدول المحاضرات${semester?.title ? ` (${semester.title})` : ''}`,
    events,
  });
}

export function buildAssessmentsIcs(assessments = [], courseTitle = '') {
  const events = assessments
    .filter((a) => Boolean(a.date))
    .map((a) => {
      const label = a.category === 'exam' ? 'اختبار' : 'تسليم';
      const weightText = a.category === 'exam' && a.weight ? ` — الوزن: ${a.weight}%` : '';
      return {
        uid: `mihwar-${a.category || 'task'}-${a.id}@mih-war.tech`,
        summary: `${label}: ${a.title}${courseTitle ? ` (${courseTitle})` : ''}`,
        description: `مساق ${courseTitle || 'دراسي'}${weightText}`,
        allDay: true,
        startDateOnly: a.date,
      };
    });

  return buildIcsCalendar({
    calendarName: `مِحْوَر - استحقاقات ${courseTitle || 'المساق'}`,
    events,
  });
}

export function buildGoogleCalendarUrl({
  title,
  startDate,
  endDate,
  allDay = false,
  details = '',
  location = '',
}) {
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: title || 'حدث من مِحْوَر',
  });

  if (allDay) {
    const startOnly = formatIcsDateOnly(startDate);
    const endOnly = endDate ? formatIcsDateOnly(endDate) : formatIcsDateOnly(addDaysYmd(startDate, 1));
    if (startOnly && endOnly) params.set('dates', `${startOnly}/${endOnly}`);
  } else {
    const startUtc = formatIcsDateUtc(startDate);
    const endUtc = formatIcsDateUtc(endDate || new Date(new Date(startDate).getTime() + 45 * 60000));
    if (startUtc && endUtc) params.set('dates', `${startUtc}/${endUtc}`);
  }

  if (details) params.set('details', details);
  if (location) params.set('location', location);

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function downloadIcsFile(filename, icsContent) {
  if (typeof document === 'undefined' || !icsContent) return;
  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.ics') ? filename : `${filename}.ics`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
