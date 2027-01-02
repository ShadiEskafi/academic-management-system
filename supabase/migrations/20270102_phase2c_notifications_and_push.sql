-- supabase/migrations/20270102_phase2c_notifications_and_push.sql
-- Phase 2C: In-App Notifications Center, Web Push Subscriptions, & Notification Preferences

-- =============================================================================
-- 1. Create public.notifications
-- =============================================================================
CREATE TABLE IF NOT EXISTS public.notifications (
    id UUID PRIMARY KEY DEFAULT extensions.uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    kind TEXT NOT NULL CHECK (
        kind IN ('exam_soon', 'assignment_due', 'session_reminder', 'daily_digest', 'system')
    ),
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    action_url TEXT,
    dedupe_key TEXT,
    is_read BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_created
    ON public.notifications(user_id, created_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS idx_notifications_user_dedupe
    ON public.notifications(user_id, dedupe_key)
    WHERE dedupe_key IS NOT NULL;

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own notifications" ON public.notifications;
CREATE POLICY "Users manage own notifications"
    ON public.notifications
    FOR ALL
    TO authenticated
    USING (user_id = (select auth.uid()))
    WITH CHECK (user_id = (select auth.uid()));

-- =============================================================================
-- 2. Create public.push_subscriptions
-- =============================================================================
CREATE TABLE IF NOT EXISTS public.push_subscriptions (
    id UUID PRIMARY KEY DEFAULT extensions.uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    endpoint TEXT NOT NULL,
    p256dh TEXT NOT NULL,
    auth TEXT NOT NULL,
    user_agent TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, endpoint)
);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user_id
    ON public.push_subscriptions(user_id);

ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own push subscriptions" ON public.push_subscriptions;
CREATE POLICY "Users manage own push subscriptions"
    ON public.push_subscriptions
    FOR ALL
    TO authenticated
    USING (user_id = (select auth.uid()))
    WITH CHECK (user_id = (select auth.uid()));

-- =============================================================================
-- 3. Extend public.profiles with notification toggles
-- =============================================================================
ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS notify_exams BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS notify_assignments BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS notify_sessions BOOLEAN NOT NULL DEFAULT true;

-- =============================================================================
-- 4. Create SECURITY INVOKER RPC public.sync_user_notifications()
-- =============================================================================
CREATE OR REPLACE FUNCTION public.sync_user_notifications()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := (select auth.uid());
    v_notify_exams BOOLEAN := true;
    v_notify_assignments BOOLEAN := true;
    v_notify_sessions BOOLEAN := true;
    v_result JSONB := '[]'::jsonb;
BEGIN
    IF v_uid IS NULL THEN
        RETURN '[]'::jsonb;
    END IF;

    SELECT
        COALESCE(notify_exams, true),
        COALESCE(notify_assignments, true),
        COALESCE(notify_sessions, true)
    INTO v_notify_exams, v_notify_assignments, v_notify_sessions
    FROM public.profiles
    WHERE id = v_uid;

    -- Upcoming exams within 3 days
    IF v_notify_exams THEN
        INSERT INTO public.notifications (user_id, kind, title, body, action_url, dedupe_key)
        SELECT
            v_uid,
            'exam_soon',
            'اختبار قادم: ' || e.title,
            'مساق ' || c.title || ' — موعد الاختبار: ' || TO_CHAR(e.exam_date, 'YYYY-MM-DD'),
            '/semesters/' || c.semester_id || '/courses/' || e.course_id,
            'exam:' || e.id || ':' || e.exam_date::text
        FROM public.exams e
        JOIN public.courses c ON c.id = e.course_id
        WHERE e.user_id = v_uid
          AND e.exam_date BETWEEN CURRENT_DATE AND (CURRENT_DATE + 3)
        ON CONFLICT (user_id, dedupe_key) WHERE dedupe_key IS NOT NULL DO NOTHING;
    END IF;

    -- Due assignments / projects within 2 days
    IF v_notify_assignments THEN
        INSERT INTO public.notifications (user_id, kind, title, body, action_url, dedupe_key)
        SELECT
            v_uid,
            'assignment_due',
            'تسليم قريب: ' || a.title,
            'مساق ' || c.title || ' — آخر موعد: ' || TO_CHAR(a.due_date, 'YYYY-MM-DD'),
            '/semesters/' || c.semester_id || '/courses/' || a.course_id,
            'assign:' || a.id || ':' || a.due_date::text
        FROM public.assignments a
        JOIN public.courses c ON c.id = a.course_id
        WHERE a.user_id = v_uid
          AND a.status <> 'completed'
          AND a.due_date BETWEEN CURRENT_DATE AND (CURRENT_DATE + 2)
        ON CONFLICT (user_id, dedupe_key) WHERE dedupe_key IS NOT NULL DO NOTHING;
    END IF;

    -- Planned study sessions starting within the next 60 minutes
    IF v_notify_sessions THEN
        INSERT INTO public.notifications (user_id, kind, title, body, action_url, dedupe_key)
        SELECT
            v_uid,
            'session_reminder',
            'موعد جلسة مذاكرة قريب: ' || COALESCE(c.title, 'مساق دراسي'),
            'تبدأ جلستك المجدولة خلال أقل من ساعة. افتح جدول المذاكرة للبدء.',
            '/planner',
            'session:' || s.id::text
        FROM public.study_sessions s
        LEFT JOIN public.courses c ON c.id = s.course_id
        WHERE s.user_id = v_uid
          AND s.status = 'planned'
          AND s.scheduled_start BETWEEN NOW() AND (NOW() + INTERVAL '60 minutes')
        ON CONFLICT (user_id, dedupe_key) WHERE dedupe_key IS NOT NULL DO NOTHING;
    END IF;

    SELECT COALESCE(jsonb_agg(row_to_json(n) ORDER BY n.created_at DESC), '[]'::jsonb)
    INTO v_result
    FROM (
        SELECT id, kind, title, body, action_url, is_read, created_at
        FROM public.notifications
        WHERE user_id = v_uid
        ORDER BY created_at DESC
        LIMIT 25
    ) n;

    RETURN v_result;
END;
$$;
