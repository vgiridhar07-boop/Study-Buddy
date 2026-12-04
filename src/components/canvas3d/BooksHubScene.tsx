'use client';

import React from 'react';
import { RobotHeroHub } from './RobotHeroHub';
import { StorybookModuleCard } from '@/components/ui/StorybookModuleCard';
import { useStudyStore } from '@/store/useStudyStore';

export const BooksHubScene: React.FC = () => {
  const {
    selectedState,
    boardCategory,
    classGrade,
    intermediateGroup,
    activeSubject,
    savedNotes,
    savedPhotos,
  } = useStudyStore();

  return (
    <div
      className="w-full max-w-[1440px] mx-auto min-h-[calc(100dvh-64px)] px-4 sm:px-6 lg:px-8 py-3.5 sm:py-5 flex flex-col justify-between overflow-x-hidden select-none"
      style={{
        backgroundColor: '#F6F5F0',
      }}
    >
      {/* 1. UPPER 12-COLUMN BENTO ARENA (Left Wing, Center Robot Hub, Right Wing) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-4 lg:gap-5 items-stretch w-full mb-4">
        {/* LEFT WING (Columns 1–4): 2 Storybook Cards Stacked Vertically */}
        <div className="lg:col-span-4 flex flex-col gap-4 justify-between h-full">
          {/* Card 1: Photo & Note Vault (Matte Forest Sage #4E876C) */}
          <StorybookModuleCard
            featureKey="vault"
            title="Real Notes & Photo Vault"
            subtitle="Persistent Locker, Camera Snaps & Scans"
            color="#4E876C"
            bgColor="#EAE8E1"
            buttonColor="#4E876C"
            actionText="Open Vault →"
            previewText={`${savedNotes.length} notes & ${savedPhotos.length} handwritten camera scans stored safely.`}
            className="flex-1 min-h-[160px] sm:min-h-[175px]"
          />

          {/* Card 2: Syllabus & Notes (Matte Harbor Blue #3D6B88) */}
          <StorybookModuleCard
            featureKey="syllabus"
            title="Live Syllabus & Web Notes"
            subtitle="Official Board Search & Blueprint Diff"
            color="#3D6B88"
            bgColor="#EAE8E1"
            buttonColor="#3D6B88"
            actionText="Explore Syllabus →"
            previewText={`Live verified ${selectedState} (${boardCategory}) ${classGrade} [${intermediateGroup}] syllabus.`}
            className="flex-1 min-h-[160px] sm:min-h-[175px]"
          />
        </div>

        {/* CENTER STAGE (Columns 5–8): The 3D Cute AI Robot Kid Hub */}
        <div className="md:col-span-2 lg:col-span-4 flex items-center justify-center h-full min-h-[340px] sm:min-h-[365px]">
          <RobotHeroHub />
        </div>

        {/* RIGHT WING (Columns 9–12): 2 Storybook Cards Stacked Vertically */}
        <div className="lg:col-span-4 flex flex-col gap-4 justify-between h-full">
          {/* Card 3: Quiz Arena (Matte Berry Plum #7E5A7B) */}
          <StorybookModuleCard
            featureKey="exams"
            title="Quizzes & PYQ Question Bank"
            subtitle="1M, 2M, 4M, 8M Tiered Past Exam Hub"
            color="#7E5A7B"
            bgColor="#EAE8E1"
            buttonColor="#7E5A7B"
            actionText="Take Quiz →"
            previewText={`Past-year board questions & rubric practice for ${activeSubject}.`}
            className="flex-1 min-h-[160px] sm:min-h-[175px]"
          />

          {/* Card 4: Study Roadmap (Matte Amber Marigold #D99B38) */}
          <StorybookModuleCard
            featureKey="roadmap"
            title="AI Study Roadmap & Planner"
            subtitle="Daily Learning Path & Masterclasses"
            color="#D99B38"
            bgColor="#EAE8E1"
            buttonColor="#D99B38"
            actionText="View Roadmap →"
            previewText={`Day 1 roadmap focus for ${activeSubject} with high-yield tutorial masterclass hub.`}
            className="flex-1 min-h-[160px] sm:min-h-[175px]"
          />
        </div>
      </div>

      {/* 2. LOWER SHELF ROW: 2 Broad Storybook Cards (Textbooks & AI Voice Tutor) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 lg:gap-5 w-full">
        {/* Card 5: Official Govt Textbook PDFs (Matte Terracotta Clay #C9644A) */}
        <StorybookModuleCard
          featureKey="textbooks"
          title="Official Govt Textbook PDFs"
          subtitle="NCERT, BIEAP, TSBIE, KTBS & SCERT Books"
          color="#C9644A"
          bgColor="#EAE8E1"
          buttonColor="#C9644A"
          actionText="Download PDF ↓"
          previewText={`Official board curriculum textbooks ready for in-app reading and one-click PDF download.`}
          className="min-h-[150px] sm:min-h-[160px]"
        />

        {/* Card 6: AI Voice Tutor & Translator (Matte Teal Pine #3B7A7A) */}
        <StorybookModuleCard
          featureKey="voice"
          title="Voice Tutor & Translator"
          subtitle="Real-Time Audio Concept Explainer"
          color="#3B7A7A"
          bgColor="#EAE8E1"
          buttonColor="#3B7A7A"
          actionText="Voice Chat →"
          previewText={`Clarify tricky questions out loud with your cute AI Study Buddy in your preferred language.`}
          className="min-h-[150px] sm:min-h-[160px]"
        />
      </div>
    </div>
  );
};
