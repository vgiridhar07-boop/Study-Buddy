import { NextRequest, NextResponse } from 'next/server';
import { PdfVaultService } from '@/services/pdfVaultService';
import { getAuthUser } from '@/lib/auth';

export const runtime = 'nodejs';

async function resolveVaultUserId(req: NextRequest): Promise<string> {
  const authUser = await getAuthUser(req);
  return authUser?.id || 'anonymous_guest';
}

// GET: List vaulted PDFs for student
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const board = searchParams.get('board') || undefined;
    const state = searchParams.get('state') || undefined;
    const classGrade = searchParams.get('classGrade') || undefined;
    const subject = searchParams.get('subject') || undefined;
    const searchQuery = searchParams.get('q') || undefined;

    const userId = await resolveVaultUserId(req);

    const records = PdfVaultService.listVaultPdfs(userId, {
      board,
      state,
      classGrade,
      subject,
      searchQuery,
    });

    return NextResponse.json({
      success: true,
      count: records.length,
      pdfs: records,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to list PDF Vault records' },
      { status: 500 }
    );
  }
}

// POST: Download and store a PDF in the vault
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      id,
      title,
      sourceUrl,
      board = 'CBSE',
      state = 'All India',
      classGrade = 'Class 10',
      subject = 'Science',
      academicYear = '2026-2027',
      authority = 'NCERT / State SCERT',
    } = body;

    if (!title) {
      return NextResponse.json({ success: false, error: 'Title is required' }, { status: 400 });
    }

    const userId = await resolveVaultUserId(req);

    const record = await PdfVaultService.downloadAndStorePdf({
      id,
      title,
      sourceUrl,
      board,
      state,
      classGrade,
      subject,
      academicYear,
      authority,
      userId,
    });

    return NextResponse.json({
      success: true,
      message: 'PDF successfully downloaded and verified in My PDF Vault.',
      data: record,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to download and store PDF' },
      { status: 500 }
    );
  }
}

// DELETE: Remove a PDF from vault
export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ success: false, error: 'PDF ID is required' }, { status: 400 });
    }

    const userId = await resolveVaultUserId(req);

    const deleted = PdfVaultService.deletePdf(id, userId);

    return NextResponse.json({
      success: deleted,
      message: deleted ? 'PDF removed from Vault.' : 'PDF not found or permission denied.',
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to delete PDF from Vault' },
      { status: 500 }
    );
  }
}
