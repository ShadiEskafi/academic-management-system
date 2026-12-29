import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

const LEGACY_PREFIXES = [
  '/dashboard',
  '/planner',
  '/availability',
  '/semesters',
  '/login',
  '/onboarding',
  '/admin',
  '/forgot-password',
  '/reset-password',
];

export function LegacyHashRedirect() {
  const navigate = useNavigate();

  useEffect(() => {
    const hash = window.location.hash;
    if (!hash || !hash.startsWith('#/')) return;
    if (hash.includes('access_token=') || hash.includes('type=recovery')) return;

    const target = hash.slice(1);
    const pathOnly = target.split('?')[0];

    if (pathOnly === '/' || LEGACY_PREFIXES.some((p) => pathOnly === p || pathOnly.startsWith(`${p}/`))) {
      navigate(target, { replace: true });
    }
  }, [navigate]);

  return null;
}
