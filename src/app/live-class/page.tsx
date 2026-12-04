'use client';

import React, { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { StorybookHeader } from '@/components/ui/StorybookHeader';
import { LiveClassWorkspace } from '@/components/features/LiveClassWorkspace';

function LiveClassInner() {
  const searchParams = useSearchParams();
  const initialBookId = searchParams.get('bookId') || undefined;
  const initialSubject = searchParams.get('subject') || undefined;

  return (
    <LiveClassWorkspace
      sessionId="today-live"
      initialBookId={initialBookId}
      initialSubject={initialSubject}
    />
  );
}

export default function LiveClassPage() {
  return (
    <main className="min-h-screen w-full bg-[#F7F4EB] font-sans">
      <StorybookHeader />
      <Suspense fallback={null}>
        <LiveClassInner />
      </Suspense>
    </main>
  );
}
