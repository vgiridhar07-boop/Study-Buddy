import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET(req: NextRequest) {
  try {
    const url = new URL(req.url);
    const category = url.searchParams.get('category');
    const subject = url.searchParams.get('subject');

    let vaultNotes: any[] = [];
    let vaultPhotos: any[] = [];

    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        let query = supabase
          .from('vault_items')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false });

        if (category) {
          query = query.eq('category', category as any);
        }
        if (subject) {
          query = query.eq('subject', subject);
        }

        const { data: items } = await query;
        if (items) {
          vaultNotes = items
            .filter((i) => i.category !== 'handwritten_photos')
            .map((n) => ({
              id: n.id,
              title: n.title,
              contentMarkdown: n.content_markdown || '',
              tags: (n.structured_payload as Record<string, any>)?.tags || ['Personal Note'],
              state: n.state,
              boardCategory: n.board,
              classGrade: `Class ${n.class_grade}`,
              subject: n.subject,
              chapter: n.chapter_title,
              sourceUrl: n.source_urls?.[0],
              createdAt: n.created_at,
              updatedAt: n.updated_at,
            }));

          vaultPhotos = items
            .filter((i) => i.category === 'handwritten_photos')
            .map((p) => ({
              id: p.id,
              title: p.title,
              imageUrl: p.file_public_url || p.pdf_public_url || '',
              storagePath: p.file_storage_path || '',
              state: p.state,
              boardCategory: p.board,
              classGrade: `Class ${p.class_grade}`,
              subject: p.subject,
              chapter: p.chapter_title,
              ocrExtractedText: p.extracted_ocr_text,
              uploadedAt: p.created_at,
            }));
        }
      }
    } catch (err) {
      // In local mode or offline, fallback to empty arrays
    }

    return NextResponse.json({
      success: true,
      data: {
        notes: vaultNotes,
        photos: vaultPhotos,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to retrieve vault items' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const contentType = req.headers.get('content-type') || '';

    let title = 'Study Item';
    let contentMarkdown = '';
    let category = 'user_custom_notes';
    let subject = 'Physics';
    let chapter = 'General Study Note';
    let fileUrl = '';
    let state = 'Andhra Pradesh';
    let board = 'State Board';
    let classGrade = 10;
    let tags: string[] = [];

    if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData();
      title = (formData.get('title') as string) || 'Captured Handwritten Note';
      category = (formData.get('category') as string) || 'handwritten_photos';
      subject = (formData.get('subject') as string) || 'Physics';
      chapter = (formData.get('chapter') as string) || 'General Note';

      const file = formData.get('file') as File | null;
      if (file) {
        // Convert file to base64 data URL for instant storage
        const bytes = await file.arrayBuffer();
        const buffer = Buffer.from(bytes);
        fileUrl = `data:${file.type};base64,${buffer.toString('base64')}`;
      }
    } else {
      const body = await req.json();
      title = body.title || title;
      contentMarkdown = body.contentMarkdown || '';
      category = body.category || category;
      subject = body.subject || subject;
      chapter = body.chapter || chapter;
      state = body.state || state;
      board = body.boardCategory || board;
      classGrade = parseInt(String(body.classGrade || '10').replace(/\D/g, '') || '10', 10);
      tags = body.tags || ['Personal Note'];
      fileUrl = body.imageUrl || '';
    }

    let savedItem: any = null;

    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        const { data, error } = await supabase
          .from('vault_items')
          .insert({
            user_id: user.id,
            state,
            board: board as any,
            class_grade: classGrade,
            subject,
            chapter_title: chapter,
            category: category as any,
            title,
            content_markdown: contentMarkdown,
            file_public_url: fileUrl || null,
            structured_payload: { tags },
          })
          .select()
          .single();

        if (data) {
          savedItem = data;
        }
      }
    } catch (dbErr) {
      console.warn('[VaultAPI] Database save note:', dbErr);
    }

    if (!savedItem) {
      savedItem = {
        id: `vault_${Date.now()}`,
        title,
        contentMarkdown,
        category,
        subject,
        chapter_title: chapter,
        file_public_url: fileUrl,
        created_at: new Date().toISOString(),
      };
    }

    return NextResponse.json({
      success: true,
      data: savedItem,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Vault item creation failed' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const url = new URL(req.url);
    const id = url.searchParams.get('id');

    if (!id) {
      return NextResponse.json({ success: false, error: 'Item ID is required' }, { status: 400 });
    }

    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        await supabase
          .from('vault_items')
          .delete()
          .eq('id', id)
          .eq('user_id', user.id);
      }
    } catch (err) {
      // Continue
    }

    return NextResponse.json({
      success: true,
      message: `Deleted vault item ${id}`,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to delete vault item' },
      { status: 500 }
    );
  }
}
