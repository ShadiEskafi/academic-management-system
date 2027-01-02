// src/api/profile.js
// خدمات تحديث الملف الشخصي وتفضيلات المذاكرة وتغيير كلمة المرور

import { supabase } from './supabaseClient.js';
import { sanitizeInput } from '../utils/sanitize.js';

const ALLOWED_SESSION_MINS = new Set([25, 45, 60, 90]);
const ALLOWED_BREAK_MINS = new Set([5, 10, 15, 20]);
const ALLOWED_SCALES = new Set(['percentage', 'gpa_4', 'gpa_5']);

export async function updateProfileInfo(userId, { fullName, major, university }) {
  if (!userId) return { profile: null, error: new Error('المستخدم غير مسجل الدخول.') };

  const cleanName = sanitizeInput(fullName || '').slice(0, 80);
  const cleanMajor = sanitizeInput(major || '').slice(0, 100);
  const cleanUni = sanitizeInput(university || '').slice(0, 100);

  if (cleanName.length < 2) {
    return { profile: null, error: new Error('يرجى إدخال الاسم الكامل (حرفين على الأقل).') };
  }

  const { data, error } = await supabase
    .from('profiles')
    .update({
      full_name: cleanName,
      major: cleanMajor || null,
      university: cleanUni || null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', userId)
    .select()
    .single();

  return { profile: data || null, error };
}

export async function updateStudyPreferences(userId, prefs = {}) {
  if (!userId) return { profile: null, error: new Error('المستخدم غير مسجل الدخول.') };

  const payload = { updated_at: new Date().toISOString() };

  if (prefs.default_session_minutes !== undefined) {
    const val = Number(prefs.default_session_minutes);
    if (!ALLOWED_SESSION_MINS.has(val)) {
      return { profile: null, error: new Error('مدة الجلسة الافتراضية غير صالحة.') };
    }
    payload.default_session_minutes = val;
  }

  if (prefs.break_minutes !== undefined) {
    const val = Number(prefs.break_minutes);
    if (!ALLOWED_BREAK_MINS.has(val)) {
      return { profile: null, error: new Error('مدة الاستراحة غير صالحة.') };
    }
    payload.break_minutes = val;
  }

  if (prefs.daily_course_cap !== undefined) {
    const val = Number(prefs.daily_course_cap);
    if (!Number.isInteger(val) || val < 1 || val > 4) {
      return { profile: null, error: new Error('الحد اليومي للمساق يجب أن يكون بين 1 و 4.') };
    }
    payload.daily_course_cap = val;
  }

  if (prefs.grading_scale !== undefined) {
    if (!ALLOWED_SCALES.has(prefs.grading_scale)) {
      return { profile: null, error: new Error('نظام التقييم غير صالح.') };
    }
    payload.grading_scale = prefs.grading_scale;
  }

  if (prefs.prior_gpa !== undefined) {
    if (prefs.prior_gpa === null || prefs.prior_gpa === '') {
      payload.prior_gpa = null;
    } else {
      const val = Number(prefs.prior_gpa);
      if (!Number.isFinite(val) || val < 0 || val > 100) {
        return { profile: null, error: new Error('المعدل التراكمي السابق خارج النطاق الصحيح.') };
      }
      payload.prior_gpa = Math.round(val * 100) / 100;
    }
  }

  if (prefs.prior_credits !== undefined) {
    const val = Number(prefs.prior_credits);
    if (!Number.isFinite(val) || val < 0 || val > 400) {
      return { profile: null, error: new Error('عدد الساعات المنجزة يجب أن يكون بين 0 و 400.') };
    }
    payload.prior_credits = Math.round(val);
  }

  if (typeof prefs.notify_exams === 'boolean') {
    payload.notify_exams = prefs.notify_exams;
  }
  if (typeof prefs.notify_assignments === 'boolean') {
    payload.notify_assignments = prefs.notify_assignments;
  }
  if (typeof prefs.notify_sessions === 'boolean') {
    payload.notify_sessions = prefs.notify_sessions;
  }

  const { data, error } = await supabase
    .from('profiles')
    .update(payload)
    .eq('id', userId)
    .select()
    .single();

  return { profile: data || null, error };
}

export async function changeAccountPassword({ email, currentPassword, newPassword }) {
  if (!email) return { error: new Error('تعذر تحديد البريد الإلكتروني للحساب.') };
  if (!currentPassword) return { error: new Error('يرجى إدخال كلمة المرور الحالية.') };
  if (!newPassword || newPassword.length < 8) {
    return { error: new Error('كلمة المرور الجديدة يجب أن تتكون من 8 خانات على الأقل.') };
  }

  const { error: verifyErr } = await supabase.auth.signInWithPassword({
    email,
    password: currentPassword,
  });

  if (verifyErr) {
    return { error: new Error('كلمة المرور الحالية غير صحيحة.') };
  }

  const { error: updateErr } = await supabase.auth.updateUser({ password: newPassword });
  if (updateErr) {
    return { error: updateErr };
  }

  return { error: null };
}
