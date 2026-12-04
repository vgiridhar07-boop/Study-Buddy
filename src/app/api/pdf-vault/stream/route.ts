import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import { PdfVaultService } from '@/services/pdfVaultService';

export const runtime = 'nodejs';

/**
 * Streams the physical PDF file directly to the browser
 * Query params:
 * - id: Vault PDF ID
 * - download: if 'true', sets Content-Disposition to attachment (download to device)
 *             otherwise inline (view inside browser / in-app viewer)
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    const isDownload = searchParams.get('download') === 'true';

    if (!id) {
      return new Response('Missing PDF ID', { status: 400 });
    }

    const record = PdfVaultService.getPdfRecord(id);
    const filePath = PdfVaultService.getPdfFilePath(id);

    if (!record || !filePath) {
      return new Response('PDF file not found in local vault storage', { status: 404 });
    }

    const fileBuffer = fs.readFileSync(filePath);
    const safeFilename = `${record.title.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`;

    return new Response(fileBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': isDownload
          ? `attachment; filename="${safeFilename}"`
          : `inline; filename="${safeFilename}"`,
        'Content-Length': fileBuffer.byteLength.toString(),
        'Cache-Control': 'public, max-age=86400',
      },
    });
  } catch (err: any) {
    return new Response(`Error streaming PDF: ${err.message}`, { status: 500 });
  }
}
