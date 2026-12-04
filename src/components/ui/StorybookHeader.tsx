'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useSpatialStore } from '@/store/useSpatialStore';
import { useStudyStore, getSubjectsForClass } from '@/store/useStudyStore';
import { localCacheSync } from '@/lib/indexedDbSync';
import { AuthModal } from './AuthModal';
import {
  ALL_INDIAN_STATES_AND_UTS,
  BoardCategory,
  IntermediateGroup,
  getAvailableLevels,
  getStreamOptions,
  isPost10thLevel,
} from '@/config/indianEducationStructure';
import {
  BookOpen,
  ChevronLeft,
  Download,
  Library,
  LogIn,
  LogOut,
  MapPin,
  Archive,
  User,
  PlusCircle,
} from 'lucide-react';

export const StorybookHeader: React.FC = () => {
  const { activeFeature, resetToHub, setActiveFeature } = useSpatialStore();
  const {
    user,
    setUser,
    selectedState,
    setSelectedState,
    boardCategory,
    setBoardCategory,
    classGrade,
    setClassGrade,
    intermediateGroup,
    setIntermediateGroup,
    activeSubject,
    setActiveSubject,
    savedNotes,
    savedPhotos,
  } = useStudyStore();

  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

  React.useEffect(() => {
    if (!user.isAuthenticated) {
      fetch('/api/auth/session')
        .then((res) => res.json())
        .then((data) => {
          if (data && data.authenticated && data.user) {
            setUser(data.user);
          }
        })
        .catch(() => {});
    }
  }, [user.isAuthenticated, setUser]);

  const availableLevels = getAvailableLevels(selectedState, boardCategory);
  const streamOptions = getStreamOptions(selectedState, boardCategory, classGrade);
  const isPost10 = isPost10thLevel(classGrade);
  const availableSubjects = getSubjectsForClass(classGrade, intermediateGroup);

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      await localCacheSync.clearAll();
    } catch (err) {
      console.warn('[Header] Logout note:', err);
    }
    setUser({ id: '', name: '', email: '', isAuthenticated: false });
    useSpatialStore.getState().setRobotEmotion('idle');
    useSpatialStore.getState().setRobotSpeech('Logged out cleanly. You can log in anytime.');
  };

  const handleOpenVaultCreate = () => {
    setActiveFeature('vault');
    useSpatialStore.getState().setRobotSpeech('Opening Vault study pad for notes and scans.');
  };

  return (
    <>
      <header
        className="sticky top-0 z-50 w-full h-16 px-4 sm:px-6 transition-all select-none"
        style={{
          backgroundColor: '#FFFFFF',
          borderBottom: '2px solid #1E2229',
          boxShadow: '0 4px 0 #1E2229',
        }}
      >
        {/* Strict 3-Column Grid for Mathematical & Optical Centering */}
        <div className="mx-auto h-full grid w-full max-w-[1400px] grid-cols-[1fr_auto_1fr] items-center gap-4">
          {/* COLUMN 1: Brand & Back-to-Hub Toggle */}
          <div className="flex items-center gap-2 justify-self-start">
            {activeFeature ? (
              <button
                onClick={resetToHub}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-black text-[#1E2229] bg-[#FFFFFF] hover:bg-[#EAE8E1] transition-all border-2 border-[#1E2229] shadow-[2px_2px_0_#1E2229] cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4 text-blue-600" />
                <span>Back to 3D Books World</span>
              </button>
            ) : (
              <Link href="/" className="flex items-center gap-2 select-none cursor-pointer">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-600 border-2 border-[#1E2229] shadow-[2px_2px_0_#1E2229] text-white">
                  <BookOpen className="h-4 w-4" />
                </div>
                <div className="flex flex-col">
                  <span className="text-sm font-black tracking-tight text-[#1E2229] leading-none">
                    SmartEdu 3D
                  </span>
                  <span className="text-[10px] font-black text-indigo-700 tracking-wide mt-0.5">
                    Spatial Learning Arena
                  </span>
                </div>
              </Link>
            )}
          </div>

          {/* COLUMN 2: Dead-Center Live Academic Context Switcher */}
          <div className="flex items-center gap-1.5 rounded-full border-2 border-[#1E2229] bg-[#FFFFFF] px-3.5 py-1.5 shadow-[2px_2px_0_#1E2229] justify-self-center pointer-events-auto z-50">
            {/* 1. State Selector */}
            <div className="flex items-center gap-1 text-xs">
              <MapPin className="h-3.5 w-3.5 text-blue-600 shrink-0" />
              <select
                value={selectedState}
                onChange={(e) => {
                  setSelectedState(e.target.value);
                  const newLvls = getAvailableLevels(e.target.value, boardCategory);
                  if (!newLvls.includes(classGrade)) {
                    setClassGrade(newLvls[newLvls.length - 1]);
                  }
                  useSpatialStore.getState().setRobotSpeech(`State switched to ${e.target.value}.`);
                }}
                className="bg-transparent py-0.5 text-xs font-bold text-[#1E2229] focus:outline-none cursor-pointer hover:text-blue-600 transition-colors"
                title="Select Indian State / UT"
              >
                {ALL_INDIAN_STATES_AND_UTS.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <span className="h-3.5 w-0.5 bg-[#C8C4B8] mx-0.5" />

            {/* 2. Board Category Selector */}
            <select
              value={boardCategory}
              onChange={(e) => {
                const val = e.target.value as BoardCategory;
                setBoardCategory(val);
                const newLvls = getAvailableLevels(selectedState, val);
                if (!newLvls.includes(classGrade)) {
                  setClassGrade(newLvls[newLvls.length - 1]);
                }
                useSpatialStore.getState().setRobotSpeech(`Curriculum switched to ${val}.`);
              }}
              className="bg-transparent py-0.5 text-xs font-black text-indigo-700 focus:outline-none cursor-pointer hover:text-indigo-900 transition-colors"
              title="Select Board"
            >
              <option value="STATE_BOARD">State Board</option>
              <option value="CBSE">CBSE (National)</option>
              <option value="ICSE">ICSE / ISC</option>
            </select>

            <span className="h-3.5 w-0.5 bg-[#C8C4B8] mx-0.5" />

            {/* 3. Class / Level Selector */}
            <select
              value={classGrade}
              onChange={(e) => {
                setClassGrade(e.target.value);
                useSpatialStore.getState().setRobotSpeech(`Level set to ${e.target.value}.`);
              }}
              className="bg-transparent py-0.5 text-xs font-bold text-[#1E2229] focus:outline-none cursor-pointer hover:text-blue-600 transition-colors"
              title="Select Class / Level"
            >
              {availableLevels.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}
                </option>
              ))}
            </select>

            {/* 4. Stream Selector (Only when Post-10th Level is Active) */}
            {isPost10 && streamOptions.length > 0 && (
              <>
                <span className="h-3.5 w-0.5 bg-[#C8C4B8] mx-0.5" />
                <select
                  value={intermediateGroup}
                  onChange={(e) => {
                    const grp = e.target.value as IntermediateGroup;
                    setIntermediateGroup(grp);
                    useSpatialStore
                      .getState()
                      .setRobotSpeech(`Stream set to ${grp}. High-yield notes active.`);
                  }}
                  className="bg-blue-50 py-0.5 px-1.5 rounded-md text-xs font-black text-blue-700 focus:outline-none cursor-pointer border border-blue-200"
                  title="Select Major Subject Stream"
                >
                  {streamOptions.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.id}
                    </option>
                  ))}
                </select>
              </>
            )}

            <span className="h-3.5 w-0.5 bg-[#C8C4B8] mx-0.5" />

            {/* 5. Subject Selector (Dynamically filtered by Class & Stream) */}
            <select
              value={activeSubject}
              onChange={(e) => {
                setActiveSubject(e.target.value);
                useSpatialStore.getState().setRobotSpeech(`Active subject set to ${e.target.value}.`);
              }}
              className="bg-transparent py-0.5 text-xs font-black text-emerald-700 focus:outline-none cursor-pointer hover:text-emerald-900 transition-colors"
              title="Select Subject"
            >
              {availableSubjects.map((sub) => (
                <option key={sub} value={sub}>
                  {sub}
                </option>
              ))}
            </select>
          </div>

          {/* COLUMN 3: Official Books, Library, Live Class, Vault & Auth */}
          <div className="flex items-center gap-2 justify-self-end">
            <Link
              href="/books/download"
              className="hidden xl:inline-flex items-center gap-1.5 rounded-full border-2 border-[#1E2229] bg-[#FAF8F2] px-3 py-1.5 text-xs font-bold text-[#1E2229] shadow-[2px_2px_0_#1E2229] hover:bg-[#EAE8E1] transition-all"
              title="Download Official Government Textbooks"
            >
              <Download className="h-3.5 w-3.5 text-[#2E6F5E]" />
              <span>Official Books</span>
            </Link>

            <Link
              href="/books/library"
              className="hidden xl:inline-flex items-center gap-1.5 rounded-full border-2 border-[#1E2229] bg-[#FAF8F2] px-3 py-1.5 text-xs font-bold text-[#1E2229] shadow-[2px_2px_0_#1E2229] hover:bg-[#EAE8E1] transition-all"
              title="Open Private IndexedDB Book Library"
            >
              <Library className="h-3.5 w-3.5 text-[#C85A32]" />
              <span>My Books</span>
            </Link>

            {/* Live Class Shortcut */}
            <Link
              href="/live-class"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full border-2 border-[#1E2229] bg-[#C9644A] px-3 py-1.5 text-xs font-black text-white shadow-[2px_2px_0_#1E2229] hover:opacity-95 transition-all"
              title="Open Live Class with Official Textbook & AI Live Notes"
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>Live Class</span>
            </Link>

            {/* Live Vault Count Badge */}
            <div
              onClick={() => setActiveFeature('vault')}
              className="hidden md:flex items-center gap-1.5 rounded-full border-2 border-[#1E2229] bg-[#FFFFFF] px-3 py-1.5 text-xs font-bold text-emerald-800 hover:bg-[#EAE8E1] transition-all cursor-pointer shadow-[2px_2px_0_#1E2229]"
              title="Open Vault Locker"
            >
              <Archive className="h-3.5 w-3.5 text-emerald-600" />
              <span>
                {savedNotes.length} Notes • {savedPhotos.length} Scans
              </span>
            </div>

            {/* Quick + Add Note / Scan Button */}
            <button
              onClick={handleOpenVaultCreate}
              className="hidden lg:flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold text-[#1E2229] bg-[#FFFFFF] hover:bg-[#EAE8E1] border-2 border-[#1E2229] shadow-[2px_2px_0_#1E2229] transition-all cursor-pointer"
              title="Create note or upload scan in Vault"
            >
              <PlusCircle className="h-3.5 w-3.5 text-indigo-600" />
              <span>+ Add Note</span>
            </button>

            {/* Login / Profile Button */}
            {user.isAuthenticated ? (
              <div className="flex items-center gap-2">
                <Link
                  href="/login"
                  className="hidden sm:flex items-center gap-1.5 rounded-full border-2 border-[#1E2229] bg-[#FFFFFF] px-3 py-1 text-xs font-bold text-[#1E2229] shadow-[2px_2px_0_#1E2229] hover:bg-[#EAE8E1]"
                  title="Edit Academic Profile"
                >
                  <User className="h-3.5 w-3.5 text-blue-600" />
                  <span className="max-w-[100px] truncate">{user.name}</span>
                </Link>
                <button
                  onClick={handleLogout}
                  className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold text-rose-700 bg-[#FFFFFF] hover:bg-rose-50 border-2 border-[#1E2229] shadow-[2px_2px_0_#1E2229] transition-all cursor-pointer"
                  title="Sign out of student account"
                >
                  <LogOut className="h-3.5 w-3.5 text-rose-600" />
                  <span className="hidden sm:inline">Log Out</span>
                </button>
              </div>
            ) : (
              <Link
                href="/login"
                className="flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-black text-white bg-blue-600 hover:bg-blue-700 border-2 border-[#1E2229] shadow-[2px_2px_0_#1E2229] transition-all hover:scale-105 active:scale-95 cursor-pointer"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>Study Buddy Login</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Centered Auth Modal Fallback */}
      <AuthModal isOpen={isAuthModalOpen} onClose={() => setIsAuthModalOpen(false)} />
    </>
  );
};
