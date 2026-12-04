import { ALL_INDIAN_STATES_AND_UTS } from '@/config/indianEducationStructure';
import type { EducationBoard, OfficialGovtPortal } from '@/types/education';

export function toStateCode(stateName: string): string {
  return (stateName || 'ALL')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}

/**
 * Verified official Indian government & board education portals.
 * Students are redirected to these portals in a new tab so official PDFs are
 * downloaded directly from authoritative servers onto their own device.
 */
export const OFFICIAL_GOVT_PORTALS: OfficialGovtPortal[] = [
  // 1. CBSE / NCERT (National)
  {
    id: 'ncert-textbooks',
    name: 'NCERT Official Textbooks PDF (Classes I–XII)',
    board: 'CBSE',
    stateCode: 'ALL',
    url: 'https://ncert.nic.in/textbook.php',
    domain: 'ncert.nic.in',
    description:
      'Download chapter-wise and complete NCERT official textbook PDFs across Classes 1 to 12 in English, Hindi, and Urdu.',
    supportedClasses: 'Classes 1 – 12',
    languages: ['English', 'Hindi', 'Urdu'],
    isDirectPdfPortal: true,
    notes: 'Select Class, Subject, and Book Title directly on ncert.nic.in to download.',
  },
  {
    id: 'ncert-ebooks',
    name: 'NCERT Official eBooks Hub',
    board: 'CBSE',
    stateCode: 'ALL',
    url: 'https://ncert.nic.in/ebooks.php?ln=en',
    domain: 'ncert.nic.in',
    description:
      'Browse official NCERT digital textbooks, exemplar problems, and supplementary readers.',
    supportedClasses: 'Classes 1 – 12',
    languages: ['English', 'Hindi', 'Urdu'],
    isDirectPdfPortal: true,
  },
  {
    id: 'epathshala-etextbooks',
    name: 'ePathshala eTextbooks (MoE & CIET-NCERT)',
    board: 'CBSE',
    stateCode: 'ALL',
    url: 'https://epathshala.ncert.gov.in/process.php?id=students&type=eTextbooks&ln=en',
    domain: 'epathshala.ncert.gov.in',
    description:
      'Ministry of Education and CIET-NCERT portal offering free student digital textbooks across school levels.',
    supportedClasses: 'Classes 1 – 12',
    languages: ['English', 'Hindi', 'Urdu', 'Sanskrit'],
    isDirectPdfPortal: true,
  },
  {
    id: 'diksha-national',
    name: 'DIKSHA National Digital Infrastructure (MoE)',
    board: 'ALL',
    stateCode: 'ALL',
    url: 'https://diksha.gov.in',
    domain: 'diksha.gov.in',
    description:
      'Universal Ministry of Education portal hosting NCERT and State SCERT textbooks across all 28 States and 8 Union Territories.',
    supportedClasses: 'Classes 1 – 12',
    languages: ['English', 'Hindi', 'Telugu', 'Tamil', 'Marathi', 'Kannada', 'Malayalam', 'Bengali', 'Gujarati', 'Urdu'],
    isDirectPdfPortal: true,
    notes:
      'On DIKSHA, click "Explore DIKSHA" and choose your State/UT and Board in the location selector to download regional-medium PDFs.',
  },

  // 2. ICSE / ISC (CISCE)
  {
    id: 'cisce-official',
    name: 'CISCE Official Portal (ICSE & ISC Regulations & Syllabuses)',
    board: 'ICSE',
    stateCode: 'ALL',
    url: 'https://www.cisce.org',
    domain: 'cisce.org',
    description:
      'Official portal for ICSE (Class X) and ISC (Class XII) regulations, syllabuses, and prescribed book lists.',
    supportedClasses: 'Classes 1 – 12 (ICSE / ISC)',
    languages: ['English'],
    isDirectPdfPortal: false,
    notes:
      'CISCE publishes official syllabuses and prescribed book lists rather than free full-text PDFs for private-publisher textbooks. Use the free NCERT/DIKSHA reference portals below or attach any legally owned PDF copy from your device.',
  },

  // 3. Dedicated Direct State Board / SCERT Portals
  {
    id: 'ap-cse-bilingual',
    name: 'AP CSE / SCERT Bilingual Official Textbooks',
    board: 'STATE_BOARD',
    stateCode: toStateCode('Andhra Pradesh'),
    stateName: 'Andhra Pradesh',
    url: 'https://cse.ap.gov.in/textBooksDownloadingPageTEBilingual',
    domain: 'cse.ap.gov.in',
    description:
      'Commissioner of School Education, Andhra Pradesh official portal for Telugu/English bilingual SCERT school textbooks.',
    supportedClasses: 'Classes 1 – 10',
    languages: ['English', 'Telugu', 'Urdu', 'Hindi'],
    isDirectPdfPortal: true,
  },
  {
    id: 'ap-inter-openschool',
    name: 'AP Open School & Intermediate Official Resources',
    board: 'STATE_BOARD',
    stateCode: toStateCode('Andhra Pradesh'),
    stateName: 'Andhra Pradesh',
    url: 'https://apopenschool.ap.gov.in/inter-student-services.aspx',
    domain: 'apopenschool.ap.gov.in',
    description:
      'Official Andhra Pradesh Intermediate student services and textbook study resource portal.',
    supportedClasses: 'Intermediate 1st & 2nd Year',
    languages: ['English', 'Telugu', 'Urdu'],
    isDirectPdfPortal: true,
  },
  {
    id: 'telangana-scert',
    name: 'Telangana SCERT Official Textbook Portal',
    board: 'STATE_BOARD',
    stateCode: toStateCode('Telangana'),
    stateName: 'Telangana',
    url: 'https://scert.telangana.gov.in/',
    domain: 'scert.telangana.gov.in',
    description:
      'State Council of Educational Research and Training, Telangana official e-textbooks and curriculum resources.',
    supportedClasses: 'Classes 1 – 12 / Intermediate',
    languages: ['English', 'Telugu', 'Urdu', 'Hindi'],
    isDirectPdfPortal: true,
  },
  {
    id: 'maharashtra-ebalbharati',
    name: 'Maharashtra eBalbharati Textbook Bureau',
    board: 'STATE_BOARD',
    stateCode: toStateCode('Maharashtra'),
    stateName: 'Maharashtra',
    url: 'https://books.ebalbharati.in/',
    domain: 'books.ebalbharati.in',
    description:
      'Maharashtra State Bureau of Textbook Production and Curriculum Research official free PDF library (SSC, FYJC, SYJC).',
    supportedClasses: 'Classes 1 – 12 (SSC / HSC)',
    languages: ['English', 'Marathi', 'Hindi', 'Urdu', 'Gujarati', 'Kannada'],
    isDirectPdfPortal: true,
  },
  {
    id: 'tamilnadu-textbookcorp',
    name: 'Tamil Nadu Samacheer Kalvi Official Textbooks',
    board: 'STATE_BOARD',
    stateCode: toStateCode('Tamil Nadu'),
    stateName: 'Tamil Nadu',
    url: 'https://textbookcorp.in/',
    domain: 'textbookcorp.in',
    description:
      'Tamil Nadu Textbook and Educational Services Corporation official portal for Classes 1 to 12 Samacheer Kalvi PDFs.',
    supportedClasses: 'Classes 1 – 12',
    languages: ['English', 'Tamil'],
    isDirectPdfPortal: true,
  },
  {
    id: 'kerala-samagra-kite',
    name: 'Kerala KITE Samagra SCERT Resource Portal',
    board: 'STATE_BOARD',
    stateCode: toStateCode('Kerala'),
    stateName: 'Kerala',
    url: 'https://samagra.kite.kerala.gov.in/',
    domain: 'samagra.kite.kerala.gov.in',
    description:
      'KITE Samagra official digital textbook and SCERT Kerala learning portal for Classes 1 to Plus Two.',
    supportedClasses: 'Classes 1 – 12 (SSLC / Plus One / Plus Two)',
    languages: ['English', 'Malayalam', 'Tamil', 'Kannada'],
    isDirectPdfPortal: true,
  },
];

const STATES_WITH_DEDICATED_SCERT = new Set([
  'Andhra Pradesh',
  'Telangana',
  'Maharashtra',
  'Tamil Nadu',
  'Kerala',
]);

/**
 * Dynamically generates ranked official portals for ANY Indian Board + 28 States / 8 UTs.
 * Primary board/state portal appears first, followed by universal DIKSHA & NCERT portals.
 */
export function getRankedOfficialPortals(input: {
  board: EducationBoard;
  stateName: string;
}): {
  primaryPortals: OfficialGovtPortal[];
  secondaryPortals: OfficialGovtPortal[];
  guidanceBanner: string;
} {
  const board = input.board || 'CBSE';
  const stateName = ALL_INDIAN_STATES_AND_UTS.includes(input.stateName)
    ? input.stateName
    : 'Andhra Pradesh';
  const stateCode = toStateCode(stateName);

  const ncertPortals = OFFICIAL_GOVT_PORTALS.filter(
    (p) => p.board === 'CBSE'
  ).map((p) => ({ ...p }));
  const diksha = OFFICIAL_GOVT_PORTALS.find((p) => p.id === 'diksha-national')!;
  const cisce = OFFICIAL_GOVT_PORTALS.find((p) => p.id === 'cisce-official')!;

  if (board === 'CBSE') {
    return {
      primaryPortals: ncertPortals.map((p) => ({ ...p, isPrimaryForMatch: true })),
      secondaryPortals: [{ ...diksha, isPrimaryForMatch: false }],
      guidanceBanner:
        'CBSE follows NCERT textbooks nationwide. Open NCERT or ePathshala below to download official chapter or full-book PDFs.',
    };
  }

  if (board === 'ICSE') {
    return {
      primaryPortals: [{ ...cisce, isPrimaryForMatch: true }],
      secondaryPortals: [
        { ...ncertPortals[0], isPrimaryForMatch: false },
        { ...diksha, isPrimaryForMatch: false },
      ],
      guidanceBanner:
        'CISCE publishes official ICSE/ISC syllabuses and book lists on cisce.org. You can also download free NCERT/DIKSHA reference PDFs below or upload your own legally owned textbook PDF.',
    };
  }

  // STATE_BOARD routing across all 28 States & 8 UTs
  const dedicatedStatePortals = OFFICIAL_GOVT_PORTALS.filter(
    (p) => p.board === 'STATE_BOARD' && p.stateCode === stateCode
  ).map((p) => ({ ...p, isPrimaryForMatch: true }));

  const dikshaForState: OfficialGovtPortal = {
    ...diksha,
    id: `diksha-${stateCode.toLowerCase()}`,
    name: STATES_WITH_DEDICATED_SCERT.has(stateName)
      ? `DIKSHA Official Portal (${stateName} SCERT / QR Textbooks)`
      : `DIKSHA Official Portal — Select "${stateName}"`,
    stateCode,
    stateName,
    isPrimaryForMatch: !STATES_WITH_DEDICATED_SCERT.has(stateName),
    notes: `After DIKSHA opens, select "${stateName}" in the Board / State selector and choose your Class and Medium to download official State SCERT PDFs.`,
  };

  if (dedicatedStatePortals.length > 0) {
    return {
      primaryPortals: dedicatedStatePortals,
      secondaryPortals: [
        dikshaForState,
        { ...ncertPortals[0], isPrimaryForMatch: false },
        { ...ncertPortals[2], isPrimaryForMatch: false },
      ],
      guidanceBanner: `Showing verified ${stateName} State Board textbook portal(s), plus DIKSHA and NCERT for additional reference.`,
    };
  }

  return {
    primaryPortals: [
      dikshaForState,
      {
        ...ncertPortals[0],
        isPrimaryForMatch: true,
        notes: `Many states including ${stateName} adopt or align closely with NCERT textbooks. Download directly from ncert.nic.in or choose ${stateName} inside DIKSHA.`,
      },
    ],
    secondaryPortals: [
      { ...ncertPortals[1], isPrimaryForMatch: false },
      { ...ncertPortals[2], isPrimaryForMatch: false },
    ],
    guidanceBanner: `For ${stateName} State Board, use DIKSHA (select "${stateName}" in DIKSHA's location filter) or NCERT below to download official textbook PDFs.`,
  };
}
