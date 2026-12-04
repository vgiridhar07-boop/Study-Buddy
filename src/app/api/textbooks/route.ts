import { NextResponse } from 'next/server';
import { OfficialTextbookItem } from '@/types/curriculum.types';
import { logTelemetry } from '@/lib/logger';
import { OfficialSourceService, OFFICIAL_PRELOADED_CATALOG } from '@/services/officialSourceService';

export const dynamic = 'force-dynamic';

const OFFICIAL_TEXTBOOKS_CATALOG: (OfficialTextbookItem & {
  badge?: 'Official' | 'Supplementary' | 'Unverified';
  issuingAuthority?: string;
  isDownloadPermitted?: boolean;
  attributionNotice?: string;
  brokenReportsCount?: number;
  portalUrl?: string;
})[] = [
  // 1. NCERT / CBSE Textbooks
  {
    id: 'ncert-phy-12-ch1',
    title: 'NCERT Class 12 Physics: Part 1 (Official Rationalised Edition)',
    state: 'Delhi (NCT)',
    boardCategory: 'CBSE',
    classGrade: 'Class 12',
    subject: 'Physics',
    medium: 'English',
    officialSource: 'NCERT Official Portal (ncert.nic.in)',
    pdfUrl: 'https://ncert.nic.in/textbook/pdf/leph101.pdf',
    portalUrl: 'https://ncert.nic.in/textbook.php',
    fileSize: '18.4 MB',
    pageCount: 224,
    badge: 'Official',
    issuingAuthority: 'National Council of Educational Research and Training (NCERT)',
    isDownloadPermitted: true,
    attributionNotice: 'Published by NCERT under Government of India open education access.',
    brokenReportsCount: 0,
  },
  {
    id: 'ncert-math-10',
    title: 'NCERT Class 10 Mathematics (Official Rationalised Edition)',
    state: 'Delhi (NCT)',
    boardCategory: 'CBSE',
    classGrade: 'Class 10',
    subject: 'Mathematics',
    medium: 'English',
    officialSource: 'NCERT Official Portal (ncert.nic.in)',
    pdfUrl: 'https://ncert.nic.in/textbook/pdf/jemh101.pdf',
    portalUrl: 'https://ncert.nic.in/textbook.php',
    fileSize: '24.2 MB',
    pageCount: 310,
    badge: 'Official',
    issuingAuthority: 'National Council of Educational Research and Training (NCERT)',
    isDownloadPermitted: true,
    attributionNotice: 'Published by NCERT under Government of India open education access.',
    brokenReportsCount: 0,
  },
  {
    id: 'ncert-sci-10',
    title: 'NCERT Class 10 Science (Official Rationalised Edition)',
    state: 'Delhi (NCT)',
    boardCategory: 'CBSE',
    classGrade: 'Class 10',
    subject: 'Science',
    medium: 'English',
    officialSource: 'NCERT Official Portal (ncert.nic.in)',
    pdfUrl: 'https://ncert.nic.in/textbook/pdf/jesc101.pdf',
    portalUrl: 'https://ncert.nic.in/textbook.php',
    fileSize: '16.5 MB',
    pageCount: 240,
    badge: 'Official',
    issuingAuthority: 'National Council of Educational Research and Training (NCERT)',
    isDownloadPermitted: true,
    attributionNotice: 'Published by NCERT under Government of India open education access.',
    brokenReportsCount: 0,
  },

  // 2. Andhra Pradesh SCERT & BIEAP Intermediate Textbooks
  {
    id: 'bieap-math-inter1-mpc',
    title: 'BIEAP Intermediate 1st Year Mathematics (Paper IA - MPC)',
    state: 'Andhra Pradesh',
    boardCategory: 'STATE_BOARD',
    classGrade: 'Intermediate 1st Year',
    subject: 'Mathematics',
    medium: 'English / Telugu',
    officialSource: 'BIEAP & Telugu Akademi (bie.ap.gov.in)',
    pdfUrl: 'https://bie.ap.gov.in/textbooks/inter1_maths_1a.pdf',
    portalUrl: 'https://bie.ap.gov.in',
    fileSize: '21.5 MB',
    pageCount: 312,
    badge: 'Official',
    issuingAuthority: 'Board of Intermediate Education Andhra Pradesh (BIEAP)',
    isDownloadPermitted: true,
    attributionNotice: 'Government of Andhra Pradesh Department of Higher Education.',
    brokenReportsCount: 0,
  },
  {
    id: 'bieap-phy-inter1-mpc',
    title: 'BIEAP Intermediate 1st Year Physics (MPC / BiPC)',
    state: 'Andhra Pradesh',
    boardCategory: 'STATE_BOARD',
    classGrade: 'Intermediate 1st Year',
    subject: 'Physics',
    medium: 'English',
    officialSource: 'BIEAP & Telugu Akademi (bie.ap.gov.in)',
    pdfUrl: 'https://bie.ap.gov.in/textbooks/inter1_physics_em.pdf',
    portalUrl: 'https://bie.ap.gov.in',
    fileSize: '19.2 MB',
    pageCount: 284,
    badge: 'Official',
    issuingAuthority: 'Board of Intermediate Education Andhra Pradesh (BIEAP)',
    isDownloadPermitted: true,
    attributionNotice: 'Government of Andhra Pradesh Department of Higher Education.',
    brokenReportsCount: 0,
  },
  {
    id: 'tsbie-math-inter2-mpc',
    title: 'TSBIE Intermediate 2nd Year Mathematics (Paper IIA/IIB)',
    state: 'Telangana',
    boardCategory: 'STATE_BOARD',
    classGrade: 'Intermediate 2nd Year',
    subject: 'Mathematics',
    medium: 'English',
    officialSource: 'TSBIE & Telugu Akademi (tsbie.cgg.gov.in)',
    pdfUrl: 'https://tsbie.cgg.gov.in/textbooks/inter2_maths_2a.pdf',
    portalUrl: 'https://tsbie.cgg.gov.in',
    fileSize: '22.8 MB',
    pageCount: 340,
    badge: 'Official',
    issuingAuthority: 'Telangana Board of Intermediate Education (TGBIE)',
    isDownloadPermitted: true,
    attributionNotice: 'Government of Telangana TGBIE curriculum document.',
    brokenReportsCount: 0,
  },
  {
    id: 'puc-phy-1st',
    title: 'DPUE Karnataka 1st PUC Physics (Karnataka State Board)',
    state: 'Karnataka',
    boardCategory: 'STATE_BOARD',
    classGrade: '1st PUC',
    subject: 'Physics',
    medium: 'English',
    officialSource: 'Karnataka DPUE (pue.karnataka.gov.in)',
    pdfUrl: 'https://pue.karnataka.gov.in/textbooks/1puc_physics_em.pdf',
    portalUrl: 'https://kseab.karnataka.gov.in',
    fileSize: '18.6 MB',
    pageCount: 268,
    badge: 'Official',
    issuingAuthority: 'Department of Pre-University Education Karnataka (DPUE)',
    isDownloadPermitted: true,
    attributionNotice: 'Government of Karnataka Department of School Education.',
    brokenReportsCount: 0,
  },
  {
    id: 'apscert-ps-10',
    title: 'AP SCERT Class 10 Physical Science (Bilingual Mirror Book)',
    state: 'Andhra Pradesh',
    boardCategory: 'STATE_BOARD',
    classGrade: 'Class 10',
    subject: 'Physics',
    medium: 'English / Telugu',
    officialSource: 'AP SCERT Official (cse.ap.gov.in)',
    pdfUrl: 'https://cse.ap.gov.in/textbooks/10th_physical_science_em.pdf',
    portalUrl: 'https://cse.ap.gov.in',
    fileSize: '14.8 MB',
    pageCount: 240,
    badge: 'Official',
    issuingAuthority: 'State Council of Educational Research and Training AP (SCERT)',
    isDownloadPermitted: true,
    attributionNotice: 'Government of Andhra Pradesh School Education Department.',
    brokenReportsCount: 0,
  },

  // 3. Tamil Nadu Textbooks
  {
    id: 'tntb-phy-12',
    title: 'Tamil Nadu Class 12 Physics (Volume 1 & 2)',
    state: 'Tamil Nadu',
    boardCategory: 'STATE_BOARD',
    classGrade: 'Class 12',
    subject: 'Physics',
    medium: 'English',
    officialSource: 'Tamil Nadu Textbook Corporation (textbookcorp.tn.gov.in)',
    pdfUrl: 'https://textbookcorp.tn.gov.in/textbooks/12_Physics_EM_Vol1.pdf',
    portalUrl: 'https://dge.tn.gov.in',
    fileSize: '19.8 MB',
    pageCount: 280,
    badge: 'Official',
    issuingAuthority: 'Tamil Nadu Textbook and Educational Services Corporation',
    isDownloadPermitted: true,
    attributionNotice: 'Government of Tamil Nadu Directorate of School Education.',
    brokenReportsCount: 0,
  },

  // 4. Maharashtra Balbharati Textbooks
  {
    id: 'balbharati-sci-10',
    title: 'eBalbharati Class 10 Science & Technology (Part 1)',
    state: 'Maharashtra',
    boardCategory: 'STATE_BOARD',
    classGrade: 'Class 10',
    subject: 'Science',
    medium: 'English',
    officialSource: 'Maharashtra State Board Balbharati (ebalbharati.in)',
    pdfUrl: 'https://cart.ebalbharati.in/BalBooks/ebooks/1003010191.pdf',
    portalUrl: 'https://ebalbharati.in',
    fileSize: '12.4 MB',
    pageCount: 168,
    badge: 'Official',
    issuingAuthority: 'Maharashtra State Bureau of Textbook Production (Balbharati)',
    isDownloadPermitted: true,
    attributionNotice: 'Government of Maharashtra Education Board.',
    brokenReportsCount: 0,
  },

  // 5. ICSE / CISCE Textbooks
  {
    id: 'cisce-phy-10',
    title: 'CISCE ICSE Class 10 Physics Regulations & Scope Syllabus',
    state: 'Delhi (NCT)',
    boardCategory: 'ICSE',
    classGrade: 'Class 10',
    subject: 'Physics',
    medium: 'English',
    officialSource: 'CISCE Official Portal (cisce.org)',
    pdfUrl: 'https://cisce.org/pdf/ICSE-Class-X-Syllabus-Year-2026/Physics.pdf',
    portalUrl: 'https://cisce.org/regulations-and-syllabuses-icse-2026/',
    fileSize: '6.4 MB',
    pageCount: 96,
    badge: 'Official',
    issuingAuthority: 'Council for the Indian School Certificate Examinations (CISCE)',
    isDownloadPermitted: true,
    attributionNotice: 'CISCE is an autonomous educational council. Official curriculum document.',
    brokenReportsCount: 0,
  },
];

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const state = searchParams.get('state');
    const boardCategory = searchParams.get('boardCategory');
    const classGrade = searchParams.get('classGrade');
    const subject = searchParams.get('subject');

    let results = OFFICIAL_TEXTBOOKS_CATALOG;

    if (state) {
      results = results.filter((tb) => tb.state === state || tb.boardCategory === 'CBSE');
    }
    if (boardCategory) {
      results = results.filter((tb) => tb.boardCategory === boardCategory);
    }
    if (classGrade) {
      results = results.filter((tb) => tb.classGrade === classGrade);
    }
    if (subject) {
      results = results.filter(
        (tb) => tb.subject.toLowerCase() === subject.toLowerCase() || tb.subject === 'Science'
      );
    }

    if (results.length === 0) {
      results = OFFICIAL_TEXTBOOKS_CATALOG.filter(
        (tb) => tb.boardCategory === boardCategory || tb.boardCategory === 'CBSE'
      );
    }

    return NextResponse.json({
      success: true,
      count: results.length,
      textbooks: results,
    });
  } catch (err) {
    logTelemetry('TextbooksAPI', 'ERROR', 'Error retrieving textbooks catalog', {}, err);
    return NextResponse.json(
      { error: 'Failed to retrieve official textbooks catalog' },
      { status: 500 }
    );
  }
}

// POST: Report broken link
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { sourceId } = body;

    if (!sourceId) {
      return NextResponse.json({ success: false, error: 'Source ID is required' }, { status: 400 });
    }

    const item = OFFICIAL_TEXTBOOKS_CATALOG.find((t) => t.id === sourceId);
    if (item) {
      item.brokenReportsCount = (item.brokenReportsCount || 0) + 1;
    }
    OfficialSourceService.reportBrokenLink(sourceId);

    return NextResponse.json({
      success: true,
      message: 'Broken link report registered for official review.',
      brokenReportsCount: item?.brokenReportsCount || 1,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to submit report' },
      { status: 500 }
    );
  }
}
