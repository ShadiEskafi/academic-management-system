// src/utils/timetable.js
// دوال حساب أوقات التفرغ تلقائياً من جدول المحاضرات الثابت (Pure JS — قابلة للاختبار)

import {
  DAYS_OF_WEEK,
  timeToMinutes,
  hasSlotOverlap,
} from '../api/availability.js';
import { minutesToTimeStr } from './studyPlanner.js';

export const CLASS_SESSION_TYPES = {
  lecture: { label: 'محاضرة', variant: 'info' },
  lab: { label: 'معمل', variant: 'emerald' },
  tutorial: { label: 'مناقشة / تمارين', variant: 'amber' },
};

const ALL_DAY_KEYS = DAYS_OF_WEEK.map((d) => d.key);

/**
 * استنتاج فترات التفرغ الأسبوعية تلقائياً بطرح جدول المحاضرات (+ هامش راحة/مواصلات)
 * من نطاق اليوم النشط.
 */
export function computeFreeSlotsFromClasses(classSchedules = [], options = {}) {
  const {
    dayStart = '08:00',
    dayEnd = '22:00',
    bufferMinutes = 15,
    minFreeMinutes = 45,
    activeDays = ALL_DAY_KEYS,
  } = options;

  const dayStartMin = timeToMinutes(dayStart);
  const dayEndMin = timeToMinutes(dayEnd);
  const buffer = Math.max(0, Number(bufferMinutes) || 0);
  const minGap = Math.max(15, Number(minFreeMinutes) || 45);

  if (dayEndMin <= dayStartMin) {
    return { slots: [], totalMinutes: 0, totalHoursDecimal: '0.0' };
  }

  const allowedSet = new Set(activeDays);
  const orderedDays = ALL_DAY_KEYS.filter((k) => allowedSet.has(k));
  const computedSlots = [];

  for (const dayKey of orderedDays) {
    // 1. تحويل المحاضرات في هذا اليوم إلى فترات مشغولة بعد إضافة هامش الراحة وقصّها ضمن اليوم
    const busy = [];
    for (const cls of classSchedules) {
      if (cls.day_of_week !== dayKey) continue;
      const rawStart = timeToMinutes(cls.start_time) - buffer;
      const rawEnd = timeToMinutes(cls.end_time) + buffer;
      const clippedStart = Math.max(dayStartMin, rawStart);
      const clippedEnd = Math.min(dayEndMin, rawEnd);
      if (clippedEnd > clippedStart) {
        busy.push({ start: clippedStart, end: clippedEnd });
      }
    }

    // 2. دمج الفترات المشغولة المتداخلة أو المتلاصقة
    busy.sort((a, b) => a.start - b.start || a.end - b.end);
    const merged = [];
    for (const interval of busy) {
      const prev = merged[merged.length - 1];
      if (!prev || interval.start > prev.end) {
        merged.push({ ...interval });
      } else {
        prev.end = Math.max(prev.end, interval.end);
      }
    }

    // 3. استخراج الفجوات الحرة التي لا تقل عن الحد الأدنى
    let cursor = dayStartMin;
    for (const interval of merged) {
      if (interval.start - cursor >= minGap) {
        computedSlots.push({
          day_of_week: dayKey,
          start_time: minutesToTimeStr(cursor),
          end_time: minutesToTimeStr(interval.start),
          durationMinutes: interval.start - cursor,
        });
      }
      cursor = Math.max(cursor, interval.end);
    }

    if (dayEndMin - cursor >= minGap) {
      computedSlots.push({
        day_of_week: dayKey,
        start_time: minutesToTimeStr(cursor),
        end_time: minutesToTimeStr(dayEndMin),
        durationMinutes: dayEndMin - cursor,
      });
    }
  }

  const totalMinutes = computedSlots.reduce((sum, s) => sum + s.durationMinutes, 0);

  return {
    slots: computedSlots,
    totalMinutes,
    totalHoursDecimal: (totalMinutes / 60).toFixed(1),
  };
}

/**
 * تصفية الفترات المستنتجة لإبقاء الفترات التي لا تتعارض مع أوقات التفرغ المسجلة مسبقاً.
 */
export function filterNonOverlappingFreeSlots(computedSlots = [], existingAvailability = []) {
  return computedSlots.filter((candidate) => {
    const sameDayExisting = existingAvailability.filter(
      (s) => s.day_of_week === candidate.day_of_week
    );
    return !hasSlotOverlap(candidate.start_time, candidate.end_time, sameDayExisting);
  });
}
