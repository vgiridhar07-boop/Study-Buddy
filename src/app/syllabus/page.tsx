'use client';

import React from 'react';
import Link from 'next/link';
import { ChevronLeft, BookOpen } from 'lucide-react';
import { FullSyllabusExplorer } from '@/components/features/FullSyllabusExplorer';

export default function SyllabusPage() {
  return (
    <div
      className="min-h-screen w-full flex flex-col items-center p-4 sm:p-6 lg:p-8"
      style={{
        backgroundColor: '#F6F5F0',
      }}
    >
      {/* 1. TOP MINIMAL NAVIGATION BAR */}
      <div className="w-full max-w-[1440px] flex items-center justify-between mb-4">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold text-[#1E2229] bg-[#FFFFFF] hover:bg-[#EAE8E1] transition-all border-2 border-[#1E2229] shadow-[2px_2px_0_#1E2229]"
        >
          <ChevronLeft className="h-4 w-4 text-blue-600" />
          <span>Return to 3D Study Hub</span>
        </Link>

        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-black text-[#1E2229] bg-[#FFFFFF] border-2 border-[#1E2229] shadow-[2px_2px_0_#1E2229]">
          <BookOpen className="h-4 w-4 text-[#3D6B88]" />
          <span>SmartEdu 3D • Complete Web Syllabus Explorer</span>
        </div>
      </div>

      {/* 2. MAIN FULL SYLLABUS EXPLORER WORKSPACE */}
      <div className="w-full max-w-[1440px]">
        <FullSyllabusExplorer />
      </div>
    </div>
  );
}
