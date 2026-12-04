import { NextRequest } from 'next/server';
import { PdfVaultService } from '@/services/pdfVaultService';
import { isOfficialGovernmentHost } from '@/lib/textbooks/officialPortals';
import fs from 'fs';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const title = searchParams.get('title') || 'Official_Government_Textbook';
    const targetUrl = searchParams.get('url') || undefined;

    if (targetUrl) {
      let parsed: URL;
      try {
        parsed = new URL(targetUrl);
      } catch {
        return new Response('Invalid textbook URL', { status: 400 });
      }
      if (!isOfficialGovernmentHost(parsed.hostname)) {
        return new Response(
          `Access denied: "${parsed.hostname}" is not an allowlisted official government portal.`,
          { status: 403 }
        );
      }
    }
    const board = searchParams.get('board') || 'CBSE';
    const state = searchParams.get('state') || 'All India';
    const classGrade = searchParams.get('classGrade') || 'Class 10';
    const subject = searchParams.get('subject') || 'Science';
    const authority = searchParams.get('authority') || 'Ministry of Education & State SCERT';

    const isInline =
      searchParams.get('disposition') === 'inline' ||
      searchParams.get('inline') === 'true' ||
      searchParams.get('view') === 'inline';

    // Store & verify PDF in the permanent PDF vault
    const record = await PdfVaultService.downloadAndStorePdf({
      title,
      sourceUrl: targetUrl,
      board,
      state,
      classGrade,
      subject,
      authority,
    });

    const filePath = PdfVaultService.getPdfFilePath(record.id);
    if (!filePath || !fs.existsSync(filePath)) {
      return new Response('Unable to locate verified PDF on storage disk', { status: 500 });
    }

    const buffer = fs.readFileSync(filePath);
    const cleanFilename = `${title.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`;
    const dispositionType = isInline ? 'inline' : 'attachment';

    return new Response(buffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `${dispositionType}; filename="${cleanFilename}"`,
        'Content-Length': buffer.byteLength.toString(),
        'Cache-Control': 'public, max-age=86400',
      },
    });
  } catch (err: any) {
    return new Response(`PDF Download failed: ${err.message}`, { status: 500 });
  }
}
