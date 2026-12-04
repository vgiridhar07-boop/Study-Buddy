'use client';

import React, { Suspense, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { CuteRobotFace3D, playRobotSound } from './CuteRobotFace3D';
import { useSpatialStore, RobotEmotion } from '@/store/useSpatialStore';
import { useStudyStore } from '@/store/useStudyStore';
import { Sparkles, HelpCircle, BookOpen, Sparkle, Radio } from 'lucide-react';

export const RobotHeroHub: React.FC = () => {
  const { robotSpeech, setRobotSpeech, setRobotEmotion } = useSpatialStore();
  const {
    user,
    selectedState,
    boardCategory,
    classGrade,
    intermediateGroup,
    studyTrack,
    studentAge,
    activeSubject,
  } = useStudyStore();

  const [isLoadingChip, setIsLoadingChip] = useState(false);

  const cleanGrade = classGrade.replace(/Class\s*/i, '');
  const cleanBoard = boardCategory === 'STATE_BOARD' ? 'State Board' : boardCategory;

  const handleChipClick = async (chipId: string) => {
    setIsLoadingChip(true);
    setRobotEmotion('THINKING_GENERATING');

    try {
      const res = await fetch('/api/study-buddy/interact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: user?.name || 'vgiri',
          studentAge,
          selectedState,
          boardCategory,
          classGrade,
          intermediateGroup,
          studyTrack,
          activeSubject,
          chip: chipId,
        }),
      });
      const data = await res.json();
      if (data.speech) {
        setRobotSpeech(data.speech);
        if (data.sound) playRobotSound(data.sound);
        if (data.emotion) setRobotEmotion(data.emotion as RobotEmotion);
      }
    } catch {
      setRobotSpeech(
        `Let's conquer ${activeSubject}! Practice high-yield 2M & 4M questions to build momentum!`
      );
      setRobotEmotion('CELEBRATE_DANCE');
    } finally {
      setIsLoadingChip(false);
    }
  };

  return (
    <div
      className="relative flex flex-col items-center justify-between h-full w-full rounded-[24px] p-4 sm:p-5 select-none"
      style={{
        backgroundColor: '#FFFFFF',
        border: '2px solid #1E2229',
        boxShadow: '0 6px 0 #1E2229, 0 12px 24px -4px rgba(30, 34, 41, 0.08)',
      }}
    >
      {/* 1. SOLID MATTE SPEECH BUBBLE (Nordic Studio Palette) */}
      <div className="relative w-full max-w-[360px] z-20">
        <div
          className="relative rounded-[18px] px-4 py-3 text-center flex flex-col items-center gap-1.5 transition-all duration-200"
          style={{
            backgroundColor: '#FFFFFF',
            border: '2px solid #1E2229',
            boxShadow: '0 3px 0 #1E2229',
          }}
        >
          {/* Primary Speech Text */}
          <div className="text-[12.5px] font-bold text-slate-900 leading-snug">
            {robotSpeech ||
              'Hello! I am your AI Study Buddy! Pick any storybook card around me or boop my antennas!'}
          </div>

          {/* Context Breadcrumb Pill */}
          <div
            className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wide"
            style={{
              backgroundColor: '#EAE8E1',
              color: '#1E2229',
            }}
          >
            <span>{selectedState}</span>
            <span className="opacity-40">•</span>
            <span>{cleanBoard}</span>
            <span className="opacity-40">•</span>
            <span>{cleanGrade}</span>
            <span className="opacity-40">•</span>
            <span className="font-extrabold text-blue-700">{intermediateGroup || activeSubject}</span>
          </div>

          {/* Speech Bubble Tail */}
          <div
            className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-0 h-0 border-x-[7px] border-x-transparent border-t-[8px]"
            style={{ borderTopColor: '#1E2229' }}
          />
        </div>
      </div>

      {/* 2. 3D CAP-FREE TWIN-ANTENNA ROBOT KID CANVAS */}
      <div className="relative w-full h-[220px] sm:h-[235px] flex items-center justify-center my-1 cursor-pointer">
        <Canvas
          camera={{ position: [0, 0, 4.3], fov: 42 }}
          gl={{ alpha: true, antialias: true }}
          className="w-full h-full"
        >
          <Suspense fallback={null}>
            <ambientLight intensity={1.35} />
            <directionalLight position={[4, 6, 5]} intensity={1.1} />
            <directionalLight position={[-4, 3, -2]} intensity={0.4} color="#EAE8E1" />

            {/* Cute 3D AI Robot Kid with Twin Animated Antennas */}
            <CuteRobotFace3D position={[0, -0.05, 0]} scale={0.96} />

            <OrbitControls
              enablePan={false}
              enableZoom={false}
              maxPolarAngle={Math.PI / 2 + 0.1}
              minPolarAngle={Math.PI / 2 - 0.25}
              maxAzimuthAngle={Math.PI / 8}
              minAzimuthAngle={-Math.PI / 8}
              dampingFactor={0.06}
            />
          </Suspense>
        </Canvas>

        {/* Interaction Hint Pill */}
        <div className="absolute bottom-1 right-2 text-[9.5px] font-bold text-slate-700 bg-white/95 px-2.5 py-0.5 rounded-full border border-slate-300 pointer-events-none shadow-xs">
          Tap face or boop antennas!
        </div>
      </div>

      {/* 3. DYNAMIC INTERACTIVE PROMPT CHIPS */}
      <div className="flex flex-wrap items-center justify-center gap-1.5 w-full pt-1">
        <button
          type="button"
          disabled={isLoadingChip}
          onClick={() => handleChipClick('memory_trick')}
          className="flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-bold text-slate-800 bg-[#EAE8E1] hover:bg-[#DDD9CE] transition-all border border-[#C8C4B8] cursor-pointer hover:scale-105 active:scale-95"
        >
          <Sparkles className="h-3 w-3 text-indigo-600" />
          <span>Memory Trick</span>
        </button>

        <button
          type="button"
          disabled={isLoadingChip}
          onClick={() => handleChipClick('quick_quiz')}
          className="flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-bold text-slate-800 bg-[#EAE8E1] hover:bg-[#DDD9CE] transition-all border border-[#C8C4B8] cursor-pointer hover:scale-105 active:scale-95"
        >
          <HelpCircle className="h-3 w-3 text-blue-600" />
          <span>Quick 1M Quiz</span>
        </button>

        <button
          type="button"
          disabled={isLoadingChip}
          onClick={() => handleChipClick('summarize_chapter')}
          className="flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-bold text-slate-800 bg-[#EAE8E1] hover:bg-[#DDD9CE] transition-all border border-[#C8C4B8] cursor-pointer hover:scale-105 active:scale-95"
        >
          <BookOpen className="h-3 w-3 text-emerald-600" />
          <span>Summarize</span>
        </button>

        <button
          type="button"
          disabled={isLoadingChip}
          onClick={() => handleChipClick('boop_antennas')}
          className="flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-bold text-slate-800 bg-[#EAE8E1] hover:bg-[#DDD9CE] transition-all border border-[#C8C4B8] cursor-pointer hover:scale-105 active:scale-95"
        >
          <Radio className="h-3 w-3 text-amber-600" />
          <span>Boop Antennas!</span>
        </button>
      </div>
    </div>
  );
};
