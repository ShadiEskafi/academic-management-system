// src/api/classSchedules.js
// خدمات إدارة جدول المحاضرات الثابت (CRUD + فحص التعارض الزمني لنفس اليوم)

import { supabase } from './supabaseClient.js';
import {
  DAYS_OF_WEEK,
  timeToMinutes,
  formatTimeDisplay,
  hasSlotOverlap,
} from './availability.js';
import { sanitizeInput } from '../utils/sanitize.js';

function sortSchedules(rows = []) {
  return [...rows].sort((a, b) => {
    const dayOrderA = DAYS_OF_WEEK.find((d) => d.key === a.day_of_week)?.order ?? 99;
    const dayOrderB = DAYS_OF_WEEK.find((d) => d.key === b.day_of_week)?.order ?? 99;
    if (dayOrderA !== dayOrderB) return dayOrderA - dayOrderB;
    return timeToMinutes(a.start_time) - timeToMinutes(b.start_time);
  });
}

async function resolveUserId(explicitUserId) {
  if (explicitUserId) return { userId: explicitUserId, error: null };
  const { data, error } = await supabase.auth.getUser();
  return { userId: data?.user?.id || null, error };
}

export async function fetchClassSchedules(semesterId, explicitUserId = null) {
  const { userId, error: authErr } = await resolveUserId(explicitUserId);
  if (authErr || !userId) {
    return { schedules: [], error: authErr || new Error('المستخدم غير مسجل الدخول.') };
  }

  let query = supabase
    .from('class_schedules')
    .select('*, courses(id, title, color)')
    .eq('user_id', userId)
    .order('start_time', { ascending: true });

  if (semesterId) {
    query = query.eq('semester_id', semesterId);
  }

  const { data, error } = await query;
  if (error) return { schedules: [], error };

  return { schedules: sortSchedules(data || []), error: null };
}

export async function createClassSchedule(
  {
    semesterId,
    courseId,
    dayOfWeek,
    startTime,
    endTime,
    sessionType = 'lecture',
    location = '',
  },
  explicitUserId = null
) {
  const { userId, error: authErr } = await resolveUserId(explicitUserId);
  if (authErr || !userId) {
    return { schedule: null, error: authErr || new Error('المستخدم غير مسجل الدخول.') };
  }

  if (!semesterId || !courseId || !dayOfWeek) {
    return { schedule: null, error: new Error('يرجى تحديد الفصل والمساق واليوم.') };
  }

  const startMin = timeToMinutes(startTime);
  const endMin = timeToMinutes(endTime);
  if (endMin <= startMin) {
    return { schedule: null, error: new Error('وقت نهاية المحاضرة يجب أن يكون بعد وقت البداية.') };
  }

  const { schedules: existing, error: fetchErr } = await fetchClassSchedules(semesterId, userId);
  if (fetchErr) return { schedule: null, error: fetchErr };

  const sameDay = existing.filter((s) => s.day_of_week === dayOfWeek);
  if (hasSlotOverlap(startTime, endTime, sameDay)) {
    return {
      schedule: null,
      error: new Error('تتعارض هذه المحاضرة مع محاضرة أخرى مسجلة في نفس اليوم.'),
    };
  }

  const normalizedStart = `${formatTimeDisplay(startTime)}:00`;
  const normalizedEnd = `${formatTimeDisplay(endTime)}:00`;
  const cleanLocation = sanitizeInput(location || '').slice(0, 120) || null;

  const { data, error } = await supabase
    .from('class_schedules')
    .insert({
      user_id: userId,
      semester_id: semesterId,
      course_id: courseId,
      day_of_week: dayOfWeek,
      start_time: normalizedStart,
      end_time: normalizedEnd,
      session_type: sessionType || 'lecture',
      location: cleanLocation,
    })
    .select('*, courses(id, title, color)')
    .single();

  return { schedule: data || null, error };
}

export async function updateClassSchedule(
  scheduleId,
  { semesterId, courseId, dayOfWeek, startTime, endTime, sessionType, location },
  explicitUserId = null
) {
  const { userId, error: authErr } = await resolveUserId(explicitUserId);
  if (authErr || !userId) {
    return { schedule: null, error: authErr || new Error('المستخدم غير مسجل الدخول.') };
  }

  const startMin = timeToMinutes(startTime);
  const endMin = timeToMinutes(endTime);
  if (endMin <= startMin) {
    return { schedule: null, error: new Error('وقت نهاية المحاضرة يجب أن يكون بعد وقت البداية.') };
  }

  const { schedules: existing, error: fetchErr } = await fetchClassSchedules(semesterId, userId);
  if (fetchErr) return { schedule: null, error: fetchErr };

  const sameDay = existing.filter((s) => s.day_of_week === dayOfWeek);
  if (hasSlotOverlap(startTime, endTime, sameDay, scheduleId)) {
    return {
      schedule: null,
      error: new Error('تتعارض هذه المحاضرة مع محاضرة أخرى مسجلة في نفس اليوم.'),
    };
  }

  const normalizedStart = `${formatTimeDisplay(startTime)}:00`;
  const normalizedEnd = `${formatTimeDisplay(endTime)}:00`;
  const cleanLocation = location !== undefined ? (sanitizeInput(location || '').slice(0, 120) || null) : undefined;

  const payload = {
    day_of_week: dayOfWeek,
    start_time: normalizedStart,
    end_time: normalizedEnd,
    updated_at: new Date().toISOString(),
  };
  if (courseId !== undefined) payload.course_id = courseId;
  if (sessionType !== undefined) payload.session_type = sessionType;
  if (cleanLocation !== undefined) payload.location = cleanLocation;

  const { data, error } = await supabase
    .from('class_schedules')
    .update(payload)
    .eq('id', scheduleId)
    .select('*, courses(id, title, color)')
    .single();

  return { schedule: data || null, error };
}

export async function deleteClassSchedule(scheduleId) {
  const { data, error } = await supabase
    .from('class_schedules')
    .delete()
    .eq('id', scheduleId)
    .select()
    .single();

  return { schedule: data || null, error };
}
