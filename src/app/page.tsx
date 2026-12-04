'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useStudyStore } from '@/store/useStudyStore';
import { AppShell } from '@/components/layout/AppShell';
import { Loader2 } from 'lucide-react';

export default function HomePage() {
  const router = useRouter();
  const { user } = useStudyStore();
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);

  useEffect(() => {
    let isMounted = true;

    async function verifySession() {
      if (user && user.isAuthenticated) {
        if (isMounted) setIsCheckingAuth(false);
        return;
      }

      try {
        const res = await fetch('/api/auth/session');
        const data = await res.json();
        if (data && data.authenticated && data.user) {
          useStudyStore.getState().setUser(data.user);
          if (isMounted) setIsCheckingAuth(false);
          return;
        }
      } catch {
        // Fall through to redirect
      }

      if (isMounted) {
        router.replace('/login');
      }
    }

    verifySession();

    return () => {
      isMounted = false;
    };
  }, [user, router]);

  if (isCheckingAuth) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-[#F6F5F0]">
        <div className="flex items-center gap-3 rounded-2xl bg-white px-6 py-4 border-2 border-[#1E2229] shadow-[3px_3px_0_#1E2229]">
          <Loader2 className="h-5 w-5 animate-spin text-[#C9644A]" />
          <span className="text-sm font-bold text-[#1E2229]">Authenticating Study Buddy Session...</span>
        </div>
      </div>
    );
  }

  return <AppShell />;
}
