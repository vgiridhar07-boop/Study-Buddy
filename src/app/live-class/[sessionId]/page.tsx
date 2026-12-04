'use client';

import React from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { StorybookHeader } from '@/components/ui/StorybookHeader';
import { LiveClassWorkspace } from '@/components/features/LiveClassWorkspace';

export default function LiveClassSessionPage() {
  const params = useParams<{ sessionId: string }>();
  const searchParams = useSearchParams();
  const sessionId = params?.sessionId || 'today-live';
  const initialBookId = searchParams.get('bookId') || undefined;
  const initialSubject = searchParams.get('subject') || undefined;

  return (
    <main className="min-h-screen w-full bg-[#F7F4EB] font-sans">
      <StorybookHeader />
      <LiveClassWorkspace
        sessionId={sessionId}
        initialBookId={initialBookId}
        initialSubject={initialSubject}
      />
    </main>
  );
}
