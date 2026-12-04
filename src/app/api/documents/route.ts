import { NextRequest, NextResponse } from 'next/server';
import { DocumentRAGService } from '@/services/documentRAGService';
import { createClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';

// GET: List all user uploaded documents
export async function GET() {
  try {
    let userId = 'anonymous_guest';
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        userId = user.id;
      }
    } catch {
      // Offline fallback
    }

    const docs = DocumentRAGService.getUserDocuments(userId);
    return NextResponse.json({
      success: true,
      documents: docs.map((d) => ({
        id: d.id,
        fileName: d.fileName,
        fileSizeBytes: d.fileSizeBytes,
        mimeType: d.mimeType,
        totalPages: d.totalPages,
        chunkCount: d.extractedChunks.length,
        uploadedAt: d.uploadedAt,
      })),
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to list documents' },
      { status: 500 }
    );
  }
}

// POST: Upload, extract, and chunk document
export async function POST(req: NextRequest) {
  try {
    let userId = 'anonymous_guest';
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        userId = user.id;
      }
    } catch {
      // Offline
    }

    const formData = await req.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ success: false, error: 'No file uploaded' }, { status: 400 });
    }

    // Limit file size to 15MB
    if (file.size > 15 * 1024 * 1024) {
      return NextResponse.json(
        { success: false, error: 'File size exceeds 15MB limit' },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const docRecord = await DocumentRAGService.processAndIndexDocument({
      userId,
      fileName: file.name,
      buffer,
      mimeType: file.type || 'application/pdf',
    });

    // Sync to Supabase student_documents if user is authenticated
    if (userId !== 'anonymous_guest') {
      try {
        const supabase = createClient();
        await (supabase as any).from('student_documents').insert({
          id: docRecord.id,
          user_id: userId,
          file_name: docRecord.fileName,
          file_size_bytes: docRecord.fileSizeBytes,
          mime_type: docRecord.mimeType,
          storage_path: `private_vault/${userId}/${docRecord.id}`,
          total_pages: docRecord.totalPages,
          processing_status: 'PROCESSED',
        });
      } catch (dbErr) {
        console.warn('[DocumentsAPI] Supabase sync note:', dbErr);
      }
    }

    return NextResponse.json({
      success: true,
      data: {
        id: docRecord.id,
        fileName: docRecord.fileName,
        totalPages: docRecord.totalPages,
        chunksIndexed: docRecord.extractedChunks.length,
        uploadedAt: docRecord.uploadedAt,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to process document upload' },
      { status: 500 }
    );
  }
}

// DELETE: Remove document and its chunks
export async function DELETE(req: NextRequest) {
  try {
    let userId = 'anonymous_guest';
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        userId = user.id;
      }
    } catch {
      // Offline
    }

    const { searchParams } = new URL(req.url);
    const docId = searchParams.get('id');

    if (!docId) {
      return NextResponse.json({ success: false, error: 'Missing document id' }, { status: 400 });
    }

    const deleted = DocumentRAGService.deleteDocument(docId, userId);

    if (userId !== 'anonymous_guest') {
      try {
        const supabase = createClient();
        await (supabase as any).from('student_documents').delete().eq('id', docId).eq('user_id', userId);
      } catch (dbErr) {
        console.warn('[DocumentsAPI] Supabase delete note:', dbErr);
      }
    }

    return NextResponse.json({
      success: deleted,
      message: deleted ? 'Document and chunks deleted' : 'Document not found or permission denied',
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to delete document' },
      { status: 500 }
    );
  }
}
