// src/api/gpa.js
// جلب بيانات محاكي المعدل الفصلي والتراكمي بطلب شبكة مجمع O(1)

import { supabase } from './supabaseClient.js';

export async function fetchGpaSimulatorData(userId, explicitSemesterId = null) {
  if (!userId) {
    return {
      semesters: [],
      selectedSemester: null,
      courses: [],
      exams: [],
      error: new Error('المستخدم غير مسجل الدخول.'),
    };
  }

  const { data: semesters, error: semErr } = await supabase
    .from('semesters')
    .select('id, title, is_current, status, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (semErr) {
    return { semesters: [], selectedSemester: null, courses: [], exams: [], error: semErr };
  }

  const list = semesters || [];
  if (list.length === 0) {
    return { semesters: [], selectedSemester: null, courses: [], exams: [], error: null };
  }

  const selectedSemester =
    (explicitSemesterId && list.find((s) => s.id === explicitSemesterId)) ||
    list.find((s) => s.is_current) ||
    list.find((s) => s.status === 'active') ||
    list[0];

  const [coursesRes, examsRes] = await Promise.all([
    supabase
      .from('courses')
      .select('id, title, credit_hours, target_grade, expected_grade, difficulty, progress')
      .eq('semester_id', selectedSemester.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('exams')
      .select('id, course_id, title, exam_type, weight, obtained_score, exam_date, courses!inner(semester_id)')
      .eq('courses.semester_id', selectedSemester.id),
  ]);

  if (coursesRes.error) {
    return { semesters: list, selectedSemester, courses: [], exams: [], error: coursesRes.error };
  }
  if (examsRes.error) {
    return {
      semesters: list,
      selectedSemester,
      courses: coursesRes.data || [],
      exams: [],
      error: examsRes.error,
    };
  }

  return {
    semesters: list,
    selectedSemester,
    courses: coursesRes.data || [],
    exams: examsRes.data || [],
    error: null,
  };
}
