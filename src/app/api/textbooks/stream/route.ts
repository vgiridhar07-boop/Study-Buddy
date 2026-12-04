import { NextRequest, NextResponse } from 'next/server';
import {
  fetchVerifiedGovernmentPdf,
  readCachedOfficialPdf,
} from '@/lib/textbooks/fetcher';
import { assertOfficialGovernmentUrl } from '@/lib/textbooks/officialPortals';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const rawUrl = searchParams.get('url');
    const cacheKey = searchParams.get('cacheKey') || undefined;
    const title = searchParams.get('title') || 'Official_Government_Textbook';
    const isDownload = searchParams.get('download') === '1' || searchParams.get('download') === 'true';

    if (!rawUrl && !cacheKey) {
      return NextResponse.json(
        { success: false, error: 'Missing required "url" or "cacheKey" query parameter.' },
        { status: 400 }
      );
    }

    // Strict SSRF check on URL before doing any network I/O
    if (rawUrl) {
      try {
        assertOfficialGovernmentUrl(rawUrl);
      } catch (secErr: any) {
        return NextResponse.json(
          { success: false, error: secErr?.message || 'Forbidden non-official URL.' },
          { status: 403 }
        );
      }
    }

    const result = cacheKey
      ? (await readCachedOfficialPdf(cacheKey)) ||
        (rawUrl ? await fetchVerifiedGovernmentPdf(rawUrl, cacheKey) : null)
      : rawUrl
      ? await fetchVerifiedGovernmentPdf(rawUrl)
      : null;

    if (!result) {
      return NextResponse.json(
        {
          success: false,
          error: 'Official textbook PDF is temporarily unreachable from government portals.',
          attemptedSources: rawUrl ? [rawUrl] : [],
          officialPortalUrl: rawUrl || 'https://ncert.nic.in/textbook.php',
        },
        { status: 502 }
      );
    }

    const pdfBuffer = result.buffer;
    const totalLength = pdfBuffer.byteLength;
    const safeFilename = `${title.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80)}.pdf`;
    const disposition = isDownload ? 'attachment' : 'inline';

    // Support HTTP Range requests for page-by-page streaming in PDF viewers
    const rangeHeader = req.headers.get('range');
    if (rangeHeader) {
      const match = rangeHeader.match(/bytes=(\d+)-(\d*)/);
      if (match) {
        const start = parseInt(match[1], 10);
        const end = match[2] ? Math.min(parseInt(match[2], 10), totalLength - 1) : totalLength - 1;
        if (start >= 0 && start < totalLength && end >= start) {
          const chunk = pdfBuffer.subarray(start, end + 1);
          return new Response(new Uint8Array(chunk), {
            status: 206,
            headers: {
              'Content-Type': 'application/pdf',
              'Content-Disposition': `${disposition}; filename="${safeFilename}"`,
              'Content-Range': `bytes ${start}-${end}/${totalLength}`,
              'Accept-Ranges': 'bytes',
              'Content-Length': chunk.byteLength.toString(),
              'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800',
              'X-Frame-Options': 'SAMEORIGIN',
              'X-Content-Type-Options': 'nosniff',
              'X-Textbook-Source-Status': result.sourceStatus,
            },
          });
        }
      }
    }

    return new Response(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `${disposition}; filename="${safeFilename}"`,
        'Accept-Ranges': 'bytes',
        'Content-Length': totalLength.toString(),
        'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800',
        'X-Frame-Options': 'SAMEORIGIN',
        'X-Content-Type-Options': 'nosniff',
        'X-Textbook-Source-Status': result.sourceStatus,
      },
    });
  } catch (err: any) {
    console.error('[TextbooksStream] Error:', err?.message || err);
    return NextResponse.json(
      {
        success: false,
        error: err?.message || 'Unable to stream verified PDF from official portal.',
        attemptedSources: req.nextUrl.searchParams.get('url') ? [req.nextUrl.searchParams.get('url')!] : [],
        officialPortalUrl: req.nextUrl.searchParams.get('url') || 'https://ncert.nic.in/textbook.php',
      },
      { status: 502 }
    );
  }
}
