-- supabase/migrations/20270102_phase2b_gpa_and_profile.sql
-- Phase 2B: Flexible GPA Simulator (Percentage / 4.0 / 5.0) & Study Preferences on Profiles

-- =============================================================================
-- 1. Extend public.profiles with study preferences and GPA baseline
-- =============================================================================
ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS default_session_minutes INTEGER NOT NULL DEFAULT 45;

ALTER TABLE public.profiles
    DROP CONSTRAINT IF EXISTS chk_profiles_default_session_minutes;
ALTER TABLE public.profiles
    ADD CONSTRAINT chk_profiles_default_session_minutes
    CHECK (default_session_minutes IN (25, 45, 60, 90));

ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS break_minutes INTEGER NOT NULL DEFAULT 15;

ALTER TABLE public.profiles
    DROP CONSTRAINT IF EXISTS chk_profiles_break_minutes;
ALTER TABLE public.profiles
    ADD CONSTRAINT chk_profiles_break_minutes
    CHECK (break_minutes IN (5, 10, 15, 20));

ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS daily_course_cap INTEGER NOT NULL DEFAULT 2;

ALTER TABLE public.profiles
    DROP CONSTRAINT IF EXISTS chk_profiles_daily_course_cap;
ALTER TABLE public.profiles
    ADD CONSTRAINT chk_profiles_daily_course_cap
    CHECK (daily_course_cap BETWEEN 1 AND 4);

ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS grading_scale TEXT NOT NULL DEFAULT 'percentage';

ALTER TABLE public.profiles
    DROP CONSTRAINT IF EXISTS chk_profiles_grading_scale;
ALTER TABLE public.profiles
    ADD CONSTRAINT chk_profiles_grading_scale
    CHECK (grading_scale IN ('percentage', 'gpa_4', 'gpa_5'));

ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS prior_gpa NUMERIC(5,2);

ALTER TABLE public.profiles
    DROP CONSTRAINT IF EXISTS chk_profiles_prior_gpa;
ALTER TABLE public.profiles
    ADD CONSTRAINT chk_profiles_prior_gpa
    CHECK (prior_gpa IS NULL OR (prior_gpa >= 0 AND prior_gpa <= 100));

ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS prior_credits INTEGER NOT NULL DEFAULT 0;

ALTER TABLE public.profiles
    DROP CONSTRAINT IF EXISTS chk_profiles_prior_credits;
ALTER TABLE public.profiles
    ADD CONSTRAINT chk_profiles_prior_credits
    CHECK (prior_credits >= 0 AND prior_credits <= 400);

-- =============================================================================
-- 2. Extend public.courses with expected_grade (0-100)
-- =============================================================================
ALTER TABLE public.courses
    ADD COLUMN IF NOT EXISTS expected_grade NUMERIC(5,2);

ALTER TABLE public.courses
    DROP CONSTRAINT IF EXISTS chk_courses_expected_grade;
ALTER TABLE public.courses
    ADD CONSTRAINT chk_courses_expected_grade
    CHECK (expected_grade IS NULL OR (expected_grade >= 0 AND expected_grade <= 100));

-- =============================================================================
-- 3. Extend public.exams with obtained_score (0-100)
-- =============================================================================
ALTER TABLE public.exams
    ADD COLUMN IF NOT EXISTS obtained_score NUMERIC(5,2);

ALTER TABLE public.exams
    DROP CONSTRAINT IF EXISTS chk_exams_obtained_score;
ALTER TABLE public.exams
    ADD CONSTRAINT chk_exams_obtained_score
    CHECK (obtained_score IS NULL OR (obtained_score >= 0 AND obtained_score <= 100));
