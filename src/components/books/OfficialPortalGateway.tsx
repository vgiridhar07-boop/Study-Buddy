'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ALL_INDIAN_STATES_AND_UTS } from '@/config/indianEducationStructure';
import { getRankedOfficialPortals } from '@/data/govtTextbookPortals';
import { getSubjectsForClass, useStudyStore } from '@/store/useStudyStore';
import {
  cleanBookTitleFromFilename,
  importBookPdf,
  validatePdfMagicBytes,
} from '@/lib/db/bookStorage';
import type { EducationBoard, OfficialGovtPortal } from '@/types/education';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  FileUp,
  Globe,
  Info,
  Library,
  Loader2,
  MapPin,
  Search,
  ShieldCheck,
} from 'lucide-react';

interface OfficialPortalGatewayProps {
  compact?: boolean;
  defaultSubject?: string;
  onBookImported?: (bookId: string) => void;
}

export const OfficialPortalGateway: React.FC<OfficialPortalGatewayProps> = ({
  compact = false,
  defaultSubject,
  onBookImported,
}) => {
  const router = useRouter();
  const {
    user,
    selectedState,
    boardCategory,
    classGrade,
    intermediateGroup,
    preferredLanguage,
    activeSubject,
  } = useStudyStore();

  const [browseBoard, setBrowseBoard] = useState<EducationBoard>(
    (boardCategory as EducationBoard) || 'CBSE'
  );
  const [browseState, setBrowseState] = useState<string>(selectedState || 'Andhra Pradesh');
  const [stateSearch, setStateSearch] = useState<string>('');

  // Quick inline PDF import state
  const subjects = useMemo(
    () => getSubjectsForClass(classGrade, intermediateGroup),
    [classGrade, intermediateGroup]
  );
  const [importSubject, setImportSubject] = useState<string>(
    defaultSubject || activeSubject || subjects[0] || 'Science'
  );
  const [importTitle, setImportTitle] = useState<string>('');
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [importBusy, setImportBusy] = useState<boolean>(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccess, setImportSuccess] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState<boolean>(false);

  const filteredStates = useMemo(() => {
    const q = stateSearch.trim().toLowerCase();
    if (!q) return ALL_INDIAN_STATES_AND_UTS;
    return ALL_INDIAN_STATES_AND_UTS.filter((s) => s.toLowerCase().includes(q));
  }, [stateSearch]);

  const ranked = useMemo(
    () =>
      getRankedOfficialPortals({
        board: browseBoard,
        stateName: browseState,
      }),
    [browseBoard, browseState]
  );

  const handleFileCandidate = async (file: File | undefined | null) => {
    if (!file) return;
    setImportError(null);
    setImportSuccess(null);

    const check = await validatePdfMagicBytes(file);
    if (!check.valid) {
      setPendingFile(null);
      setImportError(check.error || 'Invalid PDF file.');
      return;
    }

    setPendingFile(file);
    if (!importTitle.trim()) {
      setImportTitle(cleanBookTitleFromFilename(file.name));
    }
  };

  const handleImportSubmit = async () => {
    if (!pendingFile) return;
    setImportBusy(true);
    setImportError(null);
    try {
      const saved = await importBookPdf({
        file: pendingFile,
        userId: user.id || 'local-student',
        title: importTitle.trim() || cleanBookTitleFromFilename(pendingFile.name),
        board: browseBoard,
        stateName: browseState,
        classLevel: classGrade,
        subject: importSubject,
        medium: preferredLanguage || 'English',
        sourcePortalId: ranked.primaryPortals[0]?.id,
      });

      setImportSuccess(
        `"${saved.title}" validated (%PDF-) and saved to My Books Library (${saved.subject}).`
      );
      setPendingFile(null);
      setImportTitle('');
      onBookImported?.(saved.id);
    } catch (err: any) {
      setImportError(err?.message || 'Could not import PDF into IndexedDB.');
    } finally {
      setImportBusy(false);
    }
  };

  const renderPortalCard = (portal: OfficialGovtPortal, highlight: boolean) => (
    <article
      key={portal.id}
      className={`rounded-2xl border-2 p-4 sm:p-5 flex flex-col justify-between gap-4 transition-colors ${
        highlight
          ? 'border-[#1E242B] bg-[#FFFFFF] shadow-tactile'
          : 'border-[#D8D2C5] bg-[#FAF8F2]'
      }`}
    >
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-md bg-[#E8F0EC] border border-[#2E6F5E]/30 px-2.5 py-0.5 text-[11px] font-bold text-[#2E6F5E]">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
            <span>Official Govt / Board Source</span>
          </span>
          <span className="rounded-md bg-[#EFECE2] border border-[#D8D2C5] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#1E242B]">
            {portal.domain}
          </span>
        </div>

        <h3 className="text-base font-extrabold text-[#1E242B] leading-snug">
          {portal.name}
        </h3>

        <p className="text-xs text-[#4A5562] leading-relaxed">
          {portal.description}
        </p>

        <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#4A5562] pt-1">
          <span className="rounded bg-[#EFECE2] px-2 py-0.5 font-semibold text-[#1E242B]">
            {portal.supportedClasses}
          </span>
          <span className="rounded bg-[#EFECE2] px-2 py-0.5 font-semibold text-[#1E242B]">
            Mediums: {portal.languages.slice(0, 4).join(', ')}
            {portal.languages.length > 4 ? ` +${portal.languages.length - 4}` : ''}
          </span>
        </div>

        {portal.notes && (
          <div className="rounded-xl bg-[#FEF7EA] border border-[#D99B26]/40 px-3 py-2 text-xs text-[#1E242B] flex items-start gap-2">
            <Info className="h-4 w-4 text-[#C85A32] shrink-0 mt-0.5" />
            <span>{portal.notes}</span>
          </div>
        )}
      </div>

      <div className="pt-2 border-t border-[#D8D2C5]/70 flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-semibold text-[#4A5562]">
          {portal.isDirectPdfPortal ? 'Direct Official PDF Download' : 'Official Syllabuses & Book Lists'}
        </span>
        <a
          href={portal.url}
          target="_blank"
          rel="noopener noreferrer"
          className={`tactile-btn px-3.5 py-2 text-xs gap-1.5 ${
            highlight
              ? 'bg-[#C85A32] text-white'
              : 'bg-[#FFFFFF] text-[#1E242B]'
          }`}
        >
          <span>Open Official Portal &amp; Download PDF</span>
          <ExternalLink className="h-3.5 w-3.5 shrink-0" />
        </a>
      </div>
    </article>
  );

  return (
    <div className={compact ? 'space-y-5' : 'mx-auto max-w-[1280px] space-y-6 p-4 sm:p-6 text-[#1E242B]'}>
      {/* Top Gateway Header */}
      {!compact && (
        <section className="rounded-2xl border-2 border-[#1E242B] bg-[#FFFFFF] p-5 sm:p-6 shadow-tactile">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 rounded-md bg-[#EFECE2] px-2.5 py-1 text-xs font-bold text-[#1E242B]">
                <Globe className="h-3.5 w-3.5 text-[#C85A32]" />
                <span>Verified Official Government Portal Redirects</span>
              </div>
              <h1 className="text-2xl font-extrabold tracking-tight text-[#1E242B]">
                Download Official Textbooks
              </h1>
              <p className="text-sm text-[#4A5562] max-w-2xl">
                Open your Board or State SCERT website directly to download authentic textbook PDFs to your device, then attach them to your private offline library for Live Classes.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                href="/books/library"
                className="tactile-btn bg-[#EFECE2] text-[#1E242B] px-4 py-2 text-xs gap-1.5"
              >
                <Library className="h-4 w-4 text-[#2E6F5E]" />
                <span>My Books Library</span>
              </Link>
              <Link
                href="/live-class"
                className="tactile-btn bg-[#2E6F5E] text-white px-4 py-2 text-xs gap-1.5"
              >
                <BookOpen className="h-4 w-4" />
                <span>Go to Live Class</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* Board / State Filter Bar + 3-Step Helper */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-8 rounded-2xl border-2 border-[#1E242B] bg-[#FFFFFF] p-4 sm:p-5 shadow-tactile space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-[#D8D2C5] pb-4">
            <div className="space-y-1">
              <h2 className="text-sm font-extrabold text-[#1E242B]">
                Select Board &amp; State / Union Territory
              </h2>
              <p className="text-xs text-[#4A5562]">
                Defaulted to your profile ({boardCategory} • {selectedState}). Switch freely to browse NCERT, CISCE, or any State Board.
              </p>
            </div>
          </div>

          {/* Board Pills */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {(
              [
                { id: 'CBSE', title: 'CBSE (NCERT)', sub: 'National NCERT Textbooks' },
                { id: 'ICSE', title: 'ICSE / ISC (CISCE)', sub: 'Syllabuses & Book Lists' },
                { id: 'STATE_BOARD', title: 'State Board (SCERT)', sub: '28 States & 8 UTs' },
              ] as const
            ).map((b) => {
              const active = browseBoard === b.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setBrowseBoard(b.id)}
                  className={`rounded-xl border-2 p-3 text-left transition-all cursor-pointer ${
                    active
                      ? 'border-[#1E242B] bg-[#1E242B] text-white shadow-tactile-sm'
                      : 'border-[#D8D2C5] bg-[#FAF8F2] text-[#1E242B] hover:border-[#1E242B]'
                  }`}
                >
                  <div className="text-xs font-extrabold">{b.title}</div>
                  <div className={`text-[11px] mt-0.5 ${active ? 'text-[#EFECE2]' : 'text-[#4A5562]'}`}>
                    {b.sub}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Searchable State / UT Selector */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#1E242B] mb-1">
                Filter State / UT
              </label>
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-[#4A5562] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={stateSearch}
                  onChange={(e) => setStateSearch(e.target.value)}
                  placeholder="Type state name (e.g. Telangana, Odisha)..."
                  className="w-full rounded-xl border border-[#D8D2C5] bg-[#FAF8F2] pl-8 pr-3 py-2 text-xs text-[#1E242B] focus:border-[#1E242B] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#1E242B] mb-1">
                Active State / Union Territory ({filteredStates.length})
              </label>
              <div className="relative">
                <MapPin className="h-3.5 w-3.5 text-[#C85A32] absolute left-3 top-1/2 -translate-y-1/2" />
                <select
                  value={browseState}
                  onChange={(e) => setBrowseState(e.target.value)}
                  className="w-full rounded-xl border border-[#1E242B] bg-[#FFFFFF] pl-8 pr-3 py-2 text-xs font-bold text-[#1E242B] focus:outline-none"
                >
                  {filteredStates.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                  {!filteredStates.includes(browseState) && (
                    <option value={browseState}>{browseState}</option>
                  )}
                </select>
              </div>
            </div>
          </div>

          {/* Routing Explanation Banner */}
          <div className="rounded-xl border border-[#D8D2C5] bg-[#EFECE2] px-3.5 py-2.5 text-xs font-semibold text-[#1E242B]">
            {ranked.guidanceBanner}
          </div>

          {/* Primary Matched Portals */}
          <div className="space-y-3">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#4A5562]">
              Recommended Official Portal(s) for {browseBoard === 'STATE_BOARD' ? browseState : browseBoard}
            </h3>
            <div className="grid grid-cols-1 gap-4">
              {ranked.primaryPortals.map((p) => renderPortalCard(p, true))}
            </div>
          </div>

          {/* Secondary / Free Reference Portals */}
          {ranked.secondaryPortals.length > 0 && (
            <div className="space-y-3 pt-2">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#4A5562]">
                Additional National Reference Portals
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {ranked.secondaryPortals.map((p) => renderPortalCard(p, false))}
              </div>
            </div>
          )}
        </section>

        {/* RIGHT SIDEBAR: 3-Step Helper + Instant PDF Attach Dropzone */}
        <aside className="lg:col-span-4 space-y-5">
          {/* 3-Step Download & Link Helper */}
          <div className="rounded-2xl border-2 border-[#1E242B] bg-[#FFFFFF] p-4 sm:p-5 shadow-tactile space-y-3">
            <h2 className="text-sm font-extrabold text-[#1E242B]">
              How to Link Your Official Book (3 Steps)
            </h2>
            <ol className="space-y-2.5 text-xs text-[#1E242B]">
              <li className="flex items-start gap-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#C85A32] text-[11px] font-extrabold text-white">
                  1
                </span>
                <span>
                  Click <strong>Open Official Portal &amp; Download PDF</strong> to visit the government site in a new tab.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#2E6F5E] text-[11px] font-extrabold text-white">
                  2
                </span>
                <span>
                  Choose your Class (<strong>{classGrade}</strong>), Subject, and Medium on that site and download the PDF to your device.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#1E242B] text-[11px] font-extrabold text-white">
                  3
                </span>
                <span>
                  Return here and attach that <code>.pdf</code> file below to unlock offline viewing &amp; page-aware AI Q&amp;A in Live Classes.
                </span>
              </li>
            </ol>
          </div>

          {/* Direct PDF Import Widget */}
          <div className="rounded-2xl border-2 border-[#1E242B] bg-[#FFFFFF] p-4 sm:p-5 shadow-tactile space-y-3">
            <h2 className="text-sm font-extrabold text-[#1E242B] flex items-center gap-2">
              <FileUp className="h-4 w-4 text-[#2E6F5E]" />
              <span>Attach Downloaded Official PDF</span>
            </h2>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                void handleFileCandidate(e.dataTransfer.files?.[0]);
              }}
              className={`rounded-xl border-2 border-dashed p-4 text-center transition-colors ${
                dragActive
                  ? 'border-[#2E6F5E] bg-[#E8F0EC]'
                  : 'border-[#D8D2C5] bg-[#FAF8F2]'
              }`}
            >
              <input
                id="gateway-pdf-upload"
                type="file"
                accept=".pdf,application/pdf"
                className="hidden"
                onChange={(e) => void handleFileCandidate(e.target.files?.[0])}
              />
              <label
                htmlFor="gateway-pdf-upload"
                className="cursor-pointer flex flex-col items-center gap-2"
              >
                <FileUp className="h-6 w-6 text-[#C85A32]" />
                <span className="text-xs font-bold text-[#1E242B]">
                  {pendingFile
                    ? pendingFile.name
                    : 'Drop downloaded PDF here or click to choose'}
                </span>
                <span className="text-[11px] text-[#4A5562]">
                  Validated locally with %PDF- check • Stored privately in browser IndexedDB
                </span>
              </label>
            </div>

            {pendingFile && (
              <div className="space-y-2.5 pt-1">
                <div>
                  <label className="block text-[11px] font-bold text-[#1E242B] mb-1">
                    Book Title
                  </label>
                  <input
                    type="text"
                    value={importTitle}
                    onChange={(e) => setImportTitle(e.target.value)}
                    className="w-full rounded-xl border border-[#D8D2C5] bg-[#FAF8F2] px-3 py-1.5 text-xs text-[#1E242B]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#1E242B] mb-1">
                    Bind to Subject ({classGrade})
                  </label>
                  <select
                    value={importSubject}
                    onChange={(e) => setImportSubject(e.target.value)}
                    className="w-full rounded-xl border border-[#D8D2C5] bg-[#FAF8F2] px-3 py-1.5 text-xs font-bold text-[#1E242B]"
                  >
                    {subjects.map((sub) => (
                      <option key={sub} value={sub}>
                        {sub}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => void handleImportSubmit()}
                  disabled={importBusy}
                  className="tactile-btn w-full bg-[#2E6F5E] text-white py-2 text-xs gap-1.5"
                >
                  {importBusy ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Validating &amp; Indexing PDF...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Save to My Books Library</span>
                    </>
                  )}
                </button>
              </div>
            )}

            {importError && (
              <div className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs text-rose-800 flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{importError}</span>
              </div>
            )}

            {importSuccess && (
              <div className="rounded-xl border border-[#2E6F5E]/40 bg-[#E8F0EC] p-3 text-xs text-[#1E242B] space-y-2">
                <div className="font-bold text-[#2E6F5E] flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{importSuccess}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => router.push('/books/library')}
                    className="text-[11px] font-bold underline text-[#1E242B]"
                  >
                    Open My Books Library
                  </button>
                  <button
                    type="button"
                    onClick={() => router.push('/live-class')}
                    className="text-[11px] font-bold underline text-[#C85A32]"
                  >
                    Open in Live Class
                  </button>
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
};
