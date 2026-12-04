import { NextRequest, NextResponse } from 'next/server';
import { AiNotesService } from '@/services/aiNotesService';
import { createClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      subject = 'Physics',
      chapterTitle = 'Electric Charges and Fields',
      topic = 'Coulombs Law',
      board = 'CBSE',
      state = 'National',
      classGrade = 'Class 12',
      mode = 'DETAILED_LEARNING',
      saveToVault = false,
    } = body;

    const notes = await AiNotesService.generateStudyNotes({
      subject,
      chapterTitle,
      topic,
      board,
      state,
      classGrade,
      mode,
    });

    // Save to user's private vault if authenticated and requested
    if (saveToVault) {
      try {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (user) {
          await supabase.from('vault_items').insert({
            user_id: user.id,
            subject,
            chapter_number: 1,
            chapter_title: chapterTitle,
            sub_topic: topic,
            category: 'detailed_notes',
            title: notes.title,
            content_markdown: notes.summaryMarkdown,
            structured_payload: notes as any,
          });
        }
      } catch (vaultErr) {
        console.warn('[NotesAPI] Vault persistence note:', vaultErr);
      }
    }

    return NextResponse.json({
      success: true,
      data: notes,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to generate study notes' },
      { status: 500 }
    );
  }
}
