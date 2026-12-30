'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from './authContext';
import type { UserRole } from './auth';

export function useRequireAuth(allowedRoles?: UserRole[]) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!user) { router.replace('/login'); return; }
    if (allowedRoles && !allowedRoles.includes(user.role)) {
      router.replace(user.role === 'dealer' ? '/admin/dashboard' : '/chat');
    }
  }, [user, loading, router, allowedRoles]);

  return { user, loading };
}
