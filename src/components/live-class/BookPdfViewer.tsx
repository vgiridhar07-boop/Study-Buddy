'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  getConfiguredPdfJs,
  getLocalBookAllText,
  getLocalBookBlob,
  getLocalBookPageText,
  toggleBookBookmark,
  updateLocalBookMeta,
} from '@/lib/db/bookStorage';
import type { LocalBookRecord } from '@/types/education';
import {
  Bookmark,
  BookmarkCheck,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Search,
  Sparkles,
  ZoomIn,
} from 'lucide-react';

interface BookPdfViewerProps {
  book: LocalBookRecord;
  allSubjectBooks: LocalBookRecord[];
  onSelectBook: (bookId: string) => void;
  onBookmarksChanged?: (bookmarks: number[]) => void;
  onExplainPageWithAi?: (pageNumber: number, pageText: string) => void;
}

type ZoomOption = 'fit-width' | 0.75 | 1 | 1.25 | 1.5;

export const BookPdfViewer: React.FC<BookPdfViewerProps> = ({
  book,
  allSubjectBooks,
  onSelectBook,
  onBookmarksChanged,
  onExplainPageWithAi,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const textLayerRef = useRef<HTMLDivElement>(null);

  const [pdfDoc, setPdfDoc] = useState<any>(null);
  const [totalPages, setTotalPages] = useState<number>(book.pageCount || 1);
  const [currentPage, setCurrentPage] = useState<number>(book.lastOpenedPage || 1);
  const [pageInput, setPageInput] = useState<string>(String(book.lastOpenedPage || 1));
  const [zoomOption, setZoomOption] = useState<ZoomOption>('fit-width');
  const [containerWidth, setContainerWidth] = useState<number>(680);
  const [loadingDoc, setLoadingDoc] = useState<boolean>(true);
  const [renderingPage, setRenderingPage] = useState<boolean>(false);
  const [docError, setDocError] = useState<string | null>(null);
  const [bookmarks, setBookmarks] = useState<number[]>(book.bookmarks || []);

  // Search within PDF
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [searchOpen, setSearchOpen] = useState<boolean>(false);
  const [searchHits, setSearchHits] = useState<Array<{ page: number; snippet: string }>>([]);
  const [searching, setSearching] = useState<boolean>(false);

  // Measure container width cleanly for Fit Width zoom
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.contentRect.width > 120) {
          setContainerWidth(Math.floor(entry.contentRect.width - 32));
        }
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Sync bookmark state when active book changes
  useEffect(() => {
    setBookmarks(book.bookmarks || []);
    setCurrentPage(book.lastOpenedPage || 1);
    setPageInput(String(book.lastOpenedPage || 1));
    setSearchHits([]);
    setSearchQuery('');
  }, [book.id, book.bookmarks, book.lastOpenedPage]);

  // Load PDFDocumentProxy from IndexedDB Blob and destroy cleanly on book switch/unmount
  useEffect(() => {
    let cancelled = false;
    let activeTask: any = null;
    let activeDoc: any = null;

    setLoadingDoc(true);
    setDocError(null);

    (async () => {
      try {
        const blob = await getLocalBookBlob(book.id);
        if (!blob) {
          throw new Error(
            'PDF binary was not found in local IndexedDB storage. Please re-import the file.'
          );
        }
        const pdfjs = await getConfiguredPdfJs();
        const bytes = new Uint8Array(await blob.arrayBuffer());
        const loadingTask = pdfjs.getDocument({ data: bytes });
        activeTask = loadingTask;
        const doc = await loadingTask.promise;

        if (cancelled) {
          await doc.cleanup();
          await loadingTask.destroy();
          return;
        }

        activeDoc = doc;
        setPdfDoc(doc);
        setTotalPages(doc.numPages);
        setCurrentPage((prev) => Math.min(Math.max(1, prev), doc.numPages));
      } catch (err: any) {
        if (!cancelled) {
          setDocError(err?.message || 'Unable to open PDF inside viewer.');
          setPdfDoc(null);
        }
      } finally {
        if (!cancelled) {
          setLoadingDoc(false);
        }
      }
    })();

    return () => {
      cancelled = true;
      if (activeDoc) {
        void activeDoc.cleanup();
      }
      if (activeTask) {
        void activeTask.destroy();
      }
    };
  }, [book.id]);

  // Render active page to Canvas + TextLayer with explicit RenderTask cancellation
  useEffect(() => {
    if (!pdfDoc) return;
    let cancelled = false;
    let activeRenderTask: any = null;
    let activeTextLayer: any = null;
    let activePage: any = null;

    setRenderingPage(true);

    (async () => {
      try {
        const pdfjs = await getConfiguredPdfJs();
        const safePageNum = Math.min(Math.max(1, currentPage), pdfDoc.numPages);
        const page = await pdfDoc.getPage(safePageNum);
        if (cancelled) {
          page.cleanup();
          return;
        }
        activePage = page;

        const baseViewport = page.getViewport({ scale: 1 });
        const scale =
          zoomOption === 'fit-width'
            ? Math.max(0.5, Math.min(2.2, containerWidth / Math.max(1, baseViewport.width)))
            : zoomOption;

        const viewport = page.getViewport({ scale });
        const outputScale = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;

        const canvas = canvasRef.current;
        const textDiv = textLayerRef.current;
        if (!canvas || !textDiv) return;

        canvas.width = Math.floor(viewport.width * outputScale);
        canvas.height = Math.floor(viewport.height * outputScale);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const transform =
          outputScale !== 1 ? [outputScale, 0, 0, outputScale, 0, 0] : undefined;

        activeRenderTask = page.render({
          canvas,
          canvasContext: ctx,
          viewport,
          transform,
        });
        await activeRenderTask.promise;

        if (cancelled) return;

        // Render selectable text layer aligned cleanly over canvas
        textDiv.innerHTML = '';
        textDiv.style.width = `${Math.floor(viewport.width)}px`;
        textDiv.style.height = `${Math.floor(viewport.height)}px`;
        textDiv.style.setProperty('--scale-factor', String(viewport.scale));

        activeTextLayer = new pdfjs.TextLayer({
          textContentSource: page.streamTextContent(),
          container: textDiv,
          viewport,
        });
        await activeTextLayer.render();

        void updateLocalBookMeta(book.id, { lastOpenedPage: safePageNum });
      } catch (err: any) {
        if (err?.name !== 'RenderingCancelledException' && !cancelled) {
          console.warn('[BookPdfViewer] Render warning:', err?.message || err);
        }
      } finally {
        if (!cancelled) {
          setRenderingPage(false);
        }
      }
    })();

    return () => {
      cancelled = true;
      if (activeRenderTask) {
        try {
          activeRenderTask.cancel();
        } catch {
          // Ignore already completed render task
        }
      }
      if (activeTextLayer) {
        try {
          activeTextLayer.cancel();
        } catch {
          // Ignore cancelled text layer
        }
      }
      if (activePage) {
        try {
          activePage.cleanup();
        } catch {
          // Ignore page cleanup errors
        }
      }
    };
  }, [book.id, containerWidth, currentPage, pdfDoc, zoomOption]);

  const goToPage = useCallback(
    (target: number) => {
      const clamped = Math.min(Math.max(1, target), totalPages);
      setCurrentPage(clamped);
      setPageInput(String(clamped));
    },
    [totalPages]
  );

  const handleToggleBookmark = async () => {
    const next = await toggleBookBookmark(book.id, currentPage);
    setBookmarks(next);
    onBookmarksChanged?.(next);
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim().toLowerCase();
    if (!q) {
      setSearchHits([]);
      return;
    }
    setSearching(true);
    try {
      const indexedPages = await getLocalBookAllText(book.id);
      const hits: Array<{ page: number; snippet: string }> = [];

      const entries = Object.entries(indexedPages);
      if (entries.length > 0) {
        for (const [pStr, text] of entries) {
          const idx = text.toLowerCase().indexOf(q);
          if (idx >= 0) {
            const start = Math.max(0, idx - 35);
            const end = Math.min(text.length, idx + q.length + 55);
            hits.push({
              page: Number(pStr),
              snippet: `${start > 0 ? '...' : ''}${text.slice(start, end)}${end < text.length ? '...' : ''}`,
            });
          }
          if (hits.length >= 12) break;
        }
      } else if (pdfDoc) {
        // Fallback scan first 30 pages directly if background index hasn't finished yet
        const maxScan = Math.min(pdfDoc.numPages, 30);
        for (let p = 1; p <= maxScan; p++) {
          const page = await pdfDoc.getPage(p);
          const tc = await page.getTextContent();
          const str = tc.items.map((i: any) => i.str || '').join(' ');
          page.cleanup();
          const idx = str.toLowerCase().indexOf(q);
          if (idx >= 0) {
            hits.push({
              page: p,
              snippet: str.slice(Math.max(0, idx - 30), idx + q.length + 50),
            });
          }
          if (hits.length >= 12) break;
        }
      }

      setSearchHits(hits);
    } finally {
      setSearching(false);
    }
  };

  const handleExplainCurrentPage = async () => {
    if (!onExplainPageWithAi) return;
    let extracted = await getLocalBookPageText(book.id, currentPage);
    if (!extracted && pdfDoc) {
      try {
        const page = await pdfDoc.getPage(currentPage);
        const tc = await page.getTextContent();
        extracted = tc.items
          .map((i: any) => (typeof i?.str === 'string' ? i.str : ''))
          .join(' ')
          .replace(/\s+/g, ' ')
          .trim();
        page.cleanup();
      } catch {
        extracted = '';
      }
    }
    onExplainPageWithAi(
      currentPage,
      extracted || `Page ${currentPage} of "${book.title}" (no selectable text extracted).`
    );
  };

  const isBookmarked = bookmarks.includes(currentPage);

  return (
    <div className="rounded-2xl border-2 border-[#1E242B] bg-[#FFFFFF] p-3.5 sm:p-4 shadow-tactile space-y-3">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D8D2C5] pb-3">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <BookOpen className="h-4 w-4 text-[#C85A32] shrink-0" />
          {allSubjectBooks.length > 1 ? (
            <select
              value={book.id}
              onChange={(e) => onSelectBook(e.target.value)}
              className="max-w-[240px] truncate rounded-lg border border-[#1E242B] bg-[#FAF8F2] px-2.5 py-1 text-xs font-extrabold text-[#1E242B]"
            >
              {allSubjectBooks.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.title}
                </option>
              ))}
            </select>
          ) : (
            <span className="truncate max-w-[240px] text-xs font-extrabold text-[#1E242B]">
              {book.title}
            </span>
          )}
        </div>

        {/* Navigation + Zoom + Bookmarks + Explain */}
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Page Stepper + Direct Input */}
          <div className="inline-flex items-center rounded-lg border border-[#D8D2C5] bg-[#FAF8F2] px-1 py-0.5 text-xs">
            <button
              type="button"
              onClick={() => goToPage(currentPage - 1)}
              disabled={currentPage <= 1 || loadingDoc}
              className="p-1 rounded hover:bg-[#EFECE2] disabled:opacity-40"
              aria-label="Previous PDF Page"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const parsed = parseInt(pageInput, 10);
                if (!Number.isNaN(parsed)) goToPage(parsed);
              }}
              className="inline-flex items-center gap-1 px-1"
            >
              <input
                type="text"
                inputMode="numeric"
                value={pageInput}
                onChange={(e) => setPageInput(e.target.value)}
                onBlur={() => {
                  const parsed = parseInt(pageInput, 10);
                  if (!Number.isNaN(parsed)) goToPage(parsed);
                  else setPageInput(String(currentPage));
                }}
                aria-label="Page number"
                className="w-10 rounded border border-[#D8D2C5] bg-white px-1 py-0.5 text-center text-[11px] font-bold"
              />
              <span className="text-[11px] font-semibold text-[#4A5562]">
                / {totalPages}
              </span>
            </form>
            <button
              type="button"
              onClick={() => goToPage(currentPage + 1)}
              disabled={currentPage >= totalPages || loadingDoc}
              className="p-1 rounded hover:bg-[#EFECE2] disabled:opacity-40"
              aria-label="Next PDF Page"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Zoom Presets */}
          <div className="inline-flex items-center gap-1 rounded-lg border border-[#D8D2C5] bg-[#FAF8F2] px-2 py-1 text-xs">
            <ZoomIn className="h-3.5 w-3.5 text-[#4A5562]" />
            <select
              value={String(zoomOption)}
              onChange={(e) => {
                const v = e.target.value;
                setZoomOption(v === 'fit-width' ? 'fit-width' : (Number(v) as ZoomOption));
              }}
              className="bg-transparent text-[11px] font-bold text-[#1E242B] focus:outline-none"
              aria-label="Zoom level"
            >
              <option value="fit-width">Fit Width</option>
              <option value="0.75">75%</option>
              <option value="1">100%</option>
              <option value="1.25">125%</option>
              <option value="1.5">150%</option>
            </select>
          </div>

          {/* Search toggle */}
          <button
            type="button"
            onClick={() => setSearchOpen((s) => !s)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-bold ${
              searchOpen
                ? 'border-[#1E242B] bg-[#1E242B] text-white'
                : 'border-[#D8D2C5] bg-[#FAF8F2] text-[#1E242B]'
            }`}
            title="Search inside PDF"
          >
            <Search className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Search</span>
          </button>

          {/* Bookmark toggle */}
          <button
            type="button"
            onClick={() => void handleToggleBookmark()}
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-bold ${
              isBookmarked
                ? 'border-[#D99B26] bg-[#FEF7EA] text-[#1E242B]'
                : 'border-[#D8D2C5] bg-[#FAF8F2] text-[#1E242B]'
            }`}
            title={isBookmarked ? 'Remove bookmark' : 'Bookmark current page'}
          >
            {isBookmarked ? (
              <BookmarkCheck className="h-3.5 w-3.5 text-[#C85A32]" />
            ) : (
              <Bookmark className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">{isBookmarked ? 'Saved' : 'Bookmark'}</span>
          </button>

          {/* Explain This Page with AI */}
          {onExplainPageWithAi && (
            <button
              type="button"
              onClick={() => void handleExplainCurrentPage()}
              disabled={loadingDoc}
              className="tactile-btn bg-[#2E6F5E] text-white px-2.5 py-1 text-[11px] gap-1"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Explain This Page with AI</span>
            </button>
          )}
        </div>
      </div>

      {/* Bookmarks Quick Jump Strip */}
      {bookmarks.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="font-bold text-[#4A5562]">Bookmarks:</span>
          {bookmarks.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => goToPage(p)}
              className={`rounded-md px-2 py-0.5 font-bold border ${
                p === currentPage
                  ? 'border-[#1E242B] bg-[#C85A32] text-white'
                  : 'border-[#D8D2C5] bg-[#FAF8F2] text-[#1E242B]'
              }`}
            >
              p.{p}
            </button>
          ))}
        </div>
      )}

      {/* Search Drawer */}
      {searchOpen && (
        <div className="rounded-xl border border-[#D8D2C5] bg-[#FAF8F2] p-2.5 space-y-2">
          <form onSubmit={(e) => void handleSearch(e)} className="flex items-center gap-2">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search keyword inside this textbook..."
              className="flex-1 rounded-lg border border-[#D8D2C5] bg-white px-3 py-1.5 text-xs text-[#1E242B]"
            />
            <button
              type="submit"
              disabled={searching}
              className="tactile-btn bg-[#1E242B] text-white px-3 py-1.5 text-xs"
            >
              {searching ? 'Searching...' : 'Find'}
            </button>
          </form>
          {searchHits.length > 0 && (
            <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
              {searchHits.map((hit, i) => (
                <button
                  key={`${hit.page}-${i}`}
                  type="button"
                  onClick={() => goToPage(hit.page)}
                  className="text-left rounded-lg border border-[#D8D2C5] bg-white px-2.5 py-1 text-[11px] hover:border-[#C85A32]"
                >
                  <strong className="text-[#C85A32]">p.{hit.page}:</strong>{' '}
                  <span className="text-[#4A5562]">{hit.snippet}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Canvas + Selectable TextLayer Stage */}
      <div
        ref={containerRef}
        className="relative h-[660px] overflow-auto rounded-xl border border-[#D8D2C5] bg-[#EFECE2] p-4 flex justify-center items-start"
      >
        {loadingDoc ? (
          <div className="flex flex-col items-center justify-center h-full gap-2 text-xs font-bold text-[#4A5562]">
            <Loader2 className="h-6 w-6 animate-spin text-[#C85A32]" />
            <span>Opening local IndexedDB PDF...</span>
          </div>
        ) : docError ? (
          <div className="flex items-center justify-center h-full text-center text-xs text-rose-700 max-w-sm">
            {docError}
          </div>
        ) : (
          <div className="relative bg-white shadow-md border border-[#D8D2C5]">
            <canvas ref={canvasRef} className="block" />
            <div ref={textLayerRef} className="textLayer" />
            {renderingPage && (
              <div className="absolute top-2 right-2 rounded-md bg-white/90 border border-[#D8D2C5] px-2 py-1 text-[10px] font-bold text-[#4A5562] flex items-center gap-1">
                <Loader2 className="h-3 w-3 animate-spin" />
                <span>Rendering page {currentPage}...</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
