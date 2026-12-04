import { NextRequest, NextResponse } from 'next/server';
import { PdfVaultService } from '@/services/pdfVaultService';
import { createClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';

/**
 * Automatically populates the student's PDF Vault with verified official textbooks
 * matching their selected Board, State, Class, and Subjects.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      board = 'CBSE',
      state = 'Delhi (NCT)',
      classGrade = 'Class 10',
      subjects = ['Science', 'Mathematics', 'English', 'Social Science'],
    } = body;

    let userId = 'anonymous_guest';
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) userId = user.id;
    } catch {
      // Offline fallback
    }

    const populated = await PdfVaultService.autoPopulateForCurriculum({
      userId,
      board,
      state,
      classGrade,
      subjects,
    });

    return NextResponse.json({
      success: true,
      message: `Automatically populated ${populated.length} educational textbooks in My PDF Vault.`,
      count: populated.length,
      pdfs: populated,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to auto-populate PDF Vault' },
      { status: 500 }
    );
  }
}
