import { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { supabase } from '../api/supabaseClient.js';
import { queryClient } from '../lib/queryClient.js';

const AuthContext = createContext(null);

async function fetchUserProfileMeta(user) {
  if (!user) {
    return { profile: null, role: 'student', isOnboarded: false };
  }

  let profile = null;
  let role = 'student';
  let isOnboarded = user.user_metadata?.is_onboarded === true;

  try {
    const { data, error } = await supabase
      .from('profiles')
      .select(
        'id, full_name, major, university, seat_number, role, is_onboarded, default_session_minutes, break_minutes, daily_course_cap, grading_scale, prior_gpa, prior_credits, notify_exams, notify_assignments, notify_sessions'
      )
      .eq('id', user.id)
      .maybeSingle();

    if (!error && data) {
      profile = data;
      role = data.role || 'student';
      if (data.is_onboarded === true) {
        isOnboarded = true;
      }
    }
  } catch (err) {
    console.warn('Profile fetch skipped:', err);
  }

  if (!isOnboarded && role !== 'admin') {
    try {
      const { count, error } = await supabase
        .from('courses')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', user.id);

      if (!error && typeof count === 'number' && count > 0) {
        isOnboarded = true;
      }
    } catch (err) {
      console.warn('Courses fallback check skipped:', err);
    }
  }

  return { profile, role, isOnboarded };
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [role, setRole] = useState('student');
  const [isOnboarded, setIsOnboarded] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isRecoveryMode, setIsRecoveryMode] = useState(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.location.pathname === '/reset-password' ||
      window.location.hash.includes('type=recovery')
    );
  });

  const activeUserIdRef = useRef(null);

  const hydrateUser = useCallback(async (sessionUser) => {
    if (!sessionUser) {
      activeUserIdRef.current = null;
      setUser(null);
      setProfile(null);
      setRole('student');
      setIsOnboarded(false);
      return;
    }

    activeUserIdRef.current = sessionUser.id;
    setUser(sessionUser);

    const meta = await fetchUserProfileMeta(sessionUser);
    if (activeUserIdRef.current !== sessionUser.id) return;

    setProfile(meta.profile);
    setRole(meta.role);
    setIsOnboarded(meta.isOnboarded);
  }, []);

  useEffect(() => {
    let mounted = true;

    async function bootstrap() {
      try {
        const { data, error } = await supabase.auth.getSession();
        const sessionUser = !error && data?.session ? data.session.user : null;
        if (mounted) {
          await hydrateUser(sessionUser);
        }
      } catch (err) {
        console.error('Auth bootstrap error:', err);
      } finally {
        if (mounted) setIsLoading(false);
      }
    }

    bootstrap();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'TOKEN_REFRESHED') return;

      if (event === 'PASSWORD_RECOVERY') {
        setIsRecoveryMode(true);
      } else if (event === 'SIGNED_OUT') {
        setIsRecoveryMode(false);
        queryClient.clear();
      }

      const nextUser = session?.user ?? null;
      const prevUserId = activeUserIdRef.current;

      if (nextUser?.id !== prevUserId || !nextUser) {
        // Defer profile query outside auth event callback to prevent Supabase lock deadlock
        setTimeout(() => {
          if (mounted) {
            hydrateUser(nextUser).finally(() => {
              if (mounted) setIsLoading(false);
            });
          }
        }, 0);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [hydrateUser]);

  const refreshAuthProfile = useCallback(async () => {
    if (!user) return;
    const meta = await fetchUserProfileMeta(user);
    if (activeUserIdRef.current !== user.id) return;
    setProfile(meta.profile);
    setRole(meta.role);
    setIsOnboarded(meta.isOnboarded);
  }, [user]);

  const markOnboarded = useCallback(() => {
    setIsOnboarded(true);
    setProfile((prev) => (prev ? { ...prev, is_onboarded: true } : prev));
  }, []);

  const clearRecoveryMode = useCallback(() => {
    setIsRecoveryMode(false);
  }, []);

  const signOut = useCallback(async () => {
    try {
      localStorage.removeItem('academic_active_session_v1');
    } catch {}
    setIsRecoveryMode(false);
    await supabase.auth.signOut();
    queryClient.clear();
    await hydrateUser(null);
  }, [hydrateUser]);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        role,
        isAdmin: role === 'admin',
        isOnboarded,
        isLoading,
        isRecoveryMode,
        refreshAuthProfile,
        markOnboarded,
        clearRecoveryMode,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
