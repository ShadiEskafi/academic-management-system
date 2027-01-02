import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

export const queryKeys = {
  dashboard: (userId) => ['dashboard', userId],
  semesters: (userId) => ['semesters', userId],
  courses: (semesterId) => ['courses', semesterId],
  courseDetail: (courseId) => ['courseDetail', courseId],
  assessments: (courseId) => ['assessments', courseId],
  sessionsHistory: (courseId) => ['sessionsHistory', courseId],
  availability: (userId) => ['availability', userId],
  classSchedules: (semesterId) => ['classSchedules', semesterId],
  planner: (userId, weekStartYmd) => ['planner', userId, weekStartYmd],
  gpaData: (userId, semesterId) => ['gpaData', userId, semesterId],
  notifications: (userId) => ['notifications', userId],
  admin: () => ['admin'],
};
