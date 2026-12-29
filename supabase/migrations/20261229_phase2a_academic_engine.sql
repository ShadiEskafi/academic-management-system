-- supabase/migrations/20261229_phase2a_academic_engine.sql
-- Phase 2A: Fixed Class Timetable, Topic Checkpoints & External Resources

-- =============================================================================
-- 1. Create public.class_schedules for fixed weekly university lectures
-- =============================================================================
CREATE TABLE IF NOT EXISTS public.class_schedules (
    id UUID PRIMARY KEY DEFAULT extensions.uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    semester_id UUID NOT NULL REFERENCES public.semesters(id) ON DELETE CASCADE,
    course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
    day_of_week TEXT NOT NULL CHECK (
        day_of_week IN ('sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday')
    ),
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    session_type TEXT NOT NULL DEFAULT 'lecture' CHECK (
        session_type IN ('lecture', 'lab', 'tutorial')
    ),
    location TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_class_schedules_time_order CHECK (end_time > start_time)
);

-- Covering indexes for all foreign keys
CREATE INDEX IF NOT EXISTS idx_class_schedules_user_id ON public.class_schedules(user_id);
CREATE INDEX IF NOT EXISTS idx_class_schedules_semester_id ON public.class_schedules(semester_id);
CREATE INDEX IF NOT EXISTS idx_class_schedules_course_id ON public.class_schedules(course_id);

-- Row Level Security with initplan-safe (select auth.uid())
ALTER TABLE public.class_schedules ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own class schedules" ON public.class_schedules;
CREATE POLICY "Users manage own class schedules"
    ON public.class_schedules
    FOR ALL
    TO authenticated
    USING (user_id = (select auth.uid()))
    WITH CHECK (user_id = (select auth.uid()));

-- =============================================================================
-- 2. Extend public.topics with checkpoint_label and resources JSONB array
-- =============================================================================
ALTER TABLE public.topics
    ADD COLUMN IF NOT EXISTS checkpoint_label TEXT;

ALTER TABLE public.topics
    ADD COLUMN IF NOT EXISTS resources JSONB NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE public.topics
    DROP CONSTRAINT IF EXISTS chk_topics_resources_array;

ALTER TABLE public.topics
    ADD CONSTRAINT chk_topics_resources_array CHECK (jsonb_typeof(resources) = 'array');

-- =============================================================================
-- 3. Update get_course_topic_tree RPC to expose checkpoint_label and resources
-- =============================================================================
CREATE OR REPLACE FUNCTION public.get_course_topic_tree(p_course_id uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  with recursive tree as (
    select
      id,
      parent_id,
      title,
      "order",
      status,
      checkpoint_label,
      resources,
      0 as depth
    from topics
    where course_id = p_course_id
      and user_id = (select auth.uid())
      and parent_id is null

    union all

    select
      t.id,
      t.parent_id,
      t.title,
      t."order",
      t.status,
      t.checkpoint_label,
      t.resources,
      tr.depth + 1
    from topics t
    join tree tr on t.parent_id = tr.id
    where t.user_id = (select auth.uid())
  )
  select coalesce(jsonb_agg(row_to_json(tree)), '[]'::jsonb) from tree;
$function$;
