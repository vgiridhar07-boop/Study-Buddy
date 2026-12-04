'use client';

import React from 'react';
import dynamic from 'next/dynamic';
import { useSpatialStore } from '@/store/useSpatialStore';
import { StorybookHeader } from '@/components/ui/StorybookHeader';
import { SyllabusFeature } from '@/components/features/SyllabusFeature';
import { VaultFeature } from '@/components/features/VaultFeature';
import { TextbooksFeature } from '@/components/features/TextbooksFeature';
import { RoadmapFeature } from '@/components/features/RoadmapFeature';
import { ExamsFeature } from '@/components/features/ExamsFeature';
import { VoiceTutorFeature } from '@/components/features/VoiceTutorFeature';
import { LiveClassWorkspace } from '@/components/features/LiveClassWorkspace';
import { Loader2 } from 'lucide-react';

const BooksHubScene = dynamic(
  () => import('@/components/canvas3d/BooksHubScene').then((mod) => mod.BooksHubScene),
  {
    ssr: false,
    loading: () => (
      <div
        className="flex h-[calc(100dvh-64px)] w-full items-center justify-center select-none"
        style={{
          backgroundColor: '#F6F5F0',
        }}
      >
        <div className="flex items-center gap-3 rounded-2xl bg-white px-6 py-4 border-2 border-[#1E2229] shadow-[3px_3px_0_#1E2229]">
          <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
          <span className="text-sm font-bold text-[#1E2229]">Opening 3D Study Room...</span>
        </div>
      </div>
    ),
  }
);

export default function DashboardPage() {
  const { activeFeature } = useSpatialStore();

  return (
    <main className={`relative flex min-h-screen w-full flex-col items-center bg-alabaster font-sans ${activeFeature ? '' : 'overflow-hidden max-h-screen'}`}>
      <StorybookHeader />

      <div className={activeFeature ? 'hidden' : 'block h-[calc(100dvh-64px)] w-full overflow-hidden'}>
        <BooksHubScene />
      </div>

      {activeFeature && (
        <div className="w-full max-w-[1360px] mx-auto min-h-[calc(100dvh-64px)] px-4 py-6 sm:px-8">
          {activeFeature === 'live_class' && <LiveClassWorkspace />}
          {activeFeature === 'syllabus' && <SyllabusFeature />}
          {activeFeature === 'vault' && <VaultFeature />}
          {activeFeature === 'textbooks' && <TextbooksFeature />}
          {activeFeature === 'roadmap' && <RoadmapFeature />}
          {activeFeature === 'exams' && <ExamsFeature />}
          {activeFeature === 'voice' && <VoiceTutorFeature />}
        </div>
      )}
    </main>
  );
}
