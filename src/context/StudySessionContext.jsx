import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  getActiveStudySession,
  startStudySession,
  startPlannedStudySession,
  completeStudySession,
  cancelStudySession,
} from '../api/studySessions.js';
import { useAuth } from './AuthContext.jsx';
import { useToast } from './ToastContext.jsx';
import { queryKeys } from '../lib/queryClient.js';
import { formatTimerSeconds } from '../utils/formatTime.js';

const ACTIVE_STUDY_SESSION_KEY = 'academic_active_session_v1';

const StudySessionContext = createContext(null);

function readStoredSession() {
  try {
    const raw = localStorage.getItem(ACTIVE_STUDY_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.id || !parsed.scheduled_start) return null;
    const startMs = new Date(parsed.scheduled_start).getTime();
    if (Date.now() - startMs > 4 * 60 * 60 * 1000) {
      localStorage.removeItem(ACTIVE_STUDY_SESSION_KEY);
      return null;
    }
    return parsed;
  } catch {
    try {
      localStorage.removeItem(ACTIVE_STUDY_SESSION_KEY);
    } catch {}
    return null;
  }
}

function writeStoredSession(session) {
  try {
    if (session) {
      localStorage.setItem(ACTIVE_STUDY_SESSION_KEY, JSON.stringify(session));
    } else {
      localStorage.removeItem(ACTIVE_STUDY_SESSION_KEY);
    }
  } catch {}
}

export function StudySessionProvider({ children }) {
  const { user } = useAuth();
  const userId = user?.id;
  const { showToast } = useToast();
  const qc = useQueryClient();

  const [prevUserId, setPrevUserId] = useState(userId);
  const [activeSession, setActiveSession] = useState(() => (userId ? readStoredSession() : null));
  const [staleSession, setStaleSession] = useState(null);
  const [pendingCompletion, setPendingCompletion] = useState(null);
  const [lastCompletedEvent, setLastCompletedEvent] = useState(null);

  if (userId !== prevUserId) {
    setPrevUserId(userId);
    if (!userId) {
      setActiveSession(null);
      setStaleSession(null);
      setPendingCompletion(null);
    } else {
      const cached = readStoredSession();
      setActiveSession(cached);
    }
  }

  const invalidateAcademicQueries = useCallback(
    (courseId) => {
      if (userId) {
        qc.invalidateQueries({ queryKey: queryKeys.dashboard(userId) });
        qc.invalidateQueries({ queryKey: ['planner', userId] });
      }
      qc.invalidateQueries({ queryKey: ['courses'] });
      if (courseId) {
        qc.invalidateQueries({ queryKey: queryKeys.courseDetail(courseId) });
        qc.invalidateQueries({ queryKey: queryKeys.sessionsHistory(courseId) });
      }
    },
    [qc, userId]
  );

  // Sync with server & localStorage on login / logout
  useEffect(() => {
    if (!userId) {
      writeStoredSession(null);
      return;
    }

    let cancelled = false;

    async function syncFromServer() {
      const { session, error } = await getActiveStudySession(userId);
      if (cancelled || error) return;

      if (!session) {
        setActiveSession(null);
        writeStoredSession(null);
        return;
      }

      const now = Date.now();
      const isStale = session.scheduled_end
        ? now > new Date(session.scheduled_end).getTime()
        : now - new Date(session.scheduled_start).getTime() > 3 * 60 * 60 * 1000;

      if (isStale) {
        setActiveSession(null);
        setStaleSession(session);
        writeStoredSession(null);
      } else {
        setStaleSession(null);
        setActiveSession(session);
        writeStoredSession(session);
      }
    }

    syncFromServer();

    return () => {
      cancelled = true;
    };
  }, [userId]);

  const startSession = useCallback(
    async ({ courseId, courseTitle, topicId, topicTitle, durationMinutes = 45 }) => {
      const { session, error } = await startStudySession({
        courseId,
        courseTitle,
        topicId,
        topicTitle,
        durationMinutes,
      });

      if (error) {
        // Self-healing sync if an active session already exists on server
        if (userId) {
          const { session: existing } = await getActiveStudySession(userId);
          if (existing) {
            const now = Date.now();
            const isStale = existing.scheduled_end
              ? now > new Date(existing.scheduled_end).getTime()
              : now - new Date(existing.scheduled_start).getTime() > 3 * 60 * 60 * 1000;
            if (isStale) {
              setStaleSession(existing);
            } else {
              setActiveSession(existing);
              writeStoredSession(existing);
            }
          }
        }
        showToast(error.message || 'تعذر بدء جلسة المذاكرة', 'error');
        return { session: null, error };
      }

      setActiveSession(session);
      writeStoredSession(session);
      showToast('تم إطلاق جلسة المذاكرة بنجاح', 'success');
      return { session, error: null };
    },
    [showToast, userId]
  );

  const startFromPlannedSession = useCallback(
    async (plannedSession) => {
      const { session, error } = await startPlannedStudySession(plannedSession, userId);

      if (error) {
        if (userId) {
          const { session: existing } = await getActiveStudySession(userId);
          if (existing) {
            const now = Date.now();
            const isStale = existing.scheduled_end
              ? now > new Date(existing.scheduled_end).getTime()
              : now - new Date(existing.scheduled_start).getTime() > 3 * 60 * 60 * 1000;
            if (isStale) setStaleSession(existing);
            else {
              setActiveSession(existing);
              writeStoredSession(existing);
            }
          }
        }
        showToast(error.message || 'تعذر بدء الجلسة المخططة', 'error');
        return { session: null, error };
      }

      setActiveSession(session);
      writeStoredSession(session);
      showToast('تم إطلاق الجلسة من خطتك الأسبوعية', 'success');
      invalidateAcademicQueries(session.course_id);
      return { session, error: null };
    },
    [showToast, userId, invalidateAcademicQueries]
  );

  const requestFinishSession = useCallback(
    ({ isTimeUp = false } = {}) => {
      if (!activeSession) return;
      const startMs = new Date(activeSession.scheduled_start).getTime();
      const nowMs = Date.now();
      const elapsedSeconds = Math.max(0, Math.floor((nowMs - startMs) / 1000));
      const actualEndTime = new Date(nowMs).toISOString();

      if (isTimeUp) {
        showToast('انتهى الوقت المحدد للمذاكرة! وثّق إنجازك الآن', 'warning', 5000);
      }

      setPendingCompletion({
        session: activeSession,
        elapsedSeconds,
        actualEndTime,
        formattedDuration: formatTimerSeconds(elapsedSeconds),
        isTimeUp,
        fromStale: false,
      });
    },
    [activeSession, showToast]
  );

  const resolveStaleAsComplete = useCallback(() => {
    if (!staleSession) return;
    const startMs = new Date(staleSession.scheduled_start).getTime();
    const durationMinutes = staleSession.duration_minutes || 45;
    const cappedEndMs = staleSession.scheduled_end
      ? new Date(staleSession.scheduled_end).getTime()
      : startMs + durationMinutes * 60 * 1000;
    const cappedElapsedSeconds = Math.max(60, Math.floor((cappedEndMs - startMs) / 1000));
    const displayMinutes = Math.max(1, Math.round(cappedElapsedSeconds / 60));

    setPendingCompletion({
      session: staleSession,
      elapsedSeconds: cappedElapsedSeconds,
      actualEndTime: new Date(cappedEndMs).toISOString(),
      formattedDuration: `${displayMinutes} دقيقة`,
      isTimeUp: true,
      fromStale: true,
    });
    setStaleSession(null);
  }, [staleSession]);

  const discardStaleSession = useCallback(async () => {
    if (!staleSession) return;
    const target = staleSession;
    setStaleSession(null);
    writeStoredSession(null);
    const { error } = await cancelStudySession(target.id);
    if (error) {
      showToast('تعذر حذف الجلسة العالقة', 'error');
    } else {
      showToast('تم إلغاء الجلسة العالقة', 'info');
      invalidateAcademicQueries(target.course_id);
    }
  }, [staleSession, showToast, invalidateAcademicQueries]);

  const submitCompletion = useCallback(
    async ({ topicStatus, notes, checkpointLabel }) => {
      if (!pendingCompletion) return { error: new Error('لا توجد جلسة قيد الإنهاء') };

      const { session, elapsedSeconds, actualEndTime } = pendingCompletion;
      writeStoredSession(null);

      const { nextTopicId, error } = await completeStudySession({
        sessionId: session.id,
        courseId: session.course_id,
        topicId: session.topic_id,
        topicStatus,
        notes,
        checkpointLabel,
        actualEndTime,
        elapsedSeconds,
      });

      if (error) {
        showToast('حدث خطأ أثناء حفظ الجلسة', 'error');
        return { error };
      }

      setPendingCompletion(null);
      setActiveSession(null);
      setLastCompletedEvent({
        courseId: session.course_id,
        topicId: session.topic_id,
        nextTopicId,
        at: Date.now(),
      });
      showToast('تم توثيق إنجاز الجلسة بنجاح', 'success');
      invalidateAcademicQueries(session.course_id);
      return { error: null, nextTopicId };
    },
    [pendingCompletion, showToast, invalidateAcademicQueries]
  );

  const dismissCompletionModal = useCallback(() => {
    setPendingCompletion(null);
  }, []);

  const cancelActiveSession = useCallback(async () => {
    if (!activeSession) return;
    const target = activeSession;
    setActiveSession(null);
    setPendingCompletion(null);
    writeStoredSession(null);

    const { error, restored } = await cancelStudySession(target.id);
    if (error) {
      showToast('تعذر إلغاء الجلسة من الخادم', 'error');
    } else {
      showToast(restored ? 'تمت إعادة الجلسة إلى جدولك الأسبوعي' : 'تم إلغاء جلسة المذاكرة', 'info');
      invalidateAcademicQueries(target.course_id);
    }
  }, [activeSession, showToast, invalidateAcademicQueries]);

  return (
    <StudySessionContext.Provider
      value={{
        activeSession,
        isSessionActive: Boolean(activeSession),
        staleSession,
        pendingCompletion,
        lastCompletedEvent,
        startSession,
        startFromPlannedSession,
        requestFinishSession,
        resolveStaleAsComplete,
        discardStaleSession,
        submitCompletion,
        dismissCompletionModal,
        cancelActiveSession,
      }}
    >
      {children}
    </StudySessionContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useStudySession() {
  const ctx = useContext(StudySessionContext);
  if (!ctx) throw new Error('useStudySession must be used inside StudySessionProvider');
  return ctx;
}
