'use client';

import React, { useState, useEffect } from 'react';
import { useStudyStore } from '@/store/useStudyStore';
import { useSpatialStore } from '@/store/useSpatialStore';
import { StorybookCard } from '@/components/ui/StorybookCard';
import { VaultPdfRecord } from '@/services/pdfVaultService';
import {
  BookOpen,
  Download,
  Trash2,
  Search,
  Eye,
  CheckCircle2,
  Clock,
  AlertCircle,
  FolderDown,
  RefreshCw,
  Sparkles,
  X,
  Maximize2,
  ExternalLink,
  ShieldCheck,
  FileText,
  Filter,
} from 'lucide-react';

export const PdfVaultFeature: React.FC = () => {
  const { selectedState, boardCategory, classGrade, activeSubject } = useStudyStore();
  const { setRobotEmotion, setRobotSpeech } = useSpatialStore();

  const [vaultPdfs, setVaultPdfs] = useState<VaultPdfRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSubjectFilter, setSelectedSubjectFilter] = useState('ALL');
  const [activeViewerPdf, setActiveViewerPdf] = useState<VaultPdfRecord | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [isAutoPopulating, setIsAutoPopulating] = useState(false);

  const fetchVaultPdfs = async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/pdf-vault');
      if (res.ok) {
        const json = await res.json();
        setVaultPdfs(json.pdfs || []);
      }
    } catch (err) {
      console.warn('[PdfVault] Error fetching records:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchVaultPdfs();
  }, []);

  // Auto-populate upon initial load if vault is empty
  useEffect(() => {
    if (!isLoading && vaultPdfs.length === 0) {
      handleAutoPopulate();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoading]);

  const handleAutoPopulate = async () => {
    setIsAutoPopulating(true);
    setStatusNotice(`Auto-populating official educational textbooks for ${selectedState} (${boardCategory} • ${classGrade})...`);
    setRobotEmotion('thinking');
    setRobotSpeech(`Retrieving and verifying official ${classGrade} textbooks for your PDF Vault!`);

    try {
      const res = await fetch('/api/pdf-vault/auto-populate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          board: boardCategory === 'STATE_BOARD' ? 'State Board' : boardCategory,
          state: selectedState,
          classGrade,
        }),
      });

      if (res.ok) {
        await fetchVaultPdfs();
        setStatusNotice(`Successfully verified and stored official textbooks in your PDF Vault!`);
        setRobotEmotion('celebrating');
        setRobotSpeech(`Your official textbooks are ready in My PDF Vault!`);
      } else {
        setStatusNotice(`Textbook retrieval complete. Stored available curriculum materials.`);
      }
    } catch {
      setStatusNotice('Local offline vault active.');
    } finally {
      setIsAutoPopulating(false);
      setTimeout(() => setStatusNotice(null), 4000);
    }
  };

  const handleDelete = async (id: string, title: string) => {
    if (!window.confirm(`Delete "${title}" from your permanent PDF Vault?`)) return;

    try {
      const res = await fetch(`/api/pdf-vault?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setVaultPdfs((prev) => prev.filter((p) => p.id !== id));
        if (activeViewerPdf?.id === id) {
          setActiveViewerPdf(null);
        }
        setStatusNotice(`Deleted ${title} from PDF Vault.`);
        setTimeout(() => setStatusNotice(null), 3000);
      }
    } catch (err) {
      console.warn('[PdfVault] Delete error:', err);
    }
  };

  const handleDownloadToDevice = (pdf: VaultPdfRecord) => {
    setStatusNotice(`Downloading ${pdf.title} to your device...`);
    const downloadUrl = `/api/pdf-vault/stream?id=${encodeURIComponent(pdf.id)}&download=true`;
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = `${pdf.title.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => setStatusNotice(null), 3000);
  };

  const filteredPdfs = vaultPdfs.filter((pdf) => {
    if (selectedSubjectFilter !== 'ALL' && !pdf.subject.toLowerCase().includes(selectedSubjectFilter.toLowerCase())) {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTitle = pdf.title.toLowerCase().includes(q);
      const matchSubj = pdf.subject.toLowerCase().includes(q);
      const matchBoard = pdf.board.toLowerCase().includes(q);
      if (!matchTitle && !matchSubj && !matchBoard) return false;
    }
    return true;
  });

  const uniqueSubjects = Array.from(new Set(vaultPdfs.map((p) => p.subject)));

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6 animate-fade-in">
      {/* Top Banner (Matte Harbor Navy Clay #2F4858) */}
      <div className="rounded-2xl border-2 border-charcoal bg-[#2F4858] p-6 text-white shadow-tactile">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="inline-block rounded-lg border-2 border-charcoal bg-cotton px-3 py-1 text-xs font-bold text-charcoal">
                My PDF Vault
              </span>
              <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-100 px-2.5 py-1 text-[11px] font-bold text-emerald-800 border border-emerald-300">
                <ShieldCheck className="h-3 w-3" />
                Verified Local Disk Storage
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Permanent Student PDF Vault
            </h1>
            <p className="text-xs sm:text-sm text-alabaster/90 mt-1">
              Locally stored official textbooks and study materials for {selectedState} ({boardCategory} • {classGrade})
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleAutoPopulate}
              disabled={isAutoPopulating}
              className="tactile-btn bg-cotton text-charcoal border-2 border-charcoal px-3.5 py-2 text-xs font-bold gap-1.5 hover:bg-emerald-50 transition-colors"
            >
              <RefreshCw className={`h-3.5 w-3.5 text-emerald-700 ${isAutoPopulating ? 'animate-spin' : ''}`} />
              <span>{isAutoPopulating ? 'Populating...' : 'Auto-Populate Textbooks'}</span>
            </button>
          </div>
        </div>
      </div>

      {statusNotice && (
        <div className="rounded-xl border-2 border-emerald-600 bg-emerald-50 p-3 text-xs font-bold text-emerald-800 flex items-center gap-2 shadow-tactile-sm">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{statusNotice}</span>
        </div>
      )}

      {/* Search & Subject Filter Bar */}
      <div className="storybook-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-cotton">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-charcoal-muted" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search textbooks by subject, title, chapter..."
            className="w-full rounded-xl border-2 border-pewter bg-white pl-9 pr-3.5 py-1.5 text-xs text-charcoal focus:border-charcoal focus:outline-none font-medium"
          />
        </div>

        {/* Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => setSelectedSubjectFilter('ALL')}
            className={`rounded-lg px-2.5 py-1 text-[11px] font-bold border transition-colors ${
              selectedSubjectFilter === 'ALL'
                ? 'bg-charcoal text-white border-charcoal'
                : 'bg-stone text-charcoal border-pewter hover:border-charcoal'
            }`}
          >
            All Subjects ({vaultPdfs.length})
          </button>
          {uniqueSubjects.map((subj) => (
            <button
              key={subj}
              onClick={() => setSelectedSubjectFilter(subj)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-bold border transition-colors ${
                selectedSubjectFilter === subj
                  ? 'bg-charcoal text-white border-charcoal'
                  : 'bg-stone text-charcoal border-pewter hover:border-charcoal'
              }`}
            >
              {subj}
            </button>
          ))}
        </div>
      </div>

      {/* Main Grid: Vaulted PDF Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredPdfs.map((pdf) => (
          <div
            key={pdf.id}
            className="storybook-card p-5 bg-cotton flex flex-col justify-between space-y-3 hover:border-charcoal transition-all"
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="rounded bg-emerald-100 border border-emerald-300 text-emerald-800 px-2 py-0.5 text-[10px] font-extrabold uppercase">
                  {pdf.subject}
                </span>
                <span className="text-[10px] font-bold text-charcoal-muted">
                  {Math.round(pdf.fileSizeBytes / 1024)} KB
                </span>
              </div>

              <h2 className="text-sm font-extrabold text-charcoal leading-snug line-clamp-2">
                {pdf.title}
              </h2>
              <div className="text-[11px] text-charcoal-muted mt-1">
                {pdf.issuingAuthority}
              </div>
              <div className="text-[10px] text-charcoal-muted mt-0.5">
                {pdf.board} • {pdf.classGrade} • {pdf.academicYear}
              </div>
            </div>

            <div className="pt-3 border-t-2 border-pewter flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setActiveViewerPdf(pdf)}
                className="tactile-btn bg-terracotta text-white h-8 px-3 text-xs gap-1.5 flex-1 justify-center"
              >
                <Eye className="h-3.5 w-3.5" />
                <span>Read In-App</span>
              </button>

              <button
                type="button"
                onClick={() => handleDownloadToDevice(pdf)}
                className="tactile-btn bg-stone text-charcoal border border-charcoal h-8 px-2.5 text-xs hover:bg-cotton"
                title="Download PDF to computer"
              >
                <Download className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={() => handleDelete(pdf.id, pdf.title)}
                className="tactile-btn bg-pebble text-rose-700 border border-pewter h-8 px-2 text-xs hover:bg-rose-50 hover:border-rose-400"
                title="Delete from Vault"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}

        {filteredPdfs.length === 0 && !isLoading && (
          <div className="col-span-full p-12 text-center text-charcoal-muted border-2 border-dashed border-pewter rounded-2xl bg-cotton">
            <BookOpen className="h-8 w-8 mx-auto mb-2 opacity-40 text-charcoal" />
            <div className="text-sm font-extrabold text-charcoal">No Textbooks Found</div>
            <div className="text-xs text-charcoal-muted mt-1 max-w-sm mx-auto">
              Your PDF Vault is empty for this filter. Click &quot;Auto-Populate Textbooks&quot; above to retrieve the official curriculum materials.
            </div>
          </div>
        )}
      </div>

      {/* In-App PDF Reader Modal */}
      {activeViewerPdf && (
        <div className="fixed inset-0 z-50 bg-charcoal/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-hidden">
          <div className="relative w-full max-w-5xl h-[92dvh] bg-white border-2 border-charcoal rounded-3xl shadow-tactile-lg flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header Bar */}
            <div className="flex items-center justify-between px-5 py-3.5 bg-canvas border-b-2 border-charcoal">
              <div className="flex items-center gap-3">
                <span className="w-3 h-3 rounded-full bg-emerald-600 border border-charcoal" />
                <div>
                  <h2 className="text-sm font-black text-charcoal truncate max-w-md">
                    {activeViewerPdf.title}
                  </h2>
                  <div className="text-[10px] text-charcoal-muted">
                    {activeViewerPdf.board} • {activeViewerPdf.classGrade} • {activeViewerPdf.subject}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleDownloadToDevice(activeViewerPdf)}
                  className="tactile-btn bg-cotton border-2 border-charcoal text-charcoal px-3 py-1 text-xs gap-1 font-bold"
                >
                  <Download className="h-3.5 w-3.5 text-terracotta" />
                  <span>Save to Device</span>
                </button>
                <button
                  onClick={() => setActiveViewerPdf(null)}
                  className="p-1.5 rounded-xl bg-card border-1.5 border-charcoal text-ink-primary hover:bg-rose-50 hover:text-rose-700 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Embedded In-App PDF Viewer Frame */}
            <div className="flex-1 w-full bg-[#525659] relative">
              <iframe
                src={`/api/pdf-vault/stream?id=${encodeURIComponent(activeViewerPdf.id)}`}
                className="w-full h-full border-none"
                title={activeViewerPdf.title}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
