import { NextRequest, NextResponse } from 'next/server';
import { getRankedOfficialPortals } from '@/data/govtTextbookPortals';
import type { EducationBoard } from '@/types/education';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function normalizeBoardParam(raw: string | null): EducationBoard {
  const val = (raw || 'CBSE').toUpperCase().trim();
  if (val === 'ICSE' || val === 'ISC') return 'ICSE';
  if (val === 'STATE_BOARD' || val.includes('STATE') || val.includes('SCERT')) {
    return 'STATE_BOARD';
  }
  return 'CBSE';
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const board = normalizeBoardParam(searchParams.get('board'));
    const stateName = searchParams.get('state') || 'Andhra Pradesh';

    const ranked = getRankedOfficialPortals({ board, stateName });

    return NextResponse.json({
      success: true,
      board,
      state: stateName,
      ...ranked,
      allPortals: [...ranked.primaryPortals, ...ranked.secondaryPortals],
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        success: false,
        error: err?.message || 'Failed to resolve official government portals.',
      },
      { status: 500 }
    );
  }
}
