'use client';

import React from 'react';
import { useSpatialStore, FeatureKey } from '@/store/useSpatialStore';
import { useStudyStore } from '@/store/useStudyStore';
import { isPost10thLevel } from '@/config/indianEducationStructure';

export interface StorybookModuleCardProps {
  featureKey: FeatureKey;
  title: string;
  subtitle: string;
  color: string;
  bgColor: string;
  buttonColor: string;
  actionText: string;
  previewText: string;
  className?: string;
}

export const StorybookModuleCard: React.FC<StorybookModuleCardProps> = ({
  featureKey,
  title,
  subtitle,
  color,
  bgColor,
  buttonColor,
  actionText,
  previewText,
  className = '',
}) => {
  const { setActiveFeature, setHoveredBook } = useSpatialStore();
  const {
    selectedState,
    boardCategory,
    classGrade,
    intermediateGroup,
    activeSubject,
  } = useStudyStore();

  const cleanGrade = classGrade.replace(/Class\s*/i, '');
  const cleanBoard = boardCategory === 'STATE_BOARD' ? 'STATE BOARD' : boardCategory;
  const isPost10 = isPost10thLevel(classGrade);

  const handleCardClick = () => {
    setActiveFeature(featureKey);
  };

  const handleActionClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (featureKey === 'textbooks') {
      window.location.href = `/api/textbooks/download?state=${encodeURIComponent(
        selectedState
      )}&board=${encodeURIComponent(boardCategory)}&classGrade=${encodeURIComponent(
        classGrade
      )}&subject=${encodeURIComponent(activeSubject)}`;
    } else {
      setActiveFeature(featureKey);
    }
  };

  return (
    <div
      onClick={handleCardClick}
      onMouseEnter={() => setHoveredBook(featureKey)}
      onMouseLeave={() => setHoveredBook(null)}
      className={`group relative flex flex-col justify-between rounded-[22px] cursor-pointer transition-all duration-200 select-none ${className}`}
      style={{
        backgroundColor: '#FFFFFF',
        border: '2px solid #1E2229',
        boxShadow: '0 4px 0 #1E2229, 0 8px 16px -4px rgba(30, 34, 41, 0.08)',
      }}
    >
      {/* 1. Left Color Cloth Spine Strip */}
      <div
        className="absolute left-0 inset-y-0 w-3 rounded-l-[20px]"
        style={{ backgroundColor: color }}
      />

      {/* 2. Multi-Layer Stepped Paper Edges Underneath (Tactile Nordic Paper Thickness) */}
      <div
        className="absolute inset-x-3 -bottom-1.5 h-2 rounded-b-xl -z-10"
        style={{ backgroundColor: '#DDD9CE' }}
      />
      <div
        className="absolute inset-x-4 -bottom-0.5 h-1.5 rounded-b-xl -z-10"
        style={{ backgroundColor: '#EAE8E1' }}
      />

      {/* 3. Main Internal Two-Page Storybook Layout */}
      <div className="flex flex-col sm:flex-row w-full h-full p-4 pl-5 gap-3.5">
        {/* LEFT PAGE (55% Width on Desktop): Title, Context & Dynamic Subject */}
        <div className="flex-1 flex flex-col justify-between">
          <div>
            {/* Top Category Badge */}
            <div
              className="inline-flex items-center gap-1 text-[10px] font-black tracking-wider uppercase text-[#525866]"
            >
              <span>{cleanBoard}</span>
              <span>•</span>
              <span>{cleanGrade}</span>
              {isPost10 && intermediateGroup && (
                <>
                  <span>•</span>
                  <span className="text-blue-700 font-extrabold">{intermediateGroup}</span>
                </>
              )}
            </div>

            {/* Book Title */}
            <h3 className="font-black text-[#1E2229] leading-snug break-words mt-1 text-[15.5px]">
              {title}
            </h3>

            {/* Subtitle */}
            <p className="text-[11.5px] font-medium text-[#525866] mt-0.5 line-clamp-1">
              {subtitle}
            </p>
          </div>

          {/* Bottom Dynamic Subject Pill (Visibly updates when header dropdown changes) */}
          <div className="pt-2">
            <span
              className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border border-[#1E2229]/20 shadow-xs"
              style={{
                backgroundColor: bgColor,
                color: buttonColor,
              }}
            >
              {activeSubject}
            </span>
          </div>
        </div>

        {/* CENTRAL VERTICAL SPINE CREASE (Visible on Desktop) */}
        <div
          className="hidden sm:block w-[1.5px] h-full self-stretch shrink-0 bg-[#EAE8E1]"
        />

        {/* RIGHT PAGE (45% Width on Desktop): Live Preview & Action Button */}
        <div className="sm:w-[46%] flex flex-col justify-between">
          <div>
            <span
              className="text-[9.5px] font-black uppercase tracking-wider block text-[#525866]"
            >
              LIVE PREVIEW
            </span>
            <p className="text-[11px] text-[#525866] font-medium leading-relaxed line-clamp-2 mt-0.5">
              {previewText}
            </p>
          </div>

          {/* Action Button */}
          <div className="flex justify-end mt-2 pt-1">
            <button
              type="button"
              onClick={handleActionClick}
              className="px-3.5 py-1.5 rounded-full text-white font-black text-[11px] transition-all duration-150 hover:scale-105 active:scale-95 cursor-pointer whitespace-nowrap border border-[#1E2229]"
              style={{
                backgroundColor: buttonColor,
                boxShadow: '0 2px 0 #1E2229',
              }}
            >
              {actionText}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
