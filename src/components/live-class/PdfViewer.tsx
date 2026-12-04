'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { ResolvedTextbookResult } from '@/lib/textbooks/resolver';
import {
  AlertTriangle,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Loader2,
  Maximize2,
  Minimize2,
  RefreshCw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

interface PdfViewerProps {
  pdfData: ResolvedTextbookResult | null;
  resolving: boolean;
  fallbackTitle: string;
  onRetryResolve: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
}

export const PdfViewer: React.FC<PdfViewerProps> = ({
  pdfData,
  resolving,
  fallbackTitle,
  onRetryResolve,
  isFullscreen,
  onToggleFullscreen,
}) => {
  const [pdfPage, setPdfPage] = useState<number>(1);
  const [pdfZoom, setPdfZoom] = useState<number>(100);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [fetchingBytes, setFetchingBytes] = useState<boolean>(false);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState<number>(0);

  const blobUrlRef = useRef<string | null>(null);

  const revokeCurrentBlob = useCallback(() => {
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
      blobUrlRef.current = null;
    }
    setBlobUrl(null);
  }, []);

  // Reset page when book/stream changes
  useEffect(() => {
    setPdfPage(1);
  }, [pdfData?.streamUrl]);

  // Fetch verified %PDF- bytes as same-origin Blob URL (bypasses external iframe blocking)
  useEffect(() => {
    const streamUrl = pdfData?.streamUrl;
    if (!streamUrl) {
      revokeCurrentBlob();
      setFetchingBytes(false);
      setStreamError(null);
      return;
    }

    const controller = new AbortController();
    setFetchingBytes(true);
    setStreamError(null);

    fetch(streamUrl, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) {
          const errPayload = await res.json().catch(() => null);
          throw new Error(
            errPayload?.error || `PDF stream failed with HTTP ${res.status}`
          );
        }

        const contentType = (res.headers.get('content-type') || '').toLowerCase();
        const buffer = await res.arrayBuffer();
        const bytes = new Uint8Array(buffer);

        // Validate exact %PDF- magic bytes (0x25 0x50 0x44 0x46 0x2D)
        const hasPdfHeader =
          bytes.byteLength >= 5 &&
          bytes[0] === 0x25 &&
          bytes[1] === 0x50 &&
          bytes[2] === 0x44 &&
          bytes[3] === 0x46 &&
          bytes[4] === 0x2d;

        if (!hasPdfHeader) {
          throw new Error(
            `Upstream response was not a valid %PDF- file (content-type: ${
              contentType || 'unknown'
            }, ${bytes.byteLength} bytes).`
          );
        }

        if (controller.signal.aborted) return;

        revokeCurrentBlob();
        const nextBlobUrl = URL.createObjectURL(
          new Blob([bytes], { type: 'application/pdf' })
        );
        blobUrlRef.current = nextBlobUrl;
        setBlobUrl(nextBlobUrl);
      })
      .catch((err: any) => {
        if (err?.name === 'AbortError' || controller.signal.aborted) return;
        revokeCurrentBlob();
        setStreamError(err?.message || 'Unable to load textbook PDF bytes.');
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setFetchingBytes(false);
        }
      });

    return () => {
      controller.abort();
      revokeCurrentBlob();
    };
  }, [pdfData?.streamUrl, reloadTick, revokeCurrentBlob]);

  const isLoading = resolving || fetchingBytes;
  const effectiveError =
    streamError ||
    (!resolving && !pdfData?.streamUrl
      ? pdfData?.errorMessage ||
        'The government PDF server timed out or did not return a valid PDF binary.'
      : null);

  const iframeSrc = blobUrl
    ? `${blobUrl}#page=${pdfPage}&zoom=${pdfZoom}&view=FitH&toolbar=1`
    : null;

  return (
    <section className="rounded-2xl border-2 border-[#1E2229] bg-[#FFFFFF] p-4 sm:p-5 shadow-tactile space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#EAE8E1] pb-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-md bg-[#EAE8E1] px-2 py-0.5 text-[11px] font-bold text-[#1E2229]">
              <BookOpen className="h-3.5 w-3.5 text-[#C9644A]" />
              <span>Official Government Textbook</span>
            </span>
            {pdfData?.sourceStatus === 'live' && (
              <span className="rounded-md bg-emerald-100 text-emerald-900 border border-emerald-300 px-2 py-0.5 text-[10px] font-extrabold">
                Official Govt PDF • Live
              </span>
            )}
            {pdfData?.sourceStatus === 'cached' && (
              <span className="rounded-md bg-amber-100 text-amber-900 border border-amber-300 px-2 py-0.5 text-[10px] font-extrabold">
                Official Govt PDF • Cached Mirror
              </span>
            )}
          </div>
          <h2 className="text-base font-extrabold text-[#1E2229]">
            {pdfData?.title || fallbackTitle}
          </h2>
          <p className="text-[11px] text-[#525866]">
            {pdfData?.issuingAuthority || 'NCERT / State SCERT Official Curriculum'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Page Controls */}
          <div className="inline-flex items-center rounded-xl border border-[#1E2229]/30 bg-[#F6F5F0] px-1 py-0.5 text-xs font-bold">
            <button
              type="button"
              onClick={() => setPdfPage((p) => Math.max(1, p - 1))}
              className="p-1 hover:bg-[#EAE8E1] rounded"
              aria-label="Previous PDF page"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <span className="px-2 text-[11px]">Page {pdfPage}</span>
            <button
              type="button"
              onClick={() => setPdfPage((p) => p + 1)}
              className="p-1 hover:bg-[#EAE8E1] rounded"
              aria-label="Next PDF page"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Zoom Controls */}
          <div className="inline-flex items-center rounded-xl border border-[#1E2229]/30 bg-[#F6F5F0] px-1 py-0.5 text-xs font-bold">
            <button
              type="button"
              onClick={() => setPdfZoom((z) => Math.max(60, z - 15))}
              className="p-1 hover:bg-[#EAE8E1] rounded"
              aria-label="Zoom out PDF"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="px-1.5 text-[11px]">{pdfZoom}%</span>
            <button
              type="button"
              onClick={() => setPdfZoom((z) => Math.min(180, z + 15))}
              className="p-1 hover:bg-[#EAE8E1] rounded"
              aria-label="Zoom in PDF"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
          </div>

          {blobUrl && (
            <button
              type="button"
              onClick={() => window.open(blobUrl, '_blank', 'noopener,noreferrer')}
              className="tactile-btn bg-[#F6F5F0] text-[#1E2229] px-2.5 py-1.5 text-xs gap-1"
              title="Open PDF in New Tab"
            >
              <span>New Tab</span>
              <ExternalLink className="h-3 w-3" />
            </button>
          )}

          <button
            type="button"
            onClick={onToggleFullscreen}
            className="tactile-btn bg-[#F6F5F0] text-[#1E2229] px-2.5 py-1.5 text-xs"
            title="Toggle Fullscreen PDF"
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              if (pdfData?.streamUrl) {
                setReloadTick((t) => t + 1);
              } else {
                onRetryResolve();
              }
            }}
            className="tactile-btn bg-[#F6F5F0] text-[#1E2229] px-2.5 py-1.5 text-xs gap-1"
            title="Reload PDF"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Reload</span>
          </button>

          {(pdfData?.officialSourceUrl || pdfData?.officialPortalUrl) && (
            <a
              href={pdfData.officialSourceUrl || pdfData.officialPortalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="tactile-btn bg-[#F6F5F0] text-[#1E2229] px-2.5 py-1.5 text-xs gap-1"
            >
              <span>Official Portal</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          )}

          {pdfData?.downloadUrl && (
            <a
              href={pdfData.downloadUrl}
              download
              className="tactile-btn bg-[#C9644A] text-white px-3 py-1.5 text-xs gap-1"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download PDF</span>
            </a>
          )}
        </div>
      </div>

      {/* Inline PDF Viewer Body */}
      <div
        className={`relative rounded-xl border-2 border-[#1E2229] bg-[#F6F5F0] overflow-hidden ${
          isFullscreen ? 'h-[78vh] min-h-[680px]' : 'h-[680px]'
        }`}
      >
        {isLoading ? (
          <div className="flex h-full flex-col items-center justify-center p-6 text-center space-y-2.5">
            <Loader2 className="h-7 w-7 animate-spin text-[#C9644A]" />
            <p className="text-xs font-bold text-[#1E2229]">
              {resolving
                ? 'Resolving official government textbook (%PDF-)...'
                : 'Streaming verified PDF binary into viewer...'}
            </p>
            <p className="text-[11px] text-[#525866]">
              Connecting server-side to NCERT / State SCERT portals
            </p>
          </div>
        ) : iframeSrc ? (
          <iframe
            src={iframeSrc}
            title={pdfData?.title || fallbackTitle}
            className="h-full w-full border-0 rounded-xl bg-white"
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center p-6 text-center space-y-3 max-w-md mx-auto">
            <AlertTriangle className="h-8 w-8 text-amber-700" />
            <h3 className="text-sm font-extrabold text-[#1E2229]">
              Official Government Portal Temporarily Unreachable
            </h3>
            <p className="text-xs text-[#525866] leading-relaxed">
              {effectiveError}
            </p>
            {pdfData?.attemptedSources && pdfData.attemptedSources.length > 0 && (
              <p className="text-[10.5px] font-mono text-[#525866] break-all">
                Checked: {pdfData.attemptedSources[0]}
              </p>
            )}
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={onRetryResolve}
                className="tactile-btn bg-[#C9644A] text-white px-3.5 py-2 text-xs gap-1.5"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Retry PDF</span>
              </button>
              <a
                href={pdfData?.officialPortalUrl || 'https://ncert.nic.in/textbook.php'}
                target="_blank"
                rel="noopener noreferrer"
                className="tactile-btn bg-white text-[#1E2229] px-3.5 py-2 text-xs gap-1.5"
              >
                <span>Open Official Portal</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
