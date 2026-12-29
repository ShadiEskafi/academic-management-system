-- supabase/migrations/20261229_hotfix_security_and_schema.sql
-- Phase 0 Hotfix: Security Hardening, Closed-Beta RLS Fix, Schema Alignment, & Performance Indexes

-- =============================================================================
-- 1. Close Closed-Beta RLS bypass on public.waitlist
-- =============================================================================
DROP POLICY IF EXISTS "Allow anonymous inserts" ON public.waitlist;

-- =============================================================================
-- 2. Remove orphaned and overloaded SECURITY DEFINER functions
-- =============================================================================
DROP FUNCTION IF EXISTS public.get_waitlist_seat_number(text);
DROP FUNCTION IF EXISTS public.join_or_get_waitlist(text, text, text, text);

-- =============================================================================
-- 3. Harden public.join_or_get_waitlist (search_path, max_uses lock, no PII leak)
-- =============================================================================
CREATE OR REPLACE FUNCTION public.join_or_get_waitlist(
    p_name TEXT,
    p_major TEXT,
    p_university TEXT,
    p_email TEXT,
    p_invite_code TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_record public.waitlist%ROWTYPE;
    v_next_seat INT;
    v_code_record public.invite_codes%ROWTYPE;
    v_invite_code_id BIGINT := NULL;
    v_status TEXT := 'pending';
    v_instant_approved BOOLEAN := false;
    v_community_name TEXT := NULL;
    v_clean_code TEXT;
    v_consumes_slot BOOLEAN := false;
    v_usage_count INT := 0;
BEGIN
    -- Look up existing waitlist entry first (case-insensitive)
    SELECT * INTO v_record
    FROM public.waitlist
    WHERE LOWER(email) = LOWER(p_email)
    LIMIT 1;

    -- Validate invite code if provided
    IF p_invite_code IS NOT NULL AND TRIM(p_invite_code) <> '' THEN
        v_clean_code := UPPER(TRIM(p_invite_code));

        SELECT * INTO v_code_record
        FROM public.invite_codes
        WHERE UPPER(code) = v_clean_code
        FOR UPDATE;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'كود الدعوة المدخل غير صالح أو غير موجود.';
        END IF;

        IF NOT v_code_record.is_active THEN
            RAISE EXCEPTION 'كود الدعوة هذا متوقف حالياً. يرجى مراجعة إدارة المجتمع.';
        END IF;

        v_consumes_slot := (v_record.id IS NULL)
            OR (v_record.invite_code_id IS DISTINCT FROM v_code_record.id
                AND COALESCE(v_record.status, 'pending') = 'pending');

        IF v_consumes_slot AND v_code_record.max_uses IS NOT NULL THEN
            SELECT COUNT(*)::INT INTO v_usage_count
            FROM public.waitlist
            WHERE invite_code_id = v_code_record.id;

            IF v_usage_count >= v_code_record.max_uses THEN
                RAISE EXCEPTION 'عذراً، تم استنفاد الحد الأقصى لاستخدام كود الدعوة هذا.';
            END IF;
        END IF;

        v_invite_code_id := v_code_record.id;
        v_status := 'approved';
        v_instant_approved := true;
        v_community_name := v_code_record.name;
    END IF;

    -- Existing email: upgrade if pending + valid invite code, and return ONLY non-PII fields
    IF v_record.id IS NOT NULL THEN
        IF v_status = 'approved' AND COALESCE(v_record.status, 'pending') = 'pending' THEN
            UPDATE public.waitlist
            SET status = 'approved',
                invite_code_id = v_invite_code_id
            WHERE id = v_record.id
            RETURNING * INTO v_record;

            RETURN jsonb_build_object(
                'success', true,
                'is_existing', true,
                'seat_number', v_record.seat_number,
                'status', v_record.status,
                'instant_approved', true,
                'community_name', v_community_name
            );
        END IF;

        RETURN jsonb_build_object(
            'success', true,
            'is_existing', true,
            'seat_number', v_record.seat_number,
            'status', COALESCE(v_record.status, 'pending'),
            'instant_approved', (v_record.status IN ('approved', 'activated')),
            'community_name', v_community_name
        );
    END IF;

    -- Concurrency protection & contiguous seat assignment
    LOCK TABLE public.waitlist IN SHARE ROW EXCLUSIVE MODE;

    SELECT COALESCE(MAX(seat_number), 0) + 1 INTO v_next_seat FROM public.waitlist;

    INSERT INTO public.waitlist (
        seat_number,
        name,
        major,
        university,
        email,
        status,
        invite_code_id
    )
    VALUES (
        v_next_seat,
        p_name,
        p_major,
        p_university,
        LOWER(p_email),
        v_status,
        v_invite_code_id
    )
    RETURNING * INTO v_record;

    RETURN jsonb_build_object(
        'success', true,
        'is_existing', false,
        'seat_number', v_record.seat_number,
        'name', v_record.name,
        'major', v_record.major,
        'university', v_record.university,
        'status', v_record.status,
        'instant_approved', v_instant_approved,
        'community_name', v_community_name
    );
END;
$$;

REVOKE ALL ON FUNCTION public.join_or_get_waitlist(text, text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.join_or_get_waitlist(text, text, text, text, text) TO anon, authenticated;

-- =============================================================================
-- 4. Revoke unnecessary EXECUTE on trigger/internal SECURITY DEFINER functions
-- =============================================================================
REVOKE ALL ON FUNCTION public.handle_new_user_signup() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.notify_telegram_waitlist() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.notify_telegram_on_activation() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.prevent_profile_role_escalation() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rls_auto_enable() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

-- =============================================================================
-- 5. Lock search_path on remaining functions (no secrets included in migration)
-- =============================================================================
ALTER FUNCTION public.complete_topic_and_advance(uuid, uuid) SET search_path = public;
ALTER FUNCTION public.get_course_topic_tree(uuid) SET search_path = public;
ALTER FUNCTION public.notify_telegram_waitlist() SET search_path = public;
ALTER FUNCTION public.notify_telegram_on_activation() SET search_path = public;
ALTER FUNCTION public.prevent_profile_role_escalation() SET search_path = public;

-- =============================================================================
-- 6. Update propagate_topic_status() with fixed search_path and needs_review support
-- =============================================================================
CREATE OR REPLACE FUNCTION public.propagate_topic_status()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
begin
  -- Guard: يمنع أي Infinite Loop لو صار Circular Reference بالغلط
  if pg_trigger_depth() > 10 then
    return new;
  end if;

  -- تحديث حالة الـ parent بناءً على حالة كل أبنائه (لو الـ parent موجود)
  if new.parent_id is not null then
    update public.topics
    set status = case
      when (select count(*) from public.topics c where c.parent_id = new.parent_id and c.status <> 'completed') = 0
        then 'completed'
      when (select count(*) from public.topics c where c.parent_id = new.parent_id and c.status in ('completed', 'in_progress', 'needs_review')) > 0
        then 'in_progress'
      else 'not_started'
    end
    where id = new.parent_id;
  end if;

  -- إعادة حساب progress للمساق بناءً على الـ Study-able Topics فقط (بدون sub-topics)
  update public.courses
  set progress = (
    select coalesce(
      round(100.0 * count(*) filter (where status = 'completed') / nullif(count(*), 0), 2), 0
    )
    from public.topics
    where course_id = new.course_id
      and not exists (select 1 from public.topics c where c.parent_id = public.topics.id)
  )
  where id = new.course_id;

  return new;
end;
$$;

-- =============================================================================
-- 7. Align public.profiles schema with application code
-- =============================================================================
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS is_onboarded BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

UPDATE public.profiles p
SET is_onboarded = true
WHERE p.is_onboarded = false
  AND EXISTS (
    SELECT 1 FROM public.courses c WHERE c.user_id = p.id
  );

-- =============================================================================
-- 8. Deduplicate RLS policies and optimize auth.uid() initplan
-- =============================================================================
-- public.profiles
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
DROP POLICY IF EXISTS "Admins can view all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users and admins can view profiles" ON public.profiles;

CREATE POLICY "Users and admins can view profiles"
ON public.profiles
FOR SELECT
TO authenticated
USING ((select auth.uid()) = id OR public.is_admin());

CREATE POLICY "Users can update own profile"
ON public.profiles
FOR UPDATE
TO authenticated
USING ((select auth.uid()) = id)
WITH CHECK ((select auth.uid()) = id);

CREATE POLICY "Users can insert own profile"
ON public.profiles
FOR INSERT
TO authenticated
WITH CHECK ((select auth.uid()) = id AND (role IS NULL OR role = 'student'));

-- public.session_topics (remove duplicate policy)
DROP POLICY IF EXISTS "Users manage their own session topics" ON public.session_topics;
DROP POLICY IF EXISTS "Users manage their own session_topics" ON public.session_topics;

CREATE POLICY "Users manage their own session_topics"
ON public.session_topics
FOR ALL
TO authenticated
USING ((select auth.uid()) = user_id)
WITH CHECK ((select auth.uid()) = user_id);

-- public.study_sessions (remove duplicate policy)
DROP POLICY IF EXISTS "Users manage their own study sessions" ON public.study_sessions;
DROP POLICY IF EXISTS "Users manage their own study_sessions" ON public.study_sessions;

CREATE POLICY "Users manage their own study_sessions"
ON public.study_sessions
FOR ALL
TO authenticated
USING ((select auth.uid()) = user_id)
WITH CHECK ((select auth.uid()) = user_id);

-- Other student-owned tables
DROP POLICY IF EXISTS "Users manage their own assignments" ON public.assignments;
CREATE POLICY "Users manage their own assignments"
ON public.assignments
FOR ALL
TO authenticated
USING ((select auth.uid()) = user_id)
WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users manage their own availability" ON public.availability;
CREATE POLICY "Users manage their own availability"
ON public.availability
FOR ALL
TO authenticated
USING ((select auth.uid()) = user_id)
WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users manage their own courses" ON public.courses;
CREATE POLICY "Users manage their own courses"
ON public.courses
FOR ALL
TO authenticated
USING ((select auth.uid()) = user_id)
WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users manage their own exams" ON public.exams;
CREATE POLICY "Users manage their own exams"
ON public.exams
FOR ALL
TO authenticated
USING ((select auth.uid()) = user_id)
WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users manage their own semesters" ON public.semesters;
CREATE POLICY "Users manage their own semesters"
ON public.semesters
FOR ALL
TO authenticated
USING ((select auth.uid()) = user_id)
WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users manage their own topics" ON public.topics;
CREATE POLICY "Users manage their own topics"
ON public.topics
FOR ALL
TO authenticated
USING ((select auth.uid()) = user_id)
WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users manage their own weekly_plans" ON public.weekly_plans;
CREATE POLICY "Users manage their own weekly_plans"
ON public.weekly_plans
FOR ALL
TO authenticated
USING ((select auth.uid()) = user_id)
WITH CHECK ((select auth.uid()) = user_id);

-- =============================================================================
-- 9. Add missing foreign key covering indexes
-- =============================================================================
CREATE INDEX IF NOT EXISTS idx_assignments_course_id ON public.assignments (course_id);
CREATE INDEX IF NOT EXISTS idx_assignments_user_id ON public.assignments (user_id);

CREATE INDEX IF NOT EXISTS idx_availability_user_id ON public.availability (user_id);

CREATE INDEX IF NOT EXISTS idx_courses_semester_id ON public.courses (semester_id);
CREATE INDEX IF NOT EXISTS idx_courses_user_id ON public.courses (user_id);
CREATE INDEX IF NOT EXISTS idx_courses_current_position_topic_id ON public.courses (current_position_topic_id);

CREATE INDEX IF NOT EXISTS idx_exams_course_id ON public.exams (course_id);
CREATE INDEX IF NOT EXISTS idx_exams_user_id ON public.exams (user_id);

CREATE INDEX IF NOT EXISTS idx_semesters_user_id ON public.semesters (user_id);

CREATE INDEX IF NOT EXISTS idx_session_topics_topic_id ON public.session_topics (topic_id);
CREATE INDEX IF NOT EXISTS idx_session_topics_user_id ON public.session_topics (user_id);

CREATE INDEX IF NOT EXISTS idx_study_sessions_course_id ON public.study_sessions (course_id);
CREATE INDEX IF NOT EXISTS idx_study_sessions_user_id ON public.study_sessions (user_id);
CREATE INDEX IF NOT EXISTS idx_study_sessions_weekly_plan_id ON public.study_sessions (weekly_plan_id);

CREATE INDEX IF NOT EXISTS idx_topics_course_id ON public.topics (course_id);
CREATE INDEX IF NOT EXISTS idx_topics_parent_id ON public.topics (parent_id);
CREATE INDEX IF NOT EXISTS idx_topics_user_id ON public.topics (user_id);

CREATE INDEX IF NOT EXISTS idx_weekly_plans_user_id ON public.weekly_plans (user_id);
