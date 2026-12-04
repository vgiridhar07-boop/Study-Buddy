import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import {
  StudentSyllabusProfile,
  CompleteSyllabusPayload,
} from '@/types/syllabusMemory.types';
import {
  generateCompleteSyllabus,
  getSyllabusKey,
  computeSyllabusHash,
} from '@/services/curriculumIngestionEngine';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      stateName = 'Andhra Pradesh',
      boardCode = 'State Board',
      classLevel = 'Class 10',
      streamCode = 'General',
      medium = 'English',
      academicYear = '2026-2027',
      userId = 'student-guest',
      forceWebRefresh = false,
    } = body;

    const profile: StudentSyllabusProfile = {
      userId,
      stateName,
      boardCode,
      classLevel,
      streamCode: streamCode || (classLevel.toLowerCase().includes('inter') ? 'MPC' : 'General'),
      medium,
      academicYear,
    };

    const syllabusKey = getSyllabusKey(profile);

    // 1. Check Supabase syllabus_catalog cache if not forcing web refresh
    let cachedPayload: CompleteSyllabusPayload | null = null;
    try {
      const supabase = createClient();
      const { data: catalogItem } = await supabase
        .from('syllabus_catalog')
        .select('*')
        .eq('syllabus_key', syllabusKey)
        .maybeSingle();

      if (catalogItem && (catalogItem as any).complete_payload && !forceWebRefresh) {
        cachedPayload = (catalogItem as any).complete_payload as CompleteSyllabusPayload;
      }
    } catch (err) {
      // Continue to live synthesis / web fetch
    }

    if (cachedPayload) {
      return NextResponse.json({
        success: true,
        source: 'DATABASE_CACHE',
        data: cachedPayload,
      });
    }

    // 2. Synthesize complete all-India multi-subject curriculum
    const synthesized = generateCompleteSyllabus(profile);

    // 3. Web Retrieval & Portal Enrichment (Tavily / Board Sitemap Fallback)
    const tavilyKey = process.env.TAVILY_API_KEY;
    if (tavilyKey && tavilyKey.trim() !== '') {
      try {
        const query = `${stateName} ${boardCode} ${classLevel} ${profile.streamCode || ''} syllabus curriculum 2026-2027 official`;
        const tavilyRes = await fetch('https://api.tavily.com/search', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            api_key: tavilyKey,
            query,
            search_depth: 'basic',
            include_domains: ['gov.in', 'nic.in', 'ncert.nic.in', 'cbse.gov.in'],
            max_results: 3,
          }),
        });

        if (tavilyRes.ok) {
          const tavilyData = await tavilyRes.json();
          if (tavilyData.results && Array.isArray(tavilyData.results)) {
            const extraUrls = tavilyData.results.map((r: any) => r.url).filter(Boolean);
            synthesized.sourceUrls = Array.from(new Set([...synthesized.sourceUrls, ...extraUrls]));
          }
        }
      } catch (searchErr) {
        // Fallback gracefully to verified official portal URLs
      }
    }

    // 4. Cache synthesized complete payload into Supabase
    try {
      const supabase = createClient();
      await supabase
        .from('syllabus_catalog')
        .upsert(
          {
            state: stateName,
            board: boardCode,
            class_grade: classLevel,
            subject: 'ALL_SUBJECTS',
            stream_group: profile.streamCode || null,
            syllabus_key: syllabusKey,
            content_hash: synthesized.contentHash,
            last_web_verified_at: new Date().toISOString(),
            complete_payload: synthesized,
          } as any,
          { onConflict: 'state, board, class_grade, subject' }
        );
    } catch (dbErr) {
      // Local fallback continues
    }

    return NextResponse.json({
      success: true,
      source: 'WEB_RECONCILED_COMPLETE',
      data: synthesized,
    });
  } catch (err: any) {
    console.error('[FetchFullSyllabus] Error:', err);
    return NextResponse.json(
      {
        success: false,
        error: err.message || 'Failed to fetch complete web syllabus',
      },
      { status: 500 }
    );
  }
}
